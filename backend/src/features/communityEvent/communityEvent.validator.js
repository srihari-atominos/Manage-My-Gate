import { body, param } from 'express-validator';

export const eventIdRules = [param('eventId').isMongoId().withMessage('Invalid event id')];

export const createEventRules = [
  body('title').trim().isLength({ min: 3, max: 150 }).withMessage('Title must be 3-150 characters'),
  body('description').optional().isString().isLength({ max: 3000 }),
  body('location').optional().isString().isLength({ max: 200 }),
  body('startDateTime').isISO8601().withMessage('startDateTime must be a valid date'),
  body('endDateTime').isISO8601().withMessage('endDateTime must be a valid date'),
  body('capacity').optional().isInt({ min: 0, max: 100000 }),
  body('maxGuestsPerRsvp').optional().isInt({ min: 0, max: 20 }),
];

export const updateEventRules = [
  ...eventIdRules,
  body('title').optional().trim().isLength({ min: 3, max: 150 }),
  body('description').optional().isString().isLength({ max: 3000 }),
  body('location').optional().isString().isLength({ max: 200 }),
  body('startDateTime').optional().isISO8601(),
  body('endDateTime').optional().isISO8601(),
  body('capacity').optional().isInt({ min: 0, max: 100000 }),
  body('maxGuestsPerRsvp').optional().isInt({ min: 0, max: 20 }),
];

export const cancelEventRules = [...eventIdRules, body('reason').optional().isString().isLength({ max: 300 })];

export const rsvpRules = [
  ...eventIdRules,
  body('response').isIn(['GOING', 'MAYBE', 'NOT_GOING']).withMessage('response must be GOING, MAYBE or NOT_GOING'),
  body('guests').optional().isInt({ min: 0, max: 20 }),
];
