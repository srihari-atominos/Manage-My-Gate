import { body, validationResult } from 'express-validator';
import HttpError from '../../utils/httpError.utils.js';

export const validateUpdateSettings = [
  body('retentionDays')
    .notEmpty()
    .withMessage('retentionDays is required')
    .isInt({ min: 1, max: 3650 })
    .withMessage('retentionDays must be an integer between 1 and 3650'),
  body('autoDeleteEnabled')
    .optional()
    .isBoolean()
    .withMessage('autoDeleteEnabled must be a boolean'),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return next(new HttpError(400, errors.array()[0].msg));
    }
    next();
  },
];
