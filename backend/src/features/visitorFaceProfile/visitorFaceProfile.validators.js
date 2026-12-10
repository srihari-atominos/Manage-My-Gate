import { body, param } from 'express-validator';
import validate from '../../middlewares/validator.middleware.js';

export const validatePassParam = validate([
  param('passId')
    .notEmpty().withMessage('Visitor Pass ID is required')
    .isMongoId().withMessage('Invalid Visitor Pass ID format'),
]);

export const validateEnrollVisitorFace = validate([
  param('passId')
    .notEmpty().withMessage('Visitor Pass ID is required')
    .isMongoId().withMessage('Invalid Visitor Pass ID format'),
  body('consentGiven')
    .custom((value) => value === true || value === 'true')
    .withMessage('Explicit consent (consentGiven=true) is required.'),
  body('consentPolicyVersion')
    .notEmpty().withMessage('consentPolicyVersion is required')
    .isString().withMessage('consentPolicyVersion must be a string')
    .trim(),
]);
