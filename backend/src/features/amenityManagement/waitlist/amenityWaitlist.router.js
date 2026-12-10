import { Router } from 'express';
import controller from './amenityWaitlist.controller.js';
import { joinWaitlistRules, waitlistIdRules } from './amenityWaitlist.validateRules.js';
import validate from '../../../middlewares/validator.middleware.js';
import isAuthenticated from '../../../middlewares/auth.middleware.js';
import tenantContext from '../../../middlewares/tenant.middleware.js';
import authorizePermission from '../../../middlewares/rbac.middleware.js';
import './amenityWaitlist.listeners.js';

const router = Router();
router.use(isAuthenticated, tenantContext);

const PERMS = ['amenities', 'discover', 'my_booking'];

router.get('/mine', authorizePermission('amenities', PERMS), controller.mine);
router.post('/', authorizePermission('amenities', PERMS), validate(joinWaitlistRules), controller.join);
router.delete('/:waitlistId', authorizePermission('amenities', PERMS), validate(waitlistIdRules), controller.leave);

export default router;
