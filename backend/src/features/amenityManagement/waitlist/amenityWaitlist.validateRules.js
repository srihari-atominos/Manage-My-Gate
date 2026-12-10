import { body, param } from 'express-validator';

export const joinWaitlistRules = [
  body('facilityId').notEmpty().withMessage('facilityId is required').isMongoId().withMessage('Invalid facilityId'),
  body('resourceId').optional({ nullable: true }).isMongoId().withMessage('Invalid resourceId'),
  body('startDateTime').notEmpty().isISO8601().withMessage('startDateTime must be valid ISO8601'),
  body('endDateTime').notEmpty().isISO8601().withMessage('endDateTime must be valid ISO8601'),
  body('headcount').optional().isInt({ min: 1, max: 500 }).withMessage('headcount must be at least 1'),
  body('quantity').optional().isInt({ min: 1, max: 500 }).withMessage('quantity must be at least 1'),
];

export const waitlistIdRules = [
  param('waitlistId').isMongoId().withMessage('Invalid waitlist id'),
];
