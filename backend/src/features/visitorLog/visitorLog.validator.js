import { body } from 'express-validator';
import { isNormalizablePhone, toE164OrSelf } from '../../utils/phone.utils.js';
import { isAadhaarType, isValidAadhaar, normalizeAadhaar } from '../../utils/aadhaar.utils.js';
import {
  MAX_WALK_IN_DESTINATIONS_CEILING,
  MULTI_VILLA_APPROVAL_MODES,
} from './visitorLog.walkInSettings.js';
import { phoneIsOptional, walkInDetailRules } from './visitorLog.walkInDetails.js';

export const preApprovedEntryRules = [
  body('passId')
    .optional()
    .isMongoId()
    .withMessage('Pass ID must be a valid Mongo ID'),

  body('code')
    .optional()
    .isString()
    .withMessage('Pass code must be a string')
    .trim(),

  body('guardId')
    .optional()
    .isMongoId()
    .withMessage('Guard ID must be a valid Mongo ID'),

  body('gateName')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Gate name must be at most 120 characters'),

  body('clientRequestId').optional().isString().trim().isLength({ max: 100 }),
  body('offline').optional().isBoolean(),
  body('occurredAt').optional().isISO8601().withMessage('occurredAt must be a date-time')
];

export const walkInRequestRules = [
  body('orgId')
    .optional()
    .isMongoId()
    .withMessage('Organization ID must be a valid Mongo ID'),

  body('guardId')
    .optional()
    .isMongoId()
    .withMessage('Guard ID must be a valid Mongo ID'),

  body('residentId')
    .optional()
    .isMongoId()
    .withMessage('Resident ID must be a valid Mongo ID'),

  body('villaId')
    .optional()
    .isMongoId()
    .withMessage('Villa ID must be a valid Mongo ID'),

  body('destinations')
    .optional()
    .isArray({ min: 1, max: MAX_WALK_IN_DESTINATIONS_CEILING })
    .withMessage(`Destinations must contain between 1 and ${MAX_WALK_IN_DESTINATIONS_CEILING} entries`),

  body('destinations.*.villaId')
    .optional()
    .isMongoId()
    .withMessage('Each destination villaId must be a valid Mongo ID'),

  body('destinations.*.residentId')
    .optional()
    .isMongoId()
    .withMessage('Each destination residentId must be a valid Mongo ID'),

  body('destinations').custom((_, { req }) => {
    const hasSingle = Boolean(req.body?.residentId || req.body?.villaId);
    const hasMulti = Array.isArray(req.body?.destinations) && req.body.destinations.length > 0;
    if (!hasSingle && !hasMulti) {
      throw new Error('At least one destination villa or resident host is required');
    }
    return true;
  }),

  body('gateName')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Gate name must be at most 120 characters'),

  body('snapshot.visitorName')
    .optional()
    .isString()
    .withMessage('Visitor name must be a string')
    .trim(),

  body('snapshot.phone')
    .if((_, { req }) => {
      if (phoneIsOptional(req)) throw new Error('optional');
      return true;
    })
    .notEmpty()
    .withMessage('Visitor phone number is required')
    .bail()
    .isString()
    .trim()
    .custom(isNormalizablePhone)
    .withMessage('Visitor phone must be a valid phone number')
    .customSanitizer(toE164OrSelf),

  body('snapshot.idProofType')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('ID proof type must be a string')
    .trim(),

  body('snapshot.idProofNumber')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('ID proof number must be a string')
    .trim()
    .custom((value, { req }) => {
      const idType = req.body?.snapshot?.idProofType;
      const shouldValidateAsAadhaar = isAadhaarType(idType) && (Boolean(idType) || /^[\d\s-]+$/.test(String(value).trim()));
      if (shouldValidateAsAadhaar && !isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer((value, { req }) => {
      const idType = req.body?.snapshot?.idProofType;
      return isAadhaarType(idType) && isValidAadhaar(value)
        ? normalizeAadhaar(value)
        : String(value).trim();
    }),

  body('snapshot.vehicleNumber')
    .optional()
    .isString()
    .withMessage('Vehicle number must be a string')
    .trim()
    .toUpperCase(),

  body('snapshot.vehicleType')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Vehicle type must be a string')
    .trim()
    .isLength({ max: 40 })
    .withMessage('Vehicle type must be at most 40 characters'),

  body('snapshot.purpose')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Purpose must be a string')
    .trim()
    .isLength({ max: 100 })
    .withMessage('Purpose must be at most 100 characters'),

  body('snapshot.photoUrl')
    .optional()
    .isString()
    .withMessage('Photo URL must be a string')
    .trim(),

  ...walkInDetailRules,
];

export const resolveWalkInRules = [
  body('action')
    .notEmpty()
    .withMessage('Action is required')
    .isIn(['APPROVE', 'REJECT', 'LEAVE_AT_GATE'])
    .withMessage('Action must be APPROVE, REJECT, or LEAVE_AT_GATE')
];

export const checkoutRules = [
  body('reason')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must be at most 500 characters'),

  body('gateName')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Gate name must be at most 120 characters'),
];

export const overstaySettingsRules = ['DELIVERY', 'CAB', 'GUEST', 'ADMIN_GUEST', 'SERVICE', 'WALK_IN'].map((key) =>
  body(key)
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage(`${key} must be a whole number of minutes between 1 and 1440`)
);

export const walkInSettingsRules = [
  body('maxDestinations')
    .optional()
    .isInt({ min: 1, max: MAX_WALK_IN_DESTINATIONS_CEILING })
    .withMessage(`maxDestinations must be a whole number between 1 and ${MAX_WALK_IN_DESTINATIONS_CEILING}`),

  body('multiVillaApprovalMode')
    .optional()
    .isIn(MULTI_VILLA_APPROVAL_MODES)
    .withMessage(`multiVillaApprovalMode must be one of: ${MULTI_VILLA_APPROVAL_MODES.join(', ')}`),
];

export const batchCheckoutRules = checkoutRules;
