import { Router } from 'express';
import staffFaceProfileController from './staffFaceProfile.controller.js';
import { validateEnrollFace, validateTechnicianParam } from './staffFaceProfile.validators.js';
import facePhotoUpload from './staffFaceProfile.upload.middleware.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { authorizeAnyPermission } from '../../middlewares/rbac.middleware.js';
import { apiLimiter } from '../../middlewares/rateLimiter.middleware.js';

const router = Router();

router.use(isAuthenticated, tenantContext);

router.post(
  '/enroll/:technicianId',
  authorizeAnyPermission(['staff:manage']),
  facePhotoUpload,
  validateEnrollFace,
  staffFaceProfileController.enroll
);

router.post(
  '/identify',
  apiLimiter,
  authorizeAnyPermission(['staff:attendance', 'visitor:guard', 'staff:manage']),
  facePhotoUpload,
  staffFaceProfileController.identify
);

router.get(
  '/status/:technicianId',
  authorizeAnyPermission(['staff:view', 'staff:manage']),
  validateTechnicianParam,
  staffFaceProfileController.getStatus
);

router.delete(
  '/:technicianId',
  authorizeAnyPermission(['staff:manage']),
  validateTechnicianParam,
  staffFaceProfileController.remove
);

export default router;
