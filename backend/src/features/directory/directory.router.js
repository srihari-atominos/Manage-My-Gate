import { Router } from 'express';
import directoryController from './directory.controller.js';
import { isAuthenticated } from '../../middlewares/auth.middleware.js';
import tenantContext from '../../middlewares/tenant.middleware.js';
import { authorizePermission } from '../../middlewares/rbac.middleware.js';
import { query } from 'express-validator';
import { validate } from '../../middlewares/validator.middleware.js';

const router = Router();

// A directory is community-scoped personal data. Authentication alone is not
// enough because the organization header is client controlled.
router.use(isAuthenticated, tenantContext);

router.get(
  '/',
  authorizePermission('directory', 'read'),
  validate([
    query('role').optional().isString(),
    query('search').optional().isString(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ]),
  directoryController.getDirectory
);

export default router;
