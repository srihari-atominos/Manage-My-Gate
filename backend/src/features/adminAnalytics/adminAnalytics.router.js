import { Router } from 'express';
import adminAnalyticsController from './adminAnalytics.controller.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';

const router = Router();

router.get(
  '/dashboard',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  adminAnalyticsController.getDashboardStats
);

export default router;
