import { body } from 'express-validator';
import validate from '../../middlewares/validator.middleware.js';

export const createComplaintValidator = validate([
  body('category').notEmpty().withMessage('Category is required')
    .isString().trim().isLength({ max: 60 }).withMessage('Category is too long')
    .not().matches(/[<>]/).withMessage('Category contains characters that are not allowed'),
  body('title').notEmpty().withMessage('Title is required')
    .isString().trim().isLength({ max: 200 }).withMessage('Title cannot exceed 200 characters'),
  body('description').optional({ checkFalsy: true }).isString().isLength({ max: 5000 }).withMessage('Description cannot exceed 5000 characters'),
  body('priority').optional().isIn(['Low', 'Medium', 'High', 'Critical']).withMessage('Invalid priority'),
  body('location').optional().isObject(),
  body('attachments').optional().isArray().custom((value) => {
    if (value && value.length > 5) {
      throw new Error('Maximum of 5 attachments allowed');
    }
    return true;
  })
]);

export const assignTechnicianValidator = validate([
  body('technicianId').optional({ nullable: true }).isString(),
  body('technicianIds').optional({ nullable: true }).isArray(),
  body('assignmentType').optional({ nullable: true }).isString(),
  body('technicianName').optional({ nullable: true }).isString(),
  body('vendor').optional({ nullable: true }).isString(),
  body('team').optional({ nullable: true }).isString(),
  body('instructions').optional({ nullable: true }).isString(),
  body('adminInstructions').optional({ nullable: true }).isString(),
  body('preferredVisitDate').optional({ nullable: true }),
  body('preferredVisitTime').optional({ nullable: true }),
  body('reassignmentReason').optional({ nullable: true }).isString()
]);

export const updateStatusValidator = validate([
  body('status').notEmpty().withMessage('Status is required')
    .isIn([
      'Submitted', 'Open', 'Waiting For Assignment', 'Waiting For Acceptance', 'Assigned', 'Accepted', 'In Progress', 
      'Work Completed', 'Waiting For Resident Confirmation', 
      'Completed', 'Closed', 'Rejected', 'Cancelled', 'Reopened', 'Escalated'
    ]).withMessage('Invalid status'),
  body('remarks').optional().isString(),
  body('attachments').optional().isArray()
]);

export const reopenComplaintValidator = validate([
  body('reason').isString().withMessage('Please explain what is still not fixed')
    .trim().isLength({ min: 5, max: 1000 }).withMessage('Please explain what is still not fixed (5-1000 characters)')
]);

export const addCommentValidator = validate([
  body('remarks').notEmpty().withMessage('Remarks/Comment text is required'),
  body('attachments').optional().isArray()
]);
