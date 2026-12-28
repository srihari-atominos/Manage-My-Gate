import { body } from 'express-validator';
import { isNormalizablePhone, toE164OrSelf } from '../../utils/phone.utils.js';
import { isAadhaarType, isValidAadhaar, normalizeAadhaar } from '../../utils/aadhaar.utils.js';

export const createPassRules = [
  body('orgId')
    .optional()
    .isMongoId()
    .withMessage('Organization ID must be a valid Mongo ID'),

  body('createdById')
    .optional()
    .isMongoId()
    .withMessage('Creator ID must be a valid Mongo ID'),
  body('villaId')
    .optional()
    .isMongoId()
    .withMessage('Villa ID must be a valid Mongo ID'),
  body('targetDestinations')
    .optional()
    .isArray({ max: 50 })
    .withMessage('targetDestinations must be an array of at most 50 destinations'),
  body('targetDestinations.*.villaId')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('Each destination villaId must be a valid Mongo ID'),
  body('targetDestinations.*.residentId')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('Each destination residentId must be a valid Mongo ID'),
  body('targetDestinations.*.villaLabel')
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .isLength({ max: 160 })
    .withMessage('villaLabel must be at most 160 characters'),
  body('targetDestinations.*.residentName')
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .isLength({ max: 160 })
    .withMessage('residentName must be at most 160 characters'),
  body('roleId')
    .optional()
    .isMongoId()
    .withMessage('Role ID must be a valid Mongo ID'),

  body('passType')
    .notEmpty()
    .withMessage('Pass type is required')
    .isIn(['GUEST', 'DELIVERY', 'CAB', 'SERVICE', 'ADMIN_GUEST'])
    .withMessage('Pass type must be GUEST, DELIVERY, CAB, SERVICE, or ADMIN_GUEST'),

  body('isPrivate')
    .optional()
    .isBoolean()
    .withMessage('isPrivate must be a boolean'),
  body('isIdProofPass')
    .optional()
    .isBoolean()
    .withMessage('isIdProofPass must be a boolean'),
  body('isGroupPass')
    .optional()
    .isBoolean()
    .withMessage('isGroupPass must be a boolean'),

  body('groupGuests')
    .optional()
    .isArray()
    .withMessage('groupGuests must be an array'),

  body('groupGuests.*.name')
    .optional()
    .isString()
    .withMessage('Guest name must be a string')
    .trim(),

  body('groupGuests.*.phone')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Guest phone must be a string')
    .trim()
    .custom(isNormalizablePhone)
    .withMessage('Guest phone must be a valid phone number')
    .customSanitizer(toE164OrSelf),

  body('groupGuests.*.idProofType')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Guest ID proof type must be a string')
    .trim(),

  body('groupGuests.*.idProofNumber')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Guest ID proof number must be a string')
    .trim()
    .custom((value, { req, path }) => {
      const match = path.match(/^groupGuests\[(\d+)\]/);
      const idx = match ? Number(match[1]) : -1;
      const guestType = idx >= 0 ? req.body?.groupGuests?.[idx]?.idProofType : undefined;
      if (isAadhaarType(guestType) && !isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer((value, { req, path }) => {
      const match = path.match(/^groupGuests\[(\d+)\]/);
      const idx = match ? Number(match[1]) : -1;
      const guestType = idx >= 0 ? req.body?.groupGuests?.[idx]?.idProofType : undefined;
      return isAadhaarType(guestType) ? normalizeAadhaar(value) : String(value).trim();
    }),

  body('visitorDetails.name')
    .optional()
    .isString()
    .withMessage('Visitor name must be a string')
    .trim(),

  // Guest passes must carry a phone number: it is what tells two visitors with the same name apart
  // (and what the blacklist check keys on). Delivery / cab / service passes may not have one, and a
  // group pass is issued to an event: its people are listed in groupGuests, not visitorDetails.
  body('visitorDetails.phone')
    .if((value, { req }) => ['GUEST', 'ADMIN_GUEST'].includes(req.body?.passType) && req.body?.isGroupPass !== true)
    .notEmpty()
    .withMessage('Visitor phone number is required for guest passes'),

  body('visitorDetails.phone')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('Visitor phone must be a string')
    .trim()
    .custom(isNormalizablePhone)
    .withMessage('Visitor phone must be a valid phone number')
    .customSanitizer(toE164OrSelf),

  body('visitorDetails.idProofType')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('ID proof type must be a string')
    .trim(),

  body('visitorDetails.idProofNumber')
    .optional({ checkFalsy: true })
    .isString()
    .withMessage('ID proof number must be a string')
    .trim()
    .custom((value, { req }) => {
      if (isAadhaarType(req.body?.visitorDetails?.idProofType) && !isValidAadhaar(value)) {
        throw new Error('Aadhaar number must contain exactly 12 digits');
      }
      return true;
    })
    .customSanitizer((value, { req }) =>
      isAadhaarType(req.body?.visitorDetails?.idProofType) ? normalizeAadhaar(value) : String(value).trim()
    ),

  body('visitorDetails.photoUrl')
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .custom((value) => {
      const clean = String(value).split('?')[0];
      if (!/^\/uploads\/visitors\/[A-Za-z0-9._-]+$/.test(clean) || clean.includes('..')) {
        throw new Error('Visitor photo URL must be a valid uploaded visitor photo path');
      }
      return true;
    })
    .customSanitizer((value) => String(value).split('?')[0].trim()),

  body('vehicleDetails.vendor')
    .optional()
    .isString()
    .withMessage('Vehicle vendor must be a string')
    .trim(),

  body('vehicleDetails.arrivalMode')
    .optional({ checkFalsy: true })
    .isIn(['BY_WALK', 'VEHICLE'])
    .withMessage('Arrival mode must be BY_WALK or VEHICLE'),

  body('vehicleDetails.number')
    .optional()
    .isString()
    .withMessage('Vehicle number must be a string')
    .trim()
    .toUpperCase(),

  body('vehicleDetails.vehicleType')
    .optional()
    .isString()
    .withMessage('Vehicle type must be a string')
    .trim()
    .toUpperCase(),

  body('deliveryDetails.partner')
    .optional()
    .isString()
    .withMessage('Delivery partner must be a string')
    .trim(),

  body('deliveryDetails.orderId')
    .optional()
    .isString()
    .withMessage('Order ID must be a string')
    .trim(),

  body('deliveryDetails.packageCount')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Package count must be an integer of at least 1'),

  body('deliveryDetails.deliveryAction')
    .optional()
    .isString()
    .withMessage('Delivery action must be a string')
    .trim(),

  body('deliveryDetails.instructions')
    .optional()
    .isString()
    .withMessage('Delivery instructions must be a string')
    .trim(),

  body('serviceDetails.category')
    .optional()
    .isString()
    .withMessage('Service category must be a string')
    .trim(),

  body('serviceDetails.notes')
    .optional()
    .isString()
    .withMessage('Service notes must be a string')
    .trim(),

  body('validity.startDate')
    .notEmpty()
    .withMessage('Validity start date is required')
    .isISO8601()
    .withMessage('Validity start date must be a valid ISO8601 date'),

  body('validity.endDate')
    .notEmpty()
    .withMessage('Validity end date is required')
    .isISO8601()
    .withMessage('Validity end date must be a valid ISO8601 date')
    .custom((value, { req }) => {
      // A date with no time ("2026-12-21") lasts the whole of that day.
      const dayOnly = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim());
      const end = new Date(new Date(value).getTime() + (dayOnly(value) ? 86400000 - 1 : 0));
      const start = new Date(req.body?.validity?.startDate);
      if (!Number.isNaN(start.getTime()) && end < start) throw new Error('Validity end date must be after the start date');
      if (end < new Date()) throw new Error('Validity end date must be in the future');
      return true;
    }),

  body('validity.timeWindowStart')
    .optional()
    .matches(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Validity timeWindowStart must be in HH:mm format (24-hour)'),

  body('validity.timeWindowEnd')
    .optional()
    .matches(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Validity timeWindowEnd must be in HH:mm format (24-hour)'),

  body('validity.timeWindows')
    .optional()
    .isArray()
    .withMessage('Validity timeWindows must be an array'),

  body('validity.timeWindows.*.start')
    .optional()
    .matches(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Validity time window start must be in HH:mm format (24-hour)'),

  body('validity.timeWindows.*.end')
    .optional()
    .matches(/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Validity time window end must be in HH:mm format (24-hour)'),

  body('validity.allowedDays')
    .optional()
    .isArray()
    .withMessage('Validity allowedDays must be an array of numbers representing days of the week'),

  body('validity.allowedDays.*')
    .optional()
    .isInt({ min: 0, max: 6 })
    .withMessage('allowedDays elements must be integers between 0 (Sunday) and 6 (Saturday)'),

  body('usageLimit.maxUses')
    .optional()
    .isInt({ min: 1 })
    .withMessage('usageLimit.maxUses must be an integer of at least 1')
];

export const updatePassStatusRules = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'])
    .withMessage('Status must be PENDING, ACTIVE, REVOKED, or EXPIRED'),
  body('reason')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must be at most 500 characters')
];
