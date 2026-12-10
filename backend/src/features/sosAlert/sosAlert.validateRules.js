import { body, param } from 'express-validator';

export const triggerSosRules = [
  body('emergencyType')
    .optional({ values: 'falsy' })
    .isIn(['GENERAL', 'MEDICAL', 'FIRE', 'SECURITY'])
    .withMessage('emergencyType must be GENERAL, MEDICAL, FIRE, or SECURITY.'),
  body('description')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('description must be at most 500 characters.'),
];

export const sosAlertIdParamRules = [
  param('id').isMongoId().withMessage('Invalid SOS alert ID.'),
];

export const resolveSosRules = [
  param('id').isMongoId().withMessage('Invalid SOS alert ID.'),
  body('resolutionNotes')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('resolutionNotes must be at most 500 characters.'),
];
