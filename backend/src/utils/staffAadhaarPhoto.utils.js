import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import HttpError from './httpError.utils.js';
import { getActiveQrSecret } from './staffQr.utils.js';
import { detectImageType, mimeForKey } from './staffPhoto.utils.js';
import {
  isAzureBlobEnabled,
  uploadBufferToBlob,
  getBlobDownload,
  deleteBlob,
  PRIVATE_BLOB_PREFIX,
} from '../services/blobStorage.service.js';

/**
 * Private Staff Aadhaar Card Photo helpers.
 *
 * Aadhaar card images are sensitive PII:
 * - Validated via magic bytes (JPEG, PNG, WebP) up to 5 MB.
 * - Stored in a private local folder (`uploads/staff-aadhaar/`) and synced to
 *   Azure Blob Storage under `private/staff-aadhaar/<key>`.
 * - Never exposed via public static `/uploads` routes.
 * - Accessed only via short-lived HMAC-signed URLs (15 min TTL) issued exclusively
 *   to authorized staff-management users.
 */

export const MAX_AADHAAR_PHOTO_BYTES = 5 * 1024 * 1024;
export const AADHAAR_PHOTO_URL_TTL_SECONDS = 15 * 60;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');
const aadhaarPhotoDir = path.resolve(projectRoot, process.env.STAFF_AADHAAR_UPLOAD_PATH || 'uploads/staff-aadhaar');

export function assertValidAadhaarPhoto(file) {
  if (!file || !file.buffer) {
    throw new HttpError(400, 'An Aadhaar card photo file is required (field name: photo).');
  }
  if (file.buffer.length > MAX_AADHAAR_PHOTO_BYTES) {
    throw new HttpError(413, 'Aadhaar card photo is too large. Please use an image under 5 MB.');
  }
  const ext = detectImageType(file.buffer);
  if (!ext) {
    throw new HttpError(400, 'Only JPEG, PNG or WebP images are allowed for Aadhaar card.');
  }
  return ext;
}

const blobKeyFor = (key) => `${PRIVATE_BLOB_PREFIX}staff-aadhaar/${path.basename(String(key || ''))}`;

const safePath = (key) => {
  const name = path.basename(String(key || ''));
  return name && name === key ? path.join(aadhaarPhotoDir, name) : null;
};

export async function saveAadhaarPhoto(buffer, ext) {
  await fs.promises.mkdir(aadhaarPhotoDir, { recursive: true });
  const key = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(aadhaarPhotoDir, key), buffer, { flag: 'wx' });

  if (isAzureBlobEnabled()) {
    await uploadBufferToBlob(buffer, blobKeyFor(key), mimeForKey(key));
  }
  return key;
}

export async function openAadhaarPhotoStream(key) {
  const file = safePath(key);
  if (file && fs.existsSync(file)) {
    return fs.createReadStream(file);
  }
  if (isAzureBlobEnabled()) {
    const download = await getBlobDownload(blobKeyFor(key));
    if (download?.stream) {
      return download.stream;
    }
  }
  return null;
}

export async function removeAadhaarPhoto(key) {
  const file = safePath(key);
  if (file) {
    await fs.promises.unlink(file).catch(() => {});
  }
  if (key && isAzureBlobEnabled()) {
    await deleteBlob(blobKeyFor(key));
  }
}

const signAadhaar = (techId, photoKey, exp) =>
  crypto
    .createHmac('sha256', getActiveQrSecret())
    .update(`staff-aadhaar-photo:${techId}:${photoKey}:${exp}`)
    .digest('hex')
    .slice(0, 32);

export function verifyAadhaarPhotoSignature(techId, photoKey, exp, signature) {
  const expNum = Number(exp);
  if (!photoKey || !Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }
  if (typeof signature !== 'string' || !/^[0-9a-f]{32}$/.test(signature)) {
    return false;
  }
  const expected = Buffer.from(signAadhaar(String(techId), photoKey, expNum), 'hex');
  const provided = Buffer.from(signature, 'hex');
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

/**
 * Generates a short-lived signed API-relative URL for authorized admins.
 */
export function buildStaffAadhaarPhotoUrl(tech, ttlSeconds = AADHAAR_PHOTO_URL_TTL_SECONDS) {
  if (!tech?.aadhaarPhotoKey || !tech?._id) return null;
  const id = String(tech._id);
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = signAadhaar(id, tech.aadhaarPhotoKey, exp);
  return `/technicians/${id}/aadhaar-photo?v=${encodeURIComponent(tech.aadhaarPhotoKey)}&exp=${exp}&sig=${sig}`;
}

export { mimeForKey };
