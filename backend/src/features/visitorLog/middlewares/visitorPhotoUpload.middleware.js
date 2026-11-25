import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import HttpError from '../../../utils/httpError.utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../../../');
const uploadDir = path.resolve(projectRoot, 'uploads/visitors');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

export const MAX_VISITOR_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = crypto.randomBytes(16).toString('hex');
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `vis-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];

  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new HttpError(400, 'Invalid file type. Only JPEG, PNG, and WebP images are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VISITOR_PHOTO_BYTES,
    files: 1,
  },
});

/**
 * Validates magic bytes of the uploaded image to prevent malicious file disguised as an image
 */
export const visitorImageSignatureValidator = (req, res, next) => {
  if (!req.file) {
    return next();
  }

  const filePath = req.file.path;
  fs.open(filePath, 'r', (openErr, fd) => {
    if (openErr) {
      return next(new HttpError(500, 'Unable to verify uploaded file signature'));
    }

    const buffer = Buffer.alloc(12);
    fs.read(fd, buffer, 0, 12, 0, (readErr) => {
      fs.close(fd, () => {});

      if (readErr) {
        fs.unlink(filePath, () => {});
        return next(new HttpError(500, 'Unable to read uploaded file signature'));
      }

      const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
      const isWebp =
        buffer.slice(0, 4).toString('ascii') === 'RIFF' &&
        buffer.slice(8, 12).toString('ascii') === 'WEBP';

      if (!isJpeg && !isPng && !isWebp) {
        fs.unlink(filePath, () => {});
        return next(new HttpError(400, 'Security rejection: Uploaded file signature does not match image header'));
      }

      next();
    });
  });
};

export const visitorPhotoUpload = [upload.single('photo'), visitorImageSignatureValidator];
export default visitorPhotoUpload;
