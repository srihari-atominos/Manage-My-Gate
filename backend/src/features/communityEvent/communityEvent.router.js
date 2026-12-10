import { Router } from 'express';
import controller from './communityEvent.controller.js';
import { validate } from '../../middlewares/validator.middleware.js';
import { createEventRules, updateEventRules, cancelEventRules, rsvpRules, eventIdRules } from './communityEvent.validator.js';
import isAuthenticated from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { authorizePermission } from '../../middlewares/rbac.middleware.js';

const router = Router();
router.use(isAuthenticated, tenantContext);

// Events live inside Community Engagement: anyone who can read notices can see and answer them,
// whoever can manage notices can create and run them.
const READ = ['active_board', 'manage_notices', 'read', 'dashboard'];
const MANAGE = ['manage_notices', 'create'];

router.get('/', authorizePermission('notices', READ), controller.list);
router.post('/', authorizePermission('notices', MANAGE), validate(createEventRules), controller.create);
router.get('/:eventId', authorizePermission('notices', READ), validate(eventIdRules), async (req, res, next) => {
  // Admins also see who is coming
  const perms = Array.isArray(req.tenantPermissions) ? req.tenantPermissions : [];
  req.isEventManager = perms.includes('*') || perms.some((p) => /^notices[:.](manage_notices|create|admin)$/.test(String(p)));
  return controller.getOne(req, res, next);
});
router.put('/:eventId', authorizePermission('notices', MANAGE), validate(updateEventRules), controller.update);
router.post('/:eventId/cancel', authorizePermission('notices', MANAGE), validate(cancelEventRules), controller.cancel);
router.put('/:eventId/rsvp', authorizePermission('notices', READ), validate(rsvpRules), controller.rsvp);

export default router;
