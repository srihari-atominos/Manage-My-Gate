import { Router } from 'express';
import auditLogSettingController from './auditLogSetting.controller.js';
import { validateUpdateSettings } from './auditLogSetting.validators.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';

const router = Router();

// Platform Admin access only
router.get(
  '/',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  auditLogSettingController.getSettings
);

router.put(
  '/',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  validateUpdateSettings,
  auditLogSettingController.updateSettings
);

router.post(
  '/purge',
  isAuthenticated,
  tenantContext({ requirePlatformContext: true }),
  auditLogSettingController.purgeNow
);

export default router;
