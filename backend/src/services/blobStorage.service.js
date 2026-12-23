import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  BlobSASPermissions,
  generateBlobSASQueryParameters,
} from '@azure/storage-blob';
import logger from '../utils/logger.utils.js';

let cachedContainerClient = null;
let cachedCredential = null;
let containerEnsured = false;

const DEFAULT_CONTAINER = 'nahom-uploads';

export const isAzureBlobEnabled = () =>
  process.env.NODE_ENV !== 'test' &&
  process.env.DISABLE_AZURE_BLOB !== 'true' &&
  Boolean(
    process.env.AZURE_STORAGE_CONNECTION_STRING ||
      (process.env.AZURE_STORAGE_ACCOUNT_NAME && process.env.AZURE_STORAGE_ACCOUNT_KEY)
  );

const parseConnectionStringAccount = (connStr) => {
  const parts = String(connStr || '').split(';');
  const map = {};
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
  }
  return {
    accountName: map.AccountName || '',
    accountKey: map.AccountKey || '',
  };
};

const getContainerClient = async () => {
  if (!isAzureBlobEnabled()) return null;
  if (!cachedContainerClient) {
    const containerName = process.env.AZURE_STORAGE_CONTAINER || DEFAULT_CONTAINER;
    let serviceClient;

    if (process.env.AZURE_STORAGE_CONNECTION_STRING) {
      const connStr = process.env.AZURE_STORAGE_CONNECTION_STRING;
      serviceClient = BlobServiceClient.fromConnectionString(connStr);
      const parsed = parseConnectionStringAccount(connStr);
      if (parsed.accountName && parsed.accountKey) {
        cachedCredential = new StorageSharedKeyCredential(parsed.accountName, parsed.accountKey);
      }
    } else {
      const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
      const accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY;
      cachedCredential = new StorageSharedKeyCredential(accountName, accountKey);
      serviceClient = new BlobServiceClient(
        `https://${accountName}.blob.core.windows.net`,
        cachedCredential
      );
    }

    cachedContainerClient = serviceClient.getContainerClient(containerName);
  }

  if (!containerEnsured) {
    try {
      await cachedContainerClient.createIfNotExists();
      containerEnsured = true;
    } catch (err) {
      logger.warn(`[AzureBlob] createIfNotExists warning: ${err.message}`);
    }
  }

  return cachedContainerClient;
};

/**
 * Normalizes a `/uploads/<kind>/<filename>` path or `<kind>/<filename>` into a safe blob key.
 */
export const toBlobKey = (kindOrPath, filename) => {
  if (filename) {
    return `${String(kindOrPath).replace(/^\/+|\/+$/g, '')}/${path.basename(String(filename))}`;
  }
  return String(kindOrPath || '')
    .replace(/^\/?(public\/)?uploads\//i, '')
    .replace(/^\/+/, '');
};

const COMPRESSIBLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMAGE_WIDTH = 1600;

/**
 * Compresses and resizes oversized mobile camera images (JPEG/PNG/WebP) before storing in Azure Blob.
 * Leaves PDFs and already-compact images untouched, and safely falls back on error.
 */
export const optimizeImageBufferIfNeeded = async (buffer, contentType = 'application/octet-stream') => {
  const mime = String(contentType || '').toLowerCase().split(';')[0].trim();
  if (!Buffer.isBuffer(buffer) || !COMPRESSIBLE_IMAGE_TYPES.has(mime)) {
    return buffer;
  }

  try {
    let pipeline = sharp(buffer).rotate().resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true });
    if (mime === 'image/png') {
      pipeline = pipeline.png({ compressionLevel: 9, palette: true });
    } else if (mime === 'image/webp') {
      pipeline = pipeline.webp({ quality: 80 });
    } else {
      pipeline = pipeline.jpeg({ quality: 80, mozjpeg: true });
    }
    const optimized = await pipeline.toBuffer();
    return optimized.length < buffer.length ? optimized : buffer;
  } catch {
    return buffer;
  }
};

/**
 * Uploads a local file (e.g. written by Multer) to Azure Blob Storage, compressing images for mobile.
 */
export const uploadLocalFileToBlob = async (localFilePath, blobKey, contentType = 'application/octet-stream') => {
  const client = await getContainerClient();
  if (!client) return null;

  const blockBlob = client.getBlockBlobClient(blobKey);
  const rawBuffer = await fs.readFile(localFilePath);
  const finalBuffer = await optimizeImageBufferIfNeeded(rawBuffer, contentType);
  await blockBlob.uploadData(finalBuffer, {
    blobHTTPHeaders: { blobContentType: contentType },
  });

  if (process.env.AZURE_BLOB_DELETE_LOCAL === 'true') {
    await fs.unlink(localFilePath).catch(() => {});
  }

  return {
    blobKey,
    url: blockBlob.url,
    cdnUrl: process.env.AZURE_CDN_BASE_URL
      ? `${process.env.AZURE_CDN_BASE_URL.replace(/\/+$/, '')}/${blobKey}`
      : blockBlob.url,
  };
};

/**
 * Uploads an in-memory Buffer to Azure Blob Storage, compressing images for mobile.
 */
export const uploadBufferToBlob = async (buffer, blobKey, contentType = 'application/octet-stream') => {
  const client = await getContainerClient();
  if (!client) return null;

  const finalBuffer = await optimizeImageBufferIfNeeded(buffer, contentType);
  const blockBlob = client.getBlockBlobClient(blobKey);
  await blockBlob.uploadData(finalBuffer, {
    blobHTTPHeaders: { blobContentType: contentType },
  });

  return {
    blobKey,
    url: blockBlob.url,
  };
};

/**
 * Streams a blob from Azure Blob Storage for transparent `/uploads/...` serving across replicas.
 */
export const getBlobDownload = async (blobKey) => {
  const client = await getContainerClient();
  if (!client) return null;

  const blockBlob = client.getBlockBlobClient(blobKey);
  const exists = await blockBlob.exists();
  if (!exists) return null;

  const download = await blockBlob.download(0);
  return {
    stream: download.readableStreamBody,
    contentType: download.contentType || 'application/octet-stream',
    contentLength: download.contentLength,
  };
};

/**
 * Generates a short-lived Write SAS URL so mobile/web clients can upload directly to Azure Blob.
 */
export const generateSignedUploadUrl = async ({ kind, filename, contentType = 'application/octet-stream', expiresInMinutes = 10 }) => {
  const client = await getContainerClient();
  if (!client || !cachedCredential) {
    throw new Error('Azure Blob Storage is not configured for SAS signing.');
  }

  const ext = path.extname(String(filename || '')).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const blobKey = toBlobKey(kind, safeName);
  const blockBlob = client.getBlockBlobClient(blobKey);

  const startsOn = new Date(Date.now() - 60 * 1000);
  const expiresOn = new Date(Date.now() + expiresInMinutes * 60 * 1000);
  const sas = generateBlobSASQueryParameters(
    {
      containerName: client.containerName,
      blobName: blobKey,
      permissions: BlobSASPermissions.parse('cw'),
      startsOn,
      expiresOn,
      contentType,
    },
    cachedCredential
  ).toString();

  const cdnBase = process.env.AZURE_CDN_BASE_URL ? process.env.AZURE_CDN_BASE_URL.replace(/\/+$/, '') : '';
  return {
    uploadUrl: `${blockBlob.url}?${sas}`,
    blobKey,
    filename: safeName,
    fileUrl: cdnBase ? `${cdnBase}/${blobKey}` : `/uploads/${blobKey}`,
    expiresAt: expiresOn.toISOString(),
  };
};

export const deleteBlob = async (blobKey) => {
  const client = await getContainerClient();
  if (!client) return false;
  await client.getBlockBlobClient(blobKey).deleteIfExists();
  return true;
};

/**
 * Upload folders that must never be served from the public `/uploads` URL. Their blobs are stored
 * under `private/` so the public fallback (azureUploadSync.middleware) refuses them, and they are
 * only read back through each feature's authorised download endpoint.
 */
export const PRIVATE_BLOB_PREFIX = 'private/';
const PRIVATE_FOLDERS = new Set(['issuereports', 'staff-photos', 'expenses', 'personal-expense-receipts']);

export const isPrivateBlobKey = (blobKey) => {
  const key = String(blobKey || '').replace(/^\/+/, '');
  if (key.toLowerCase().startsWith(PRIVATE_BLOB_PREFIX)) return true;
  return PRIVATE_FOLDERS.has(key.split('/')[0].toLowerCase());
};

/**
 * Maps a file on local disk to its blob key, so uploads, deletes and restores all agree.
 *   .../uploads/complaints/x.jpg                      -> complaints/x.jpg
 *   .../public/uploads/notices/x.jpg                  -> notices/x.jpg
 *   .../uploads/issueReports/x.png                    -> private/issueReports/x.png
 *   .../private/uploads/personal-expense-receipts/x   -> private/personal-expense-receipts/x
 * Returns null for files outside an uploads folder (temp files, OCR scratch, ...).
 */
export const blobKeyForLocalPath = (localFilePath) => {
  const normalized = String(localFilePath || '').replace(/\\/g, '/');
  const marker = '/uploads/';
  const idx = normalized.lastIndexOf(marker);
  if (idx < 0) return null;
  const rest = normalized.slice(idx + marker.length).replace(/^\/+/, '');
  if (!rest || rest.split('/').some((seg) => seg === '..' || seg === '')) return null;
  const isPrivate = normalized.slice(0, idx).endsWith('/private') || isPrivateBlobKey(rest);
  return isPrivate ? `${PRIVATE_BLOB_PREFIX}${rest}` : rest;
};

/** Best-effort: removes the Azure copy of a local upload. Never throws. */
export const deleteBlobForLocalPath = async (localFilePath) => {
  if (!isAzureBlobEnabled()) return false;
  const key = blobKeyForLocalPath(localFilePath);
  if (!key) return false;
  try {
    return await deleteBlob(key);
  } catch (err) {
    logger.warn(`[AzureBlob] Failed to delete ${key}: ${err.message}`);
    return false;
  }
};

/**
 * Makes sure a private upload exists on this server's disk, downloading it from Azure when another
 * replica received it. Returns true when the file is available locally afterwards.
 */
export const restoreLocalFromBlob = async (localFilePath) => {
  try {
    await fs.access(localFilePath);
    return true;
  } catch {
    /* not on this server */
  }
  if (!isAzureBlobEnabled()) return false;
  const key = blobKeyForLocalPath(localFilePath);
  if (!key) return false;
  try {
    const client = await getContainerClient();
    const blob = client.getBlockBlobClient(key);
    if (!(await blob.exists())) return false;
    await fs.mkdir(path.dirname(localFilePath), { recursive: true });
    await blob.downloadToFile(localFilePath);
    return true;
  } catch (err) {
    logger.warn(`[AzureBlob] Failed to restore ${key}: ${err.message}`);
    return false;
  }
};
