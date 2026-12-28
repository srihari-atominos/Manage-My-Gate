import multer from 'multer';
import HttpError from '../../utils/httpError.utils.js';
import { MAX_AADHAAR_PHOTO_BYTES } from '../../utils/staffAadhaarPhoto.utils.js';

const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AADHAAR_PHOTO_BYTES, files: 1 },
}).single('photo');

export const staffAadhaarPhotoUpload = (req, res, next) => {
  uploader(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new HttpError(413, 'Aadhaar card photo is too large. Please use an image under 5 MB.'));
    }
    return next(new HttpError(400, 'Could not read the uploaded Aadhaar card photo.'));
  });
};

export default staffAadhaarPhotoUpload;
