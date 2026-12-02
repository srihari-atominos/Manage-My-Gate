import { body, param } from 'express-validator';
import validate from '../../middlewares/validator.middleware.js';

export const validateTechnicianParam = validate([
  param('technicianId')
    .notEmpty().withMessage('Technician ID is required')
    .isMongoId().withMessage('Invalid Technician ID format'),
]);

export const validateEnrollFace = validate([
  param('technicianId')
    .notEmpty().withMessage('Technician ID is required')
    .isMongoId().withMessage('Invalid Technician ID format'),
  body('consentGiven')
    .custom((value) => value === true || value === 'true')
    .withMessage('Explicit biometric consent (consentGiven=true) is required.'),
  body('consentPolicyVersion')
    .notEmpty().withMessage('consentPolicyVersion is required')
    .isString().withMessage('consentPolicyVersion must be a string')
    .trim(),
  body('consentMethod')
    .optional()
    .isIn(['ADMIN_ASSISTED_IN_APP', 'STAFF_SELF_ENROLL'])
    .withMessage('consentMethod must be ADMIN_ASSISTED_IN_APP or STAFF_SELF_ENROLL'),
]);
