import { Router } from 'express';
import serverHealthController from './serverHealth.controller.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';

const router = Router();

router.get(
  '/current',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  serverHealthController.getCurrent
);

export default router;
