import { body, param } from 'express-validator';
import { ROLE_SCOPE_VALUES } from './roleScope.constants.js';

/**
 * Validation rules for creating a role
 */
export const createRoleRules = [
  body('name')
    .notEmpty()
    .withMessage('Role name is required')
    .isString()
    .withMessage('Role name must be a string')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Role name must be between 2 and 50 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .trim()
    .isLength({ max: 200 })
    .withMessage('Description cannot exceed 200 characters'),
  body('isTenantRole')
    .optional()
    .isBoolean()
    .withMessage('isTenantRole must be a boolean'),
  body('roleScope')
    .optional()
    .isIn(ROLE_SCOPE_VALUES)
    .withMessage(`roleScope must be one of: ${ROLE_SCOPE_VALUES.join(', ')}`),
  body('communityOnly').optional().isBoolean().withMessage('communityOnly must be a boolean'),
  body('integrationMappings')
    .optional()
    .isObject()
    .withMessage('integrationMappings must be an object'),
  body('visitorConfig')
    .optional()
    .isObject()
    .withMessage('visitorConfig must be an object')
    .custom((cfg) => {
      // Delivery needs at least one drop-off choice (doorstep / leave at security gate)
      for (const scope of ['residentPass', 'communityPass']) {
        const opts = cfg?.[scope]?.delivery?.dropOffOptions;
        if (opts && opts.doorstep === false && opts.leaveAtGate === false) {
          throw new Error('Delivery needs at least one drop-off option (Doorstep or Leave at Security Gate).');
        }
      }
      return true;
    }),
  body('integrationMappings.*')
    .optional()
    .isMongoId()
    .withMessage('Mapped integration values must be valid Mongo IDs'),
];

/**
 * Validation rules for updating permissions of a role
 */
export const updateRolePermissionsRules = [
  param('id')
    .isMongoId()
    .withMessage('Invalid Role ID format'),
  body('permissionIds')
    .exists()
    .withMessage('permissionIds field is required')
    .isArray()
    .withMessage('permissionIds must be an array'),
  body('permissionIds.*')
    .isString()
    .withMessage('Each permission ID or name in the array must be a valid string'),
];

/**
 * Validation rules for updating role metadata and permissions list.
 */
export const updateRoleRules = [
  param('id')
    .isMongoId()
    .withMessage('Invalid Role ID format'),
  body('name')
    .optional()
    .notEmpty()
    .withMessage('Role name cannot be empty')
    .isString()
    .withMessage('Role name must be a string')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Role name must be between 2 and 50 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .trim()
    .isLength({ max: 200 })
    .withMessage('Description cannot exceed 200 characters'),
  body('isTenantRole')
    .optional()
    .isBoolean()
    .withMessage('isTenantRole must be a boolean'),
  body('roleScope')
    .optional()
    .isIn(ROLE_SCOPE_VALUES)
    .withMessage(`roleScope must be one of: ${ROLE_SCOPE_VALUES.join(', ')}`),
  body('permissions')
    .optional()
    .isArray()
    .withMessage('Permissions must be an array of strings'),
  body('communityOnly').optional().isBoolean().withMessage('communityOnly must be a boolean'),
  body('integrationMappings')
    .optional()
    .isObject()
    .withMessage('integrationMappings must be an object'),
  body('visitorConfig')
    .optional()
    .isObject()
    .withMessage('visitorConfig must be an object')
    .custom((cfg) => {
      // Delivery needs at least one drop-off choice (doorstep / leave at security gate)
      for (const scope of ['residentPass', 'communityPass']) {
        const opts = cfg?.[scope]?.delivery?.dropOffOptions;
        if (opts && opts.doorstep === false && opts.leaveAtGate === false) {
          throw new Error('Delivery needs at least one drop-off option (Doorstep or Leave at Security Gate).');
        }
      }
      return true;
    }),
  body('integrationMappings.*')
    .optional()
    .isMongoId()
    .withMessage('Mapped integration values must be valid Mongo IDs'),
];
