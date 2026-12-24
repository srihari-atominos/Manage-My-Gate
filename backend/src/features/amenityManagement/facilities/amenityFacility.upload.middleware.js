import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import HttpError from '../../../utils/httpError.utils.js';
import { verifyMagicBytesSync, cleanUploadedFiles } from '../../../utils/storage.utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../../..');
export const facilityImageDir = path.resolve(projectRoot, 'uploads/amenities');

if (!fs.existsSync(facilityImageDir)) {
  fs.mkdirSync(facilityImageDir, { recursive: true });
}

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, facilityImageDir),
  filename: (req, file, cb) => {
    // Unguessable name: cover photos are reachable by URL.
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `amn-${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

export const facilityImageUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME.has(file.mimetype) && ALLOWED_EXT.has(ext)) return cb(null, true);
    return cb(new HttpError(400, 'Only JPG, PNG or WebP images are allowed for a facility photo.'), false);
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

/** The MIME type and extension are client-supplied, so also check the real file signature. */
export const facilityImageSignatureValidator = (req, res, next) => {
  if (!req.file) return next(new HttpError(400, 'An image file is required (field name "image").'));
  if (!verifyMagicBytesSync(req.file.path, ['IMAGE'])) {
    cleanUploadedFiles(req);
    return next(new HttpError(400, 'Invalid file signature detected. The uploaded file is not a valid image.'));
  }
  return next();
};
