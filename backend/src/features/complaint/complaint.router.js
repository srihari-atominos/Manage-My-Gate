import express from 'express';
import complaintController from './complaint.controller.js';
import { 
  createComplaintValidator, 
  assignTechnicianValidator, 
  updateStatusValidator, 
  addCommentValidator, reopenComplaintValidator } from './complaint.validators.js';
import { authorizePermission } from '../../middlewares/rbac.middleware.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { upload, complaintFileSignatureValidator } from './middlewares/upload.middleware.js';
import { syncMulterUploadToAzure } from '../../middlewares/azureUploadSync.middleware.js';

import { findSimilar, addMeToo, getClusters } from './complaint.cluster.controller.js';

const router = express.Router();

router.use(isAuthenticated, tenantContext);

// Dashboard Analytics (Unified)
router.get(
  '/dashboard/analytics',
  authorizePermission('complaints', ['dashboard', 'view', 'create', 'track_requests', 'assignee', 'complaint_management']),
  complaintController.getDashboardAnalytics
);

// Calendar Events
router.get(
  '/calendar/events',
  authorizePermission('complaints', 'calendar'),
  complaintController.getCalendarEvents
);

// Export
router.get(
  '/export',
  authorizePermission('complaints', 'view'),
  complaintController.exportComplaints
);

// Get all complaints with filters/pagination
router.get(
  '/',
  authorizePermission('complaints', ['view', 'create', 'complaint_management', 'track_requests', 'assignee']),
  complaintController.getAll
);

// Same-problem reports. These must stay above '/:id'.
router.get('/similar', authorizePermission('complaints', ['create', 'raise_ticket']), findSimilar);
router.get('/clusters', authorizePermission('complaints', 'complaint_management'), getClusters);
router.post('/:id/me-too', authorizePermission('complaints', ['create', 'raise_ticket']), addMeToo);

// Get complaint by ID
router.get(
  '/:id',
  authorizePermission('complaints', ['view', 'create', 'complaint_management', 'track_requests', 'assignee']),
  complaintController.getById
);

// Upload Attachments
router.post(
  '/upload',
  authorizePermission('complaints', ['create', 'raise_ticket', 'track_requests', 'complaint_management']),
  upload.array('attachments', 5),
  complaintFileSignatureValidator,
  syncMulterUploadToAzure('complaints'),
  complaintController.uploadAttachments
);

// Create new complaint
router.post(
  '/',
  authorizePermission('complaints', ['create', 'raise_ticket']),
  createComplaintValidator,
  complaintController.create
);

// Assign technician
router.put(
  '/:id/assign',
  authorizePermission('complaints', 'assign'),
  assignTechnicianValidator,
  complaintController.assignTechnician
);

// Update status
router.put(
  '/:id/status',
  authorizePermission('complaints', 'update'),
  updateStatusValidator,
  complaintController.updateStatus
);

// Add Comment
router.post(
  '/:id/comments',
  authorizePermission('complaints', ['comments', 'create', 'track_requests']),
  addCommentValidator,
  complaintController.addComment
);

// Add Feedback
router.post(
  '/:id/feedback',
  authorizePermission('complaints', ['comments', 'create', 'track_requests']), // Resusing comments or custom feedback perm
  complaintController.addFeedback
);

// Delete Complaint
router.delete(
  '/:id',
  authorizePermission('complaints', 'delete'),
  complaintController.delete
);

// Assignee Workflow Routes
const assigneePermissions = ['view', 'assignee', 'create', 'raise_ticket', 'track_requests', 'complaint_management', 'dashboard'];

router.post(
  '/:id/accept',
  authorizePermission('complaints', assigneePermissions),
  complaintController.acceptAssignment
);
router.post(
  '/:id/reject',
  authorizePermission('complaints', assigneePermissions),
  complaintController.rejectAssignment
);
router.post(
  '/:id/start-work',
  authorizePermission('complaints', assigneePermissions),
  complaintController.startWork
);
router.post(
  '/:id/pause-work',
  authorizePermission('complaints', assigneePermissions),
  complaintController.pauseWork
);
router.post(
  '/:id/resume-work',
  authorizePermission('complaints', assigneePermissions),
  complaintController.resumeWork
);
router.post(
  '/:id/mark-completed',
  authorizePermission('complaints', assigneePermissions),
  complaintController.markWorkCompleted
);
router.post(
  '/:id/upload-work',
  authorizePermission('complaints', assigneePermissions),
  complaintController.uploadWorkAttachments
);
router.post(
  '/:id/work-notes',
  authorizePermission('complaints', assigneePermissions),
  complaintController.addWorkNotes
);
// Resident actions (ownership is enforced in the service, not just by permission)
router.post(
  '/:id/reopen',
  authorizePermission('complaints', ['view', 'track_requests', 'raise_ticket', 'create']),
  reopenComplaintValidator,
  complaintController.reopen
);
router.post(
  '/:id/cancel',
  authorizePermission('complaints', ['view', 'track_requests', 'raise_ticket', 'create']),
  complaintController.cancel
);
router.post(
  '/:id/confirm',
  authorizePermission('complaints', ['view', 'assignee', 'track_requests', 'raise_ticket', 'create']),
  complaintController.confirmCompletion
);

export default router;
