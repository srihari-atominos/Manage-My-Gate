import { query } from 'express-validator';
import validateResult from '../../middlewares/validator.middleware.js';

export const validateGetDockerLogs = [
  query('container')
    .optional()
    .isString()
    .trim()
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Container name contains invalid characters.'),
  query('lines')
    .optional()
    .isInt({ min: 10, max: 1000 })
    .withMessage('Lines count must be an integer between 10 and 1000.'),
  validateResult,
];
