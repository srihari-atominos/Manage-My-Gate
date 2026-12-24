import { Router } from 'express';
import villaController from './villa.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import { createVillaRules, updateVillaRules, batchGenerateRules, bulkUploadVillasRules, assignExistingUserRules, updateResidencyTypeRules } from './villa.validateRules.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import { authorizePermission, authorizeAnyPermission } from '../../middlewares/rbac.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import correlationIdMiddleware from '../../middlewares/correlationId.middleware.js';

const router = Router();

/**
 * @swagger
 * /villas:
 *   get:
 *     summary: Retrieve paginated list of units in the community
 */
router.get(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizeAnyPermission([
    'villas:read',
    'visitor:guard',
    'visitor:admin',
    'staff:manage',
    'staff:assign_unit',
    'billing:assessments',
    'billing:billing_hub',
    'amenities:master',
    'amenities:booking_queue',
    'complaints:complaint_management',
    'directory:read',
  ]),
  villaController.getAll
);

/**
 * @swagger
 * /villas/blocks:
 *   get:
 *     summary: Get all distinct block/building names for the community (powers dynamic filter dropdown)
 */
router.get(
  '/blocks',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'read'),
  villaController.getBlocks
);

/**
 * @swagger
 * /villas/stats:
 *   get:
 *     summary: Get occupancy statistics for units
 */
router.get(
  '/stats',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'read'),
  villaController.getStats
);




/**
 * @swagger
 * /villas/bulk-upload/template:
 *   get:
 *     summary: Download bulk upload template in Excel format
 */
router.get(
  '/bulk-upload/template',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'create'),
  villaController.downloadBulkUploadTemplate
);

/**
 * @swagger
 * /villas/bulk-upload:
 *   post:
 *     summary: Bulk upload units with residents
 */
router.post(
  '/bulk-upload',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', ['create', 'update']),
  validate(bulkUploadVillasRules),
  villaController.bulkUpload
);

/**
 * @swagger
 * /villas/export:
 *   get:
 *     summary: Export units to CSV format
 */
router.get(
  '/export',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'read'),
  villaController.exportUnits
);

/**
 * @swagger
 * /villas/my-units:
 *   get:
 *     summary: Retrieve units associated with the authenticated user (self-service, no villas:read required)
 */
router.get(
  '/my-units',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  villaController.getMyUnits
);

/**
 * @swagger
 * /villas/{id}:
 *   get:
 *     summary: Retrieve a single unit and its residents
 */
router.get(
  '/:id',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'read'),
  villaController.getById
);

/**
 * @swagger
 * /villas:
 *   post:
 *     summary: Create a new unit
 */
router.post(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'create'),
  validate(createVillaRules),
  villaController.create
);

/**
 * @swagger
 * /villas/batch-generate:
 *   post:
 *     summary: Batch generate units for community setup
 */
router.post(
  '/batch-generate',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'create'),
  validate(batchGenerateRules),
  villaController.batchGenerate
);


/**
 * @swagger
 * /villas/{id}:
 *   put:
 *     summary: Update an existing unit
 */
router.put(
  '/:id',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  validate(updateVillaRules),
  villaController.update
);



/**
 * @swagger
 * /villas/{id}/deactivate:
 *   patch:
 *     summary: Deactivate a unit
 */
router.patch(
  '/:id/deactivate',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  villaController.deactivate
);

/**
 * @swagger
 * /villas/{id}/assign:
 *   patch:
 *     summary: Assign primary resident to unit
 */
router.patch(
  '/:id/assign',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  villaController.assignResident
);

/**
 * @swagger
 * /villas/{id}:
 *   delete:
 *     summary: Delete a unit
 */
router.delete(
  '/:id',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'delete'),
  villaController.delete
);

/**
 * @swagger
 * /villas/{id}/assign-resident:
 *   post:
 *     summary: Assign existing user to unit
 */
router.post(
  '/:id/assign-resident',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  validate(assignExistingUserRules),
  villaController.assignExistingUser
);

/**
 * @swagger
 * /villas/{id}/residents/{userId}/type:
 *   patch:
 *     summary: Update residency type of assigned resident
 */
router.patch(
  '/:id/residents/:userId/type',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  validate(updateResidencyTypeRules),
  villaController.updateResidencyType
);

/**
 * @swagger
 * /villas/{id}/residents/{userId}:
 *   delete:
 *     summary: Remove/unassign resident from unit
 */
router.delete(
  '/:id/residents/:userId',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  villaController.removeResident
);

/**
 * @swagger
 * /villas/{id}/residents/{userId}/dues:
 *   get:
 *     summary: Outstanding dues of a resident on this unit
 */
router.get(
  '/:id/residents/:userId/dues',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  villaController.getResidentDues
);

/**
 * @swagger
 * /villas/{id}/residents/{userId}/no-dues-certificate:
 *   get:
 *     summary: No-dues certificate (PDF)
 */
router.get(
  '/:id/residents/:userId/no-dues-certificate',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizePermission('villas', 'update'),
  villaController.downloadNoDuesCertificate
);

export default router;
