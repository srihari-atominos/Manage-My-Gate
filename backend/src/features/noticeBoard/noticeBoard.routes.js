import { syncMulterUploadToAzure } from '../../middlewares/azureUploadSync.middleware.js';
import { Router } from 'express'
import noticeController from './noticeBoard.controller.js'
import { validate } from '../../middlewares/validator.middleware.js'
import {
  createNoticeRules,
  updateNoticeRules,
  noticeParamRules,
  pinNoticeRules,
} from './noticeBoard.validator.js'
import isAuthenticated from '../../middlewares/auth.middleware.js'
import { authorizePermission } from '../../middlewares/rbac.middleware.js'
import tenantContext from '../../middlewares/tenant.middleware.js'
import {
  noticeUpload,
  noticeImageSignatureValidator,
} from './middlewares/noticeBoard.upload.js'

const router = Router()

// Protect all notice routes with authentication
router.use(isAuthenticated)

/**
 * @swagger
 * /notices:
 *   post:
 *     summary: Create a new notice
 */
router.post(
  '/',
  tenantContext,
  authorizePermission('notices', ['manage_notices', 'create']),
  noticeUpload.array('images', 5),
  noticeImageSignatureValidator,
  validate(createNoticeRules),
  syncMulterUploadToAzure('notices'),
  noticeController.create,
)

/**
 * @swagger
 * /notices:
 *   get:
 *     summary: Get all notices with filters, search, and pagination
 */
router.get(
  '/',
  tenantContext,
  authorizePermission('notices', ['active_board', 'manage_notices', 'read', 'dashboard']),
  noticeController.getAll,
)

/**
 * @swagger
 * /notices/stats:
 *   get:
 *     summary: Get notice statistics and dashboard overview
 */
router.get(
  '/stats',
  tenantContext,
  authorizePermission('notices', ['dashboard', 'active_board', 'manage_notices', 'read']),
  noticeController.getStats,
)

/**
 * @swagger
 * /notices/{id}:
 *   get:
 *     summary: Get a notice by ID
 */
router.get(
  '/:id',
  tenantContext,
  authorizePermission('notices', ['active_board', 'manage_notices', 'read', 'dashboard']),
  validate(noticeParamRules),
  noticeController.getById,
)

/**
 * @swagger
 * /notices/{id}:
 *   put:
 *     summary: Update an existing notice
 */
router.put(
  '/:id',
  tenantContext,
  authorizePermission('notices', ['manage_notices', 'update']),
  noticeUpload.array('images', 5),
  noticeImageSignatureValidator,
  validate(updateNoticeRules),
  syncMulterUploadToAzure('notices'),
  noticeController.update,
)

/**
 * @swagger
 * /notices/{id}:
 *   delete:
 *     summary: Delete a notice
 */
router.delete(
  '/:id',
  tenantContext,
  authorizePermission('notices', ['manage_notices', 'delete']),
  validate(noticeParamRules),
  noticeController.delete,
)

/**
 * @swagger
 * /notices/{id}/pin:
 *   patch:
 *     summary: Pin or unpin a notice
 */
router.patch(
  '/:id/pin',
  tenantContext,
  authorizePermission('notices', ['manage_notices', 'update', 'pin']),
  validate(pinNoticeRules),
  noticeController.togglePin,
)

/**
 * @swagger
 * /notices/{id}/read:
 *   patch:
 *     summary: Mark notice as read
 */
router.patch(
  '/:id/read',
  tenantContext,
  authorizePermission('notices', ['active_board', 'manage_notices', 'read', 'dashboard']),
  validate(noticeParamRules),
  noticeController.markAsRead,
)

/**
 * @swagger
 * /notices/{id}/bookmark:
 *   patch:
 *     summary: Bookmark notice
 */
router.patch(
  '/:id/bookmark',
  tenantContext,
  authorizePermission('notices', ['active_board', 'manage_notices', 'read', 'dashboard']),
  validate(noticeParamRules),
  noticeController.bookmark,
)

// Governance Sub-features (Acknowledgement, Version History, Comments, Reactions)
import noticeAcknowledgementRouter from '../noticeAcknowledgement/noticeAcknowledgement.routes.js';
import noticeVersionRouter from '../noticeVersion/noticeVersion.routes.js';
import noticeCommentRouter from '../noticeComment/noticeComment.routes.js';
import noticeReactionRouter from '../noticeReaction/noticeReaction.routes.js';

router.use('/:id', noticeAcknowledgementRouter);
router.use('/:id/versions', noticeVersionRouter);
router.use('/:id/comments', noticeCommentRouter);
router.use('/:id/reactions', noticeReactionRouter);

export default router

