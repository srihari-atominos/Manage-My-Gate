import { Router } from 'express';
import sosContactController from './sosContact.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import { upsertSosContactsRules } from './sosContact.validateRules.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import correlationIdMiddleware from '../../middlewares/correlationId.middleware.js';

const router = Router();

router.get(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  sosContactController.getMyContacts
);

router.get(
  '/villas',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  sosContactController.listSelectableVillas
);

router.put(
  '/',
  correlationIdMiddleware,
  isAuthenticated,
  tenantContext,
  validate(upsertSosContactsRules),
  sosContactController.upsertMyContacts
);

export default router;
