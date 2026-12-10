import { Router } from 'express';
import visitorFaceProfileController from './visitorFaceProfile.controller.js';
import { validateEnrollVisitorFace, validatePassParam } from './visitorFaceProfile.validators.js';
import visitorFacePhotoUpload from './visitorFaceProfile.upload.middleware.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { authorizeAnyPermission } from '../../middlewares/rbac.middleware.js';
import { apiLimiter } from '../../middlewares/rateLimiter.middleware.js';

const router = Router();

router.use(isAuthenticated, tenantContext);

router.post(
  '/validate',
  apiLimiter,
  visitorFacePhotoUpload,
  visitorFaceProfileController.validate
);

router.post(
  '/enroll/:passId',
  visitorFacePhotoUpload,
  validateEnrollVisitorFace,
  visitorFaceProfileController.enroll
);

router.post(
  '/gate-identify',
  apiLimiter,
  authorizeAnyPermission(['visitor:guard', 'visitor:manage']),
  visitorFacePhotoUpload,
  visitorFaceProfileController.gateIdentify
);

router.post(
  '/verify/:passId',
  apiLimiter,
  authorizeAnyPermission(['visitor:guard', 'visitor:manage']),
  visitorFacePhotoUpload,
  validatePassParam,
  visitorFaceProfileController.verify
);

router.get(
  '/status/:passId',
  validatePassParam,
  visitorFaceProfileController.getStatus
);

router.delete(
  '/:passId',
  validatePassParam,
  visitorFaceProfileController.remove
);

export default router;
