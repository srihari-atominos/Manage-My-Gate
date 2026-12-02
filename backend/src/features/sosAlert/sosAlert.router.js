import { Router } from 'express';
import sosAlertController from './sosAlert.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import { triggerSosRules, sosAlertIdParamRules, resolveSosRules } from './sosAlert.validateRules.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { authorizeAnyPermission } from '../../middlewares/rbac.middleware.js';
import correlationIdMiddleware from '../../middlewares/correlationId.middleware.js';

const router = Router();

router.post(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  validate(triggerSosRules),
  sosAlertController.trigger
);

router.get(
  '/active',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  sosAlertController.getActive
);

router.get(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  sosAlertController.list
);

router.get(
  '/:id',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  validate(sosAlertIdParamRules),
  sosAlertController.getById
);

router.patch(
  '/:id/acknowledge',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizeAnyPermission(['sos:respond', 'sos:manage', 'visitor:guard', 'visitor:admin']),
  validate(sosAlertIdParamRules),
  sosAlertController.acknowledge
);

router.patch(
  '/:id/resolve',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  authorizeAnyPermission(['sos:respond', 'sos:manage', 'visitor:guard', 'visitor:admin']),
  validate(resolveSosRules),
  sosAlertController.resolve
);

router.patch(
  '/:id/cancel',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  validate(sosAlertIdParamRules),
  sosAlertController.cancel
);

export default router;
