import { Router } from 'express';
import dockerLogController from './dockerLog.controller.js';
import { validateGetDockerLogs } from './dockerLog.validator.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';

const router = Router();

// Monitored containers & retention policies (Platform Admin only)
router.get(
  '/containers',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  dockerLogController.getContainers
);

// Retrieve container logs (Platform Admin only)
router.get(
  '/',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  validateGetDockerLogs,
  dockerLogController.getLogs
);

export default router;
