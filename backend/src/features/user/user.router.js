import { Router } from 'express'
// Register domain event listeners once when the user feature is mounted.
import './user.listeners.js'
import userController from './user.controller.js'
import { validate } from '../../middlewares/validator.middleware.js'
import {
  inviteUserRules,
  bulkInviteUserRules,
  updateUserRolesRules,
  updateProfileRules,
  requestDeletionRules,
  requestEmailOtpRules,
  requestPhoneOtpRules,
  revokeInvitationRules,
  listInvitationsRules,
  resendInvitationRules,
} from './user.validateRules.js'
import isAuthenticated from '../../middlewares/auth.middleware.js'
import { authorizePermission, authorizeAnyPermission } from '../../middlewares/rbac.middleware.js'
import { upload, imageSignatureValidator } from './middlewares/upload.middleware.js'
import { syncMulterUploadToAzure } from '../../middlewares/azureUploadSync.middleware.js'
import { otpLimiter, authLimiter } from '../../middlewares/rateLimiter.middleware.js'
import tenantContext from '../../middlewares/tenant.middleware.js'

import userPreferenceRouter from '../userPreference/userPreference.router.js'

const router = Router()

// Public unauthenticated account deletion request route
/**
 * @swagger
 * /users/request-deletion:
 *   post:
 *     summary: Public account deletion request submission
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *               mobile:
 *                 type: string
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Deletion request received.
 */
router.post(
  '/request-deletion',
  authLimiter,
  validate(requestDeletionRules),
  userController.requestAccountDeletion
)

// Mount user preferences sub-router
router.use('/preferences', userPreferenceRouter)

// Protect all remaining user routes
router.use(isAuthenticated)

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Retrieve all users
 *     responses:
 *       200:
 *         description: List of all users.
 */
router.get(
  '/',
  tenantContext,
  authorizePermission('users', 'read'),
  userController.getAllUsers
)

/**
 * @swagger
 * /users/invite:
 *   post:
 *     summary: Invite a new user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *     responses:
 *       201:
 *         description: Invitation sent successfully.
 *       400:
 *         description: Validation error.
 */
router.post(
  '/invite',
  tenantContext,
  authorizePermission('users', 'create'),
  validate(inviteUserRules),
  userController.inviteUser
)

/**
 * @swagger
 * /users/bulk-validate:
 *   post:
 *     summary: Validate bulk invite contacts
 *     responses:
 *       200:
 *         description: Validation successful.
 */
router.post(
  '/bulk-validate',
  tenantContext,
  authorizePermission('users', 'create'),
  userController.bulkValidateUsers
)

/**
 * /users/bulk-invite:
 *   post:
 *     summary: Bulk invite new users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - invitations
 *             properties:
 *               invitations:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       200:
 *         description: Bulk invitation processed successfully.
 *       400:
 *         description: Validation error.
 */
router.get(
  '/bulk-invite/template',
  tenantContext,
  authorizePermission('users', 'create'),
  userController.downloadBulkInviteTemplate
)

router.post(
  '/bulk-invite',
  tenantContext,
  authorizePermission('users', 'create'),
  validate(bulkInviteUserRules),
  userController.bulkInviteUsers
)

/**
 * @swagger
 * /users/invitations:
 *   get:
 *     summary: Retrieve organization invitations with filtering, search, and pagination
 *     responses:
 *       200:
 *         description: List of invitations.
 *       401:
 *         description: Unauthorized.
 *       403:
 *         description: Forbidden.
 */
router.get(
  '/invitations',
  tenantContext,
  authorizePermission('users', 'read'),
  validate(listInvitationsRules),
  userController.getInvitations
)

// Roles the caller may assign when inviting (role ceiling), for invite forms
router.get(
  '/assignable-roles',
  tenantContext,
  authorizePermission('users', 'create'),
  userController.getAssignableRoles
)

/**
 * @swagger
 * /users/invitations/{id}/resend:
 *   post:
 *     summary: Resend an eligible organization invitation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Invitation Token ID
 *     responses:
 *       200:
 *         description: Invitation resent successfully.
 *       400:
 *         description: Cannot resend invitation.
 *       403:
 *         description: Forbidden.
 *       404:
 *         description: Invitation not found.
 */
router.post(
  '/invitations/:id/resend',
  tenantContext,
  authorizePermission('users', 'create'),
  validate(resendInvitationRules),
  userController.resendInvitation
)

/**
 * @swagger
 * /users/invitations/{id}/revoke:
 *   post:
 *     summary: Revoke an existing invitation
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Invitation Token ID
 *     responses:
 *       200:
 *         description: Invitation revoked successfully.
 *       400:
 *         description: Cannot revoke invitation.
 *       403:
 *         description: Forbidden.
 *       404:
 *         description: Invitation not found.
 */
router.post(
  '/invitations/:id/revoke',
  tenantContext,
  authorizePermission('users', 'create'),
  validate(revokeInvitationRules),
  userController.revokeInvitation
)

/**
 * @swagger
 * /users/profile:
 *   put:
 *     summary: Update profile details and avatar image
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Doe
 *               phone:
 *                 type: string
 *                 example: "+1234567890"
 *               avatar:
 *                 type: string
 *                 format: binary
 *                 description: Avatar image file to upload
 *     responses:
 *       200:
 *         description: Profile updated successfully.
 *       400:
 *         description: Validation or upload error.
 */
/**
 * @swagger
 * /users/request-current-contact-otp:
 *   post:
 *     summary: Request an OTP to the current email/phone to authorize a contact update
 *     responses:
 *       200:
 *         description: OTP sent
 */
router.post(
  '/request-current-contact-otp',
  otpLimiter,
  userController.requestCurrentContactOtp
)

/**
 * @swagger
 * /users/verify-current-contact-otp:
 *   post:
 *     summary: Verify the current contact OTP
 *     responses:
 *       200:
 *         description: Verified, returns token
 */
router.post(
  '/verify-current-contact-otp',
  otpLimiter,
  userController.verifyCurrentContactOtp
)

/**
 * @swagger
 * /users/request-email-otp:
 *   post:
 *     summary: Request verification OTP to update profile email address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newEmail
 *             properties:
 *               newEmail:
 *                 type: string
 *                 format: email
 *                 example: newemail@example.com
 *     responses:
 *       200:
 *         description: Verification OTP sent to new email.
 *       400:
 *         description: Validation error or email already in use.
 */
router.post(
  '/request-email-otp',
  otpLimiter,
  validate(requestEmailOtpRules),
  userController.requestEmailOtp
)

/**
 * @swagger
 * /users/request-phone-otp:
 *   post:
 *     summary: Request verification OTP to update profile phone number
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newPhone
 *             properties:
 *               newPhone:
 *                 type: string
 *                 example: "+919876543210"
 *     responses:
 *       200:
 *         description: Verification OTP sent to new phone number.
 *       400:
 *         description: Validation error or phone already in use.
 */
router.post(
  '/request-phone-otp',
  otpLimiter,
  validate(requestPhoneOtpRules),
  userController.requestPhoneOtp
)

router.put(
  '/profile',
  upload.single('avatar'),
  imageSignatureValidator,
  syncMulterUploadToAzure('avatars'),
  validate(updateProfileRules),
  userController.updateProfile
)

/**
 * @swagger
 * /users/me:
 *   delete:
 *     summary: Self-service account deletion for the authenticated user
 *     responses:
 *       200:
 *         description: Account deleted successfully.
 *       401:
 *         description: Unauthorized.
 */
router.delete(
  '/me',
  userController.deleteMyAccount
)

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     summary: Delete a user
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: User deleted successfully.
 *       400:
 *         description: Invalid User ID or validation error.
 */
router.delete(
  '/:id',
  tenantContext,
  authorizePermission('users', 'delete'),
  userController.deleteUser
)

/**
 * @swagger
 * /users/{id}/roles:
 *   put:
 *     summary: Update user roles
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - roles
 *             properties:
 *               roles:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["60d21b4667d0d8992e610c85"]
 *     responses:
 *       200:
 *         description: User roles updated successfully.
 *       400:
 *         description: Validation error.
 */
router.put(
  '/:id/roles',
  tenantContext,
  authorizePermission('users', 'update'),
  validate(updateUserRolesRules),
  userController.updateUserRoles
)

export default router
