import { body, param, query } from 'express-validator';
import validate from '../../middlewares/validator.middleware.js';

export const validateAssociationCreate = validate([
  body('villaId')
    .optional()
    .isMongoId().withMessage('Invalid Villa / Unit ID format'),
  body('villaIds')
    .optional()
    .isArray({ min: 1, max: 50 }).withMessage('villaIds must be an array containing between 1 and 50 unit IDs'),
  body('villaIds.*')
    .isMongoId().withMessage('Each Villa / Unit ID must be a valid Mongo ID'),
  body('villaId').custom((_, { req }) => {
    const hasSingle = Boolean(req.body?.villaId);
    const hasMulti = Array.isArray(req.body?.villaIds) && req.body.villaIds.length > 0;
    if (!hasSingle && !hasMulti) {
      throw new Error('At least one Villa / Unit ID is required');
    }
    return true;
  }),
  body('technicianId')
    .notEmpty().withMessage('Staff / Technician ID is required')
    .isMongoId().withMessage('Invalid Staff / Technician ID format'),
  body('roleOrTrade')
    .optional()
    .isString().withMessage('Role or trade must be a string')
    .trim(),
  body('notes')
    .optional()
    .isString().withMessage('Notes must be a string')
    .trim(),
  body('accessSchedule')
    .optional()
    .isObject().withMessage('Access schedule must be an object'),
]);

export const validateAssociationDelete = validate([
  param('id')
    .notEmpty().withMessage('Association ID is required')
    .isMongoId().withMessage('Invalid Association ID format'),
  body('reason')
    .optional()
    .isString().withMessage('Reason must be a string')
    .trim(),
]);
