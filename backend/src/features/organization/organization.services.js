import organizationRepository from './organization.repository.js';
import HttpError from '../../utils/httpError.utils.js';
import mongoose from 'mongoose';
import orgEventEmitter from './organization.events.js';
import { DEFAULT_ROLE_PERMISSIONS } from './defaultRolePermissions.js';
import { normalizePhone } from '../../utils/phone.utils.js';
import logger from '../../utils/logger.utils.js';
import { isOtpDebugEnabled } from '../otp/otp.services.js';

/** Feature keys shown as one group in the apps, mapped to permission features. */
const FEATURE_GROUPS = Object.freeze({
  administration_security: ['users', 'roles', 'villas', 'integrations', 'workspaces', 'staff'],
  staff_management: ['staff'],
  // Poll permissions are a part of the community Notice Board feature. Keeping
  // this relationship here makes provisioning, subscription updates, and role
  // delegation agree on what the platform administrator selected.
  notices: ['notices', 'polls'],
});
/** Always granted to the community admin role, whatever features are selected. */
const CORE_ADMIN_FEATURES = Object.freeze(['users', 'roles', 'villas', 'workspaces', 'directory']);

export const expandFeatureKeys = (keys = []) =>
  new Set([...CORE_ADMIN_FEATURES, ...keys.flatMap((k) => FEATURE_GROUPS[k] || [k])]);


export class OrganizationService {
  async createOrganization(orgData, session) {
    const org = await organizationRepository.create(orgData, session);
    return org;
  }

  async getOrganizationById(id, session) {
    const org = await organizationRepository.findById(id, session);
    if (!org) {
      throw new HttpError(404, `Organization with ID ${id} not found.`);
    }
    return org;
  }

  async updateFeatures(orgId, requestingOrgId, featuresArray, userId = null, isPlatformUser = false, session = null) {
    if (orgId !== requestingOrgId && !isPlatformUser) {
      let isAuthorizedMember = false;
      if (userId) {
        const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
        const membership = await OrgMembership.findOne({ userId, orgId, status: 'Active' }).lean();
        if (membership) {
          isAuthorizedMember = true;
        }
      }
      if (!isAuthorizedMember) {
        throw new HttpError(403, 'Forbidden. You do not have permission to access another organization.');
      }
    }

    let localSession = null;
    if (!session) {
      localSession = await mongoose.startSession();
      localSession.startTransaction();
    }
    const currentSession = session || localSession;

    try {
      // 1. Validate organization exists
      await this.getOrganizationById(orgId, currentSession);

      // 2. Update allowedFeatures in Organization document
      const updatedOrg = await organizationRepository.updateAllowedFeatures(orgId, featuresArray, currentSession);

      // 3. Crucial Permission Linkage:
      // Dynamically import services to respect feature boundaries
      const roleService = (await import('../role/role.services.js')).default;
      const rolePermissionService = (await import('../rolePermission/rolePermission.services.js')).default;
      const permissionService = (await import('../permission/permission.services.js')).default;

      // 4. Fetch the admin role for this orgId (try 'Community Admin', fallback to 'Admin' or any Admin role)
      let adminRole = await roleService.getRoleByName('Community Admin', orgId, currentSession);
      if (!adminRole) {
        adminRole = await roleService.getRoleByName('Admin', orgId, currentSession);
      }
      if (!adminRole) {
        const rolesResult = await roleService.getAllRoles(orgId, 1, 50);
        const roles = rolesResult?.data || [];
        const canonicalAdminRoleNames = ['community admin', 'admin', 'super admin', 'facility manager'];
        adminRole = roles.find((r) => r.name && canonicalAdminRoleNames.includes(r.name.toLowerCase().trim()));
      }
      if (!adminRole) {
        throw new HttpError(404, 'Admin role not found for this organization.');
      }

      // 5. Get all system permissions and filter them by the selected features.
      // Grouped UI keys expand to real permission features, and the admin's core
      // management features are always kept so changing features can never lock
      // the admin out of users, roles, units or workspace settings.
      const allPermissions = await permissionService.getAllPermissions();
      const grantedFeatures = expandFeatureKeys(featuresArray);
      const targetPermissions = allPermissions.filter((perm) => grantedFeatures.has(perm.feature));
      const granularPermissionIds = targetPermissions.map((perm) => perm._id.toString());

      // Ensure base UI permissions: ['users:read', 'roles:read', 'workspaces:read', 'workspaces:update'] are always included for Workspace Admin
      const basePermissions = allPermissions.filter((perm) =>
        ['users:read', 'roles:read', 'workspaces:read', 'workspaces:update'].includes(perm.name)
      );
      for (const basePerm of basePermissions) {
        const baseId = basePerm._id.toString();
        if (!granularPermissionIds.includes(baseId)) {
          granularPermissionIds.push(baseId);
        }
      }

      // 6. Update role permissions for the Workspace Admin role
      await rolePermissionService.updateRolePermissions(adminRole._id.toString(), granularPermissionIds, currentSession);

      if (localSession) {
        await localSession.commitTransaction();
      }

      // Emit real-time update event
      const orgEventEmitter = (await import('./organization.events.js')).default;
      orgEventEmitter.emit('ORG_FEATURES_UPDATED', { targetId: orgId });

      // Generate a new token if userId is provided
      let token = null;
      let userPayload = null;
      if (userId && !isPlatformUser) {
        const authService = (await import('../auth/auth.services.js')).default;
        const user = await authService.getUserById(userId);
        const targetScopeOrgId = (isPlatformUser || user.isPlatform) ? null : orgId;
        const { tokenPayload, permissions, availableWorkspaces } = await authService.getScopedTokenPayload(user, targetScopeOrgId);
        const { signToken } = await import('../../utils/jwt.utils.js');
        token = signToken(tokenPayload);
        userPayload = {
          id: user._id,
          email: user.email,
          username: user.username,
          role: tokenPayload.role,
          permissions: permissions,
          orgId: tokenPayload.orgId,
          orgName: updatedOrg.name,
          organizationName: updatedOrg.name,
          activeOrganizationName: updatedOrg.name,
          isPlatform: tokenPayload.isPlatform,
          availableWorkspaces,
        };
      }

      return token ? { organization: updatedOrg, token, user: userPayload } : updatedOrg;
    } catch (error) {
      if (localSession) {
        await localSession.abortTransaction();
      }
      throw error;
    } finally {
      if (localSession) {
        await localSession.endSession();
      }
    }
  }

  async updateOnboardingMode(orgId, onboardingMode, session = null) {
    const validModes = ['INVITATION', 'ADMIN_ANNOUNCEMENT'];
    if (!validModes.includes(onboardingMode)) {
      throw new HttpError(400, `Invalid onboarding mode. Must be one of: ${validModes.join(', ')}`);
    }
    
    await this.getOrganizationById(orgId, session);
    
    return await organizationRepository.updateOnboardingMode(orgId, onboardingMode, session);
  }

  async updateLoginPolicy(orgId, authenticationMethod, session = null) {
    const validMethods = ['EXISTING_SYSTEM', 'OTP_LOGIN'];
    if (!validMethods.includes(authenticationMethod)) {
      throw new HttpError(400, `Invalid authentication method. Must be one of: ${validMethods.join(', ')}`);
    }
    
    // Ensure org exists
    await this.getOrganizationById(orgId, session);
    
    return await organizationRepository.updateLoginPolicy(orgId, authenticationMethod, session);
  }

  async getAllOrganizations(page = 1, limit = 10) {
    return await organizationRepository.findAllPaginated(Number(page), Number(limit));
  }

  async changeOrganizationStatus(orgId, status, requestingUserId = null, session = null) {
    const validStatuses = ['Draft', 'Active', 'Pending', 'Rejected'];
    if (!validStatuses.includes(status)) {
      throw new HttpError(400, `Invalid status. Must be one of ${validStatuses.join(', ')}.`);
    }

    let localSession = null;
    if (!session) {
      localSession = await mongoose.startSession();
      localSession.startTransaction();
    }
    const activeSession = session || localSession;

    try {
      // 1. Verify organization exists
      const org = await organizationRepository.findById(orgId, activeSession);
      if (!org) {
        throw new HttpError(404, `Organization with ID ${orgId} not found.`);
      }

      if (org.isPlatform === true) {
        throw new HttpError(403, 'Critical System Restriction: The System Platform cannot be blocked or modified.');
      }

      const oldStatus = org.status;

      // 2. Update status
      const updatedOrg = await organizationRepository.updateStatus(orgId, status, activeSession);

      if (localSession) {
        await localSession.commitTransaction();
      }

      // Emit decoupled status changed event outside transaction lifecycle
      orgEventEmitter.emit('ORG_STATUS_CHANGED', {
        actorId: requestingUserId,
        targetId: orgId,
        oldStatus,
        newStatus: status,
      });

      return updatedOrg;
    } catch (error) {
      if (localSession) {
        await localSession.abortTransaction();
      }
      throw error;
    } finally {
      if (localSession) {
        await localSession.endSession();
      }
    }
  }

  async checkNameAvailability(name) {
    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new HttpError(400, 'Organization name query parameter is required.');
    }
    const org = await organizationRepository.findByName(name.trim());
    return !org;
  }

  async setupWorkspace({ organization, communityAdmin, features, creatorUserId }) {
    if (!organization || !organization.name || typeof organization.name !== 'string' || !organization.name.trim()) {
      throw new HttpError(400, 'Organization name is required.');
    }
    const trimmedName = organization.name.trim();

    // Enforce name uniqueness checks BEFORE starting the write transaction
    const existingOrg = await organizationRepository.findByName(trimmedName);
    if (existingOrg) {
      throw new HttpError(409, 'Conflict. Organization name already exists.');
    }

    // Do not fall back to all features if an empty array is explicitly provided.
    const finalFeatures = Array.isArray(features) ? features : [];

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const newOrg = await organizationRepository.create({
        name: trimmedName,
        status: 'Active',
        organizationType: organization.organizationType || 'Residential',
        contactEmail: organization.contactEmail || communityAdmin.email,
        contactPhone: organization.contactPhone || communityAdmin.phone,
        country: organization.country,
        state: organization.state,
        city: organization.city,
        timezone: organization.timezone || 'Asia/Kolkata',
        authenticationMethod: organization.authenticationMethod || 'EXISTING_SYSTEM',
        allowedFeatures: finalFeatures
      }, session);

      // 2. Create the default Roles and assign Permissions
      const roleService = (await import('../role/role.services.js')).default;
      const rolePermissionService = (await import('../rolePermission/rolePermission.services.js')).default;
      const permissionService = (await import('../permission/permission.services.js')).default;

      const allPermissions = await permissionService.getAllPermissions();

      // Helper function to get IDs by name list
      const getPermissionIds = (names) => {
        return allPermissions
          .filter(p => names.includes(p.name))
          .map(p => p._id.toString());
      };

      // Create Community Admin Role
      const adminRole = await roleService.createRole(
        { name: 'Community Admin', description: 'Gated community administrator with full access privileges.', orgId: newOrg._id, isTenantRole: false },
        session
      );

      // A Community Admin receives every permission belonging to the features
      // selected by the Platform Super Admin, plus core administration. Use the
      // same group expansion as updateFeatures so a new community and an
      // existing community always resolve permissions identically.
      const grantedFeatures = expandFeatureKeys(finalFeatures);
      const adminPermissionIds = allPermissions
        .filter((permission) => grantedFeatures.has(permission.feature))
        .map((permission) => permission._id.toString());
      await rolePermissionService.updateRolePermissions(adminRole._id.toString(), adminPermissionIds, session);

      // Create Resident Owner Role
      const ownerRole = await roleService.createRole(
        { name: 'Resident Owner', description: 'Villa Owner residing in the community.', orgId: newOrg._id, isTenantRole: true },
        session
      );
      const ownerPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Resident Owner']);
      await rolePermissionService.updateRolePermissions(ownerRole._id.toString(), ownerPerms, session);

      // Create Resident Tenant Role
      const tenantRole = await roleService.createRole(
        { name: 'Resident Tenant', description: 'Villa Tenant residing in the community.', orgId: newOrg._id, isTenantRole: true },
        session
      );
      const tenantPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Resident Tenant']);
      await rolePermissionService.updateRolePermissions(tenantRole._id.toString(), tenantPerms, session);

      // Create Family Member Role
      const familyRole = await roleService.createRole(
        { name: 'Family Member', description: 'Family member of a resident.', orgId: newOrg._id, isTenantRole: true },
        session
      );
      const familyPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Family Member']);
      await rolePermissionService.updateRolePermissions(familyRole._id.toString(), familyPerms, session);

      // Create Security Guard Role
      const guardRole = await roleService.createRole(
        { name: 'Security Guard', description: 'Security gate staff.', orgId: newOrg._id, isTenantRole: false },
        session
      );
      const guardPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Security Guard']);
      await rolePermissionService.updateRolePermissions(guardRole._id.toString(), guardPerms, session);

      // Create Community Staff Role (Global)
      const communityStaffRole = await roleService.createRole(
        { name: 'Community Staff', description: 'Community Staff (Global Staff): community complaints, maintenance, gate pass and attendance.', orgId: newOrg._id, isTenantRole: false, roleScope: 'COMMUNITY_STAFF' },
        session
      );
      const communityStaffPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Community Staff'] || []);
      await rolePermissionService.updateRolePermissions(communityStaffRole._id.toString(), communityStaffPerms, session);

      // Create Household Staff Role (Unit-Scoped)
      const householdStaffRole = await roleService.createRole(
        { name: 'Household Staff', description: 'Unit Staff (Internal Staff): works only on units allocated by residents.', orgId: newOrg._id, isTenantRole: true, roleScope: 'STAFF' },
        session
      );
      const householdStaffPerms = getPermissionIds(DEFAULT_ROLE_PERMISSIONS['Household Staff'] || []);
      await rolePermissionService.updateRolePermissions(householdStaffRole._id.toString(), householdStaffPerms, session);

      // 3. Handle Community Admin User
      const userService = (await import('../user/user.services.js')).default;
      const normalizedAdminPhone = communityAdmin.phone ? normalizePhone(communityAdmin.phone) : null;
      if (communityAdmin.phone && !normalizedAdminPhone) {
        throw new HttpError(400, 'Phone number must be a valid international number.');
      }
      let communityAdminUser = await userService.resolveUserIdentity({
        email: communityAdmin.email,
        phone: normalizedAdminPhone,
      }, session);

      if (!communityAdminUser) {
          if (!normalizedAdminPhone) {
            throw new HttpError(400, 'Phone number is required for new community admins.');
          }
          const User = (await import('../user/user.model.js')).default;

          let finalUsername = communityAdmin.username;
          let usernameExists = await User.exists({ username: finalUsername }).session(session);
          while (usernameExists) {
            finalUsername = communityAdmin.username + '_' + Math.random().toString(36).substring(2, 6);
            usernameExists = await User.exists({ username: finalUsername }).session(session);
          }

          const newCommunityAdmin = new User({
            name: communityAdmin.fullName,
            username: finalUsername,
            email: communityAdmin.email.toLowerCase(),
            phone: normalizedAdminPhone,
            status: 'Active',
            credentialStatus: 'NOT_INITIALIZED',
            emailVerified: true,
            phoneVerified: true
          });

        communityAdminUser = await newCommunityAdmin.save({ session });
      }

      // 4. Create the Organization Membership linking user, org, and role
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      await orgMembershipService.createMembership(
        { userId: communityAdminUser._id, orgId: newOrg._id, roleIds: [adminRole._id], status: 'Active' },
        session
      );

      await session.commitTransaction();

      // Emit decoupled ORGANIZATION_CREATED event strictly after successful commit
      orgEventEmitter.emit('ORGANIZATION_CREATED', {
        organizationId: newOrg._id.toString(),
        organizationName: newOrg.name,
        creatorUserId: creatorUserId.toString(),
        adminEmail: communityAdminUser.email,
        adminName: communityAdminUser.name,
        adminPhone: communityAdminUser.phone
      });

      // Return clean response payload without sensitive tokens or passwords
      return {
        organization: {
          id: newOrg._id,
          name: newOrg.name,
          organizationType: newOrg.organizationType,
          contactPhone: newOrg.contactPhone,
          contactEmail: newOrg.contactEmail,
          country: newOrg.country,
          state: newOrg.state,
          city: newOrg.city,
          timezone: newOrg.timezone,
          allowedFeatures: newOrg.allowedFeatures,
        },
        communityAdmin: {
          id: communityAdminUser._id,
          fullName: communityAdminUser.name,
          username: communityAdminUser.username,
          email: communityAdminUser.email,
          phone: communityAdminUser.phone
        }
      };
    } catch (error) {
      await session.abortTransaction();
      if (error.code === 11000 || (error.name === 'MongoServerError' && error.code === 11000)) {
        const errorString = (error.message || '').toLowerCase();
        if (errorString.includes('email') || errorString.includes('phone') || errorString.includes('username')) {
          throw new HttpError(409, 'Conflict. Community Admin email, username, or phone already exists.');
        }
        throw new HttpError(409, 'Conflict. Organization name already exists.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async updateOrganizationName(id, name, session = null) {
    const trimmedName = name.trim();
    const existing = await organizationRepository.findByName(trimmedName, session);
    if (existing && existing._id.toString() !== id.toString()) {
      throw new HttpError(409, 'Organization name already exists.');
    }
    return await organizationRepository.updateName(id, trimmedName, session);
  }

  async getWalkInSettings(orgId, session = null) {
    if (!orgId) {
      throw new HttpError(400, 'Organization ID is required.');
    }
    return await organizationRepository.findWalkInSettings(orgId, session);
  }

  async updateWalkInSettings(orgId, changes, session = null) {
    if (!orgId) {
      throw new HttpError(400, 'Organization ID is required.');
    }
    return await organizationRepository.updateWalkInSettings(orgId, changes, session);
  }

  async getOrganizationDetails(orgId) {
    const result = await organizationRepository.findDetailsAndSummary(orgId);
    if (!result) {
      throw new HttpError(404, `Organization with ID ${orgId} not found.`);
    }
    return result;
  }

  async getOrganizationUsers(orgId, { page = 1, limit = 10, search = '', role = '', status = '' }) {
    await this.getOrganizationById(orgId);
    return await organizationRepository.findOrgUsersPaginated(orgId, { page, limit, search, role, status });
  }

  async getOrganizationUserDetails(orgId, userId) {
    await this.getOrganizationById(orgId);
    const userDetail = await organizationRepository.findOrgUserDetails(orgId, userId);
    if (!userDetail) {
      throw new HttpError(404, `User ${userId} not found in Organization ${orgId}.`);
    }
    return userDetail;
  }

  async sendCommunityAdminEmailOtp(email) {
    if (!email) throw new HttpError(400, 'Email address is required.');
    const normalizedEmail = email.trim().toLowerCase();
    const otpService = (await import('../otp/otp.services.js')).default;
    const plainCode = await otpService.createOTP(normalizedEmail, 'COMMUNITY_ADMIN_EMAIL_VERIFICATION', 15);

    const isDev = process.env.NODE_ENV !== 'production';

    orgEventEmitter.emit('COMMUNITY_ADMIN_EMAIL_OTP_SENT', { email: normalizedEmail, code: plainCode });

    return {
      message: `Verification code sent to ${normalizedEmail}`,
      email: normalizedEmail,
      ...(isOtpDebugEnabled() && { devCode: plainCode }),
    };
  }

  async verifyCommunityAdminEmailOtp(email, code) {
    if (!email || !code) throw new HttpError(400, 'Email and OTP code are required.');
    const normalizedEmail = email.trim().toLowerCase();
    const otpService = (await import('../otp/otp.services.js')).default;
    await otpService.verifyOTP(normalizedEmail, code, 'COMMUNITY_ADMIN_EMAIL_VERIFICATION', null, true);
    return {
      verified: true,
      email: normalizedEmail,
      message: 'Community Admin email verified successfully.',
    };
  }
}

export default new OrganizationService();

