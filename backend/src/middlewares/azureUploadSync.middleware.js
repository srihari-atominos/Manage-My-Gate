import path from 'path';
import {
  isAzureBlobEnabled,
  uploadLocalFileToBlob,
  getBlobDownload,
  toBlobKey,
  blobKeyForLocalPath,
  isPrivateBlobKey,
} from '../services/blobStorage.service.js';
import logger from '../utils/logger.utils.js';

/**
 * Middleware placed after Multer upload handlers to replicate uploaded files
 * (`req.file` / `req.files`) to Azure Blob Storage so multi-replica servers share files.
 */
export const syncMulterUploadToAzure = (kind) => async (req, res, next) => {
  if (!isAzureBlobEnabled()) return next();

  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) files.push(...req.files);
  else if (req.files && typeof req.files === 'object') {
    for (const list of Object.values(req.files)) {
      if (Array.isArray(list)) files.push(...list);
    }
  }

  if (files.length === 0) return next();

  try {
    await Promise.all(
      files.map(async (file) => {
        if (!file?.path) return;
        const filename = file.filename || path.basename(file.path);
        // Derive the key from where Multer stored the file so deletes and restores map to the same blob
        // (private folders get the `private/` prefix).
        const blobKey = blobKeyForLocalPath(file.path) || toBlobKey(kind, filename);
        const uploaded = await uploadLocalFileToBlob(file.path, blobKey, file.mimetype || 'application/octet-stream');
        if (uploaded) {
          file.blobKey = uploaded.blobKey;
          file.blobUrl = uploaded.cdnUrl;
        }
      })
    );
  } catch (err) {
    logger.warn(`[AzureBlob] Failed to sync ${kind} upload to Azure Blob: ${err.message}`);
  }

  return next();
};

/**
 * Fallback middleware mounted after `express.static` on `/uploads` & `/public/uploads`.
 * If a file is missing from local disk (e.g. served by another backend replica), streams it from Azure Blob.
 */
export const serveAzureBlobFallback = async (req, res, next) => {
  if (!isAzureBlobEnabled()) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  try {
    const cleanPath = decodeURIComponent(req.path || '').replace(/^\/+/, '');
    if (!cleanPath || cleanPath.includes('..')) return next();
    // Private uploads (expenses, issue reports, receipts, staff photos) are never served publicly.
    if (isPrivateBlobKey(cleanPath)) return next();

    const download = await getBlobDownload(cleanPath);
    if (!download || !download.stream) return next();

    res.setHeader('Content-Type', download.contentType);
    if (download.contentLength != null) {
      res.setHeader('Content-Length', String(download.contentLength));
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (req.method === 'HEAD') {
      return res.status(200).end();
    }

    download.stream.on('error', (err) => {
      logger.warn(`[AzureBlob] Stream error for ${cleanPath}: ${err.message}`);
      if (!res.headersSent) res.status(502).end();
    });
    return download.stream.pipe(res);
  } catch (err) {
    logger.warn(`[AzureBlob] Fallback serve failed: ${err.message}`);
    return next();
  }
};
