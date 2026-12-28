import { body } from 'express-validator';
import validate from '../../middlewares/validator.middleware.js';
import { STAFF_CATEGORY_VALUES } from './staffCategory.utils.js';
import { isValidAadhaar, normalizeAadhaar } from '../../utils/aadhaar.utils.js';

const hasAadhaarOrLegacy = (req) => {
  const raw = req.body?.aadhaarNumber ?? req.body?.authorId;
  return raw !== undefined && raw !== null && String(raw).trim() !== '';
};

export const validateTechnicianCreate = validate([
  body('name').notEmpty().withMessage('Name is required').trim(),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email format').trim(),
  body('phone').optional({ values: 'falsy' }).matches(/^\+[1-9]\d{6,14}$/).withMessage('Enter a valid phone number with country code, e.g. +919876543210'),
  body('department').notEmpty().withMessage('Department is required').isIn(['Electrical', 'Plumbing', 'Housekeeping', 'Security', 'Carpentry', 'Others']).withMessage('Invalid department'),
  body('type').optional().isIn(['In-House Staff', 'External Vendor', 'Community Staff']).withMessage('Invalid type'),
  body('roleId').notEmpty().withMessage('A staff role is required').isMongoId().withMessage('Invalid role ID'),
  body('staffCategory').optional().isIn(STAFF_CATEGORY_VALUES).withMessage(`staffCategory must be one of: ${STAFF_CATEGORY_VALUES.join(', ')}`),
  body('communityOnly').optional().isBoolean().withMessage('communityOnly must be a boolean'),
  body('designation').optional().isString().trim(),
  body('staffCode').optional().isString().trim(),
  body('aadhaarNumber')
    .custom((_, { req }) => {
      if (!hasAadhaarOrLegacy(req)) {
        throw new Error('Aadhaar number is required');
      }
      const value = req.body?.aadhaarNumber ?? req.body?.authorId;
      if (!isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer((value, { req }) => normalizeAadhaar(value ?? req.body?.authorId)),
  body('authorId')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .custom((value) => {
      if (!isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer(normalizeAadhaar),
  body('departmentOther').optional().isString().isLength({ max: 60 }).withMessage('Custom department must be at most 60 characters'),
  body('qrValidFrom').optional({ nullable: true }).isISO8601().withMessage('qrValidFrom must be an ISO date'),
  body('qrValidUntil').optional({ nullable: true }).isISO8601().withMessage('qrValidUntil must be an ISO date'),
  body('shiftWindow.startTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('shiftWindow.startTime must be HH:mm'),
  body('shiftWindow.endTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('shiftWindow.endTime must be HH:mm'),
  body('shiftWindow.daysOfWeek').optional().isArray().withMessage('shiftWindow.daysOfWeek must be an array'),
  body('shiftWindow.daysOfWeek.*').optional().isInt({ min: 0, max: 6 }).withMessage('daysOfWeek entries must be 0-6'),
]);


export const validateTechnicianUpdate = validate([
  body('name').optional().notEmpty().withMessage('Name cannot be empty').trim(),
  body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email format').trim(),
  body('phone').optional({ values: 'falsy' }).matches(/^\+[1-9]\d{6,14}$/).withMessage('Enter a valid phone number with country code, e.g. +919876543210'),
  body('department').optional().isIn(['Electrical', 'Plumbing', 'Housekeeping', 'Security', 'Carpentry', 'Others']).withMessage('Invalid department'),
  body('type').optional().isIn(['In-House Staff', 'External Vendor', 'Community Staff']).withMessage('Invalid type'),
  body('roleId').optional().isMongoId().withMessage('Invalid role ID'),
  body('status').optional().isIn(['Active', 'Inactive', 'Pending']).withMessage('Invalid status'),
  body('staffCategory').optional().isIn(STAFF_CATEGORY_VALUES).withMessage(`staffCategory must be one of: ${STAFF_CATEGORY_VALUES.join(', ')}`),
  body('communityOnly').optional().isBoolean().withMessage('communityOnly must be a boolean'),
  body('departmentOther').optional().isString().isLength({ max: 60 }).withMessage('Custom department must be at most 60 characters'),
  body('designation').optional().isString().trim(),
  body('staffCode').optional().isString().trim(),
  body('aadhaarNumber')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .custom((value) => {
      if (!isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer(normalizeAadhaar),
  body('authorId')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .custom((value) => {
      if (!isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer(normalizeAadhaar),
  body('qrValidFrom').optional({ nullable: true }).isISO8601().withMessage('qrValidFrom must be an ISO date'),
  body('qrValidUntil').optional({ nullable: true }).isISO8601().withMessage('qrValidUntil must be an ISO date'),
  body('shiftWindow.startTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('shiftWindow.startTime must be HH:mm'),
  body('shiftWindow.endTime').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('shiftWindow.endTime must be HH:mm'),
  body('shiftWindow.daysOfWeek').optional().isArray().withMessage('shiftWindow.daysOfWeek must be an array'),
  body('shiftWindow.daysOfWeek.*').optional().isInt({ min: 0, max: 6 }).withMessage('daysOfWeek entries must be 0-6'),
]);

