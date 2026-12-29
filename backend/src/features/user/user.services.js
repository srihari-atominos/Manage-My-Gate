import { deleteBlobForLocalPath } from '../../services/blobStorage.service.js';
import mongoose from 'mongoose';
import { signToken, verifyToken } from '../../utils/jwt.utils.js';

import userRepository from './user.repository.js';
import userEvents from './user.events.js';
import otpService, { isOtpDebugEnabled } from '../otp/otp.services.js';
import { hashPassword } from '../../utils/crypto.utils.js';
import HttpError from '../../utils/httpError.utils.js';
import logger, { loggerStorage } from '../../utils/logger.utils.js';
import { normalizePhone, maskPhone } from '../../utils/phone.utils.js';
import { isValidAadhaar, normalizeAadhaar } from '../../utils/aadhaar.utils.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import config from '../../config/config.js';
import { generateInviteLink } from './utils/invite.utils.js';
import integrationHubService from '../integrationHub/integrationHub.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../../../');
const uploadDir = path.resolve(projectRoot, config.avatarUploadPath);

export class UserService {
  async getUserById(id, session) {
    const user = await userRepository.findById(id, session);
    if (!user) {
      throw new HttpError(404, `User with ID ${id} not found.`);
    }
    return user;
  }

  async getUserByEmail(email, session) {
    return await userRepository.findByEmail(email, session);
  }

  async getUserByUsername(username, session) {
    return await userRepository.findByUsername(username, session);
  }

  async getUserByEmailOrUsername(emailOrUsername, session) {
    if (!emailOrUsername || typeof emailOrUsername !== 'string') return null;
    const trimmed = emailOrUsername.trim();
    if (!trimmed) return null;

    const userByEmail = await userRepository.findByEmail(trimmed.toLowerCase(), session);
    if (userByEmail) return userByEmail;

    const userByUsername = await userRepository.findByUsername(trimmed, session);
    if (userByUsername) return userByUsername;

    const normalizedPhone = normalizePhone(trimmed);
    if (normalizedPhone) {
      return await userRepository.findByPhone(normalizedPhone, session);
    }
    return null;
  }

  async resolveUserIdentity({ email, phone }, session = null) {
    const matches = new Map();

    if (email && typeof email === 'string' && email.trim()) {
      const uEmail = await userRepository.findByEmail(email.trim().toLowerCase(), session);
      if (uEmail) matches.set(uEmail._id.toString(), { user: uEmail, matchedBy: 'email' });
    }

    if (phone && typeof phone === 'string' && phone.trim()) {
      const normalizedPhone = normalizePhone(phone.trim());
      if (normalizedPhone) {
        const uPhone = await userRepository.findByPhone(normalizedPhone, session);
        if (uPhone) matches.set(uPhone._id.toString(), { user: uPhone, matchedBy: 'phone' });
      }
    }

    if (matches.size > 1) {
      const details = Array.from(matches.values())
        .map((m) => `${m.matchedBy}: '${m.user.email || m.user.username || m.user.phone}' (ID: ${m.user._id})`)
        .join(', ');
      throw new HttpError(
        400,
        `Ambiguous identity detected: Provided email, phone, or username match different existing user accounts (${details}).`
      );
    }

    if (matches.size === 1) {
      return Array.from(matches.values())[0].user;
    }

    return null;
  }

  async getUserByVillaNumber(villaNumber, orgId, session) {
    return await userRepository.findByVillaNumber(villaNumber, orgId, session);
  }

  async createUser(userData, session = null) {
    let localSession = null;
    if (!session) {
      localSession = await mongoose.startSession();
      localSession.startTransaction();
    }
    const currentSession = session || localSession;

    try {
      // Normalization & Validation
      if (userData.email) userData.email = userData.email.trim().toLowerCase();
      if (userData.username) userData.username = userData.username.trim();
      if (userData.phone) {
        const normalizedPhone = normalizePhone(userData.phone);
        if (!normalizedPhone) throw new HttpError(400, 'Invalid phone number format.');
        userData.phone = normalizedPhone;
      }

      // Check uniqueness
      const existingEmail = await userRepository.findByEmail(userData.email, currentSession);
      if (existingEmail) {
        throw new HttpError(400, `User with email '${userData.email}' already exists.`);
      }

      const existingUsername = await userRepository.findByUsername(userData.username, currentSession);
      if (existingUsername) {
        throw new HttpError(400, `User with username '${userData.username}' already exists.`);
      }

      if (userData.phone) {
        const existingPhoneUser = await userRepository.findByPhone(userData.phone, currentSession);
        if (existingPhoneUser) {
          throw new HttpError(400, `User with phone number '${userData.phone}' already exists.`);
        }
      }

      // Hash the password securely using crypto utilities if provided
      if (userData.password) {
        userData.password = await hashPassword(userData.password);
      }

      const newUser = await userRepository.create(userData, currentSession);
      
      if (localSession) {
        await localSession.commitTransaction();
      }
      return newUser;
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

  async getAllUsers(page = 1, limit = 10) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const skip = (page - 1) * limit;
      const { data, totalRecords } = await userRepository.findAllPaginated(skip, limit, session);
      await session.commitTransaction();
      const totalPages = Math.ceil(totalRecords / limit);
      return {
        data,
        pagination: {
          totalRecords,
          currentPage: page,
          totalPages: totalPages || 1,
          limit,
        },
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async updateUser(id, updateData, session = null) {
    let localSession = null;
    if (!session) {
      localSession = await mongoose.startSession();
      localSession.startTransaction();
    }
    const currentSession = session || localSession;
    try {
      await this.getUserById(id, currentSession); // Throws if user doesn't exist
      if (updateData.email && updateData.email.trim()) {
        const normalizedEmail = updateData.email.trim().toLowerCase();
        const existingEmailUser = await userRepository.findByEmail(normalizedEmail, currentSession);
        if (existingEmailUser && existingEmailUser._id.toString() !== id.toString()) {
          throw new HttpError(409, `User with email '${updateData.email}' already exists.`);
        }
        const currentUser = await userRepository.findById(id, currentSession);
        if (currentUser && currentUser.email && currentUser.email.toLowerCase() !== normalizedEmail) {
          if (updateData.emailVerified === undefined) {
            updateData.emailVerified = false;
          }
        }
        updateData.email = normalizedEmail;
      }
      if (updateData.username && updateData.username.trim()) {
        const normalizedUsername = updateData.username.trim();
        const existingUsernameUser = await userRepository.findByUsername(normalizedUsername, currentSession);
        if (existingUsernameUser && existingUsernameUser._id.toString() !== id.toString()) {
          throw new HttpError(409, `User with username '${updateData.username}' already exists.`);
        }
        updateData.username = normalizedUsername;
      }
      if (updateData.phone && String(updateData.phone).trim()) {
        const normalizedPhone = normalizePhone(updateData.phone);
        if (!normalizedPhone) throw new HttpError(400, 'Invalid phone number format.');
        const existingPhoneUser = await userRepository.findByPhone(normalizedPhone, currentSession);
        if (existingPhoneUser && existingPhoneUser._id.toString() !== id.toString()) {
          throw new HttpError(409, `User with phone number '${updateData.phone}' already exists.`);
        }
        updateData.phone = normalizedPhone;
      }
      const updatedUser = await userRepository.update(id, updateData, currentSession);
      if (localSession) {
        await localSession.commitTransaction();
      }
      return updatedUser;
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

  async deleteUserFromOrg(id, orgId) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const user = await userRepository.findById(id, session);
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      await orgMembershipService.deleteMembership(id, orgId, session);

      // Remove user from any Villa residents arrays they might be in within this organization
      const villaService = (await import('../villa/villa.services.js')).default;
      await villaService.removeUserFromAllVillasInOrg(id, orgId, session);

      // Delete technician records linked to this user or email in this org
      const Technician = (await import('../technician/technician.model.js')).default;
      const techOrConditions = [{ userId: id }];
      if (user && user.email) techOrConditions.push({ email: user.email });
      await Technician.deleteMany({ orgId, $or: techOrConditions }).session(session);

      // Clean up invitation tokens for this user in this organization
      const tokenService = (await import('../token/token.services.js')).default;
      await tokenService.deleteTokens({ userId: id, orgId }, session);

      if (!user) {
        await orgMembershipService.deleteMembershipsByUserId(id, session);
        await tokenService.deleteTokens({ userId: id }, session);
        await session.commitTransaction();
        return;
      }

      // Check if user has any OTHER community memberships left across the platform
      const remainingMemberships = await orgMembershipService.getUserMemberships(id, session);
      const remainingCommunityMemberships = remainingMemberships.filter(m => {
        if (!m.orgId) return false;
        const memberOrgId = m.orgId._id ? m.orgId._id.toString() : m.orgId.toString();
        return memberOrgId !== orgId.toString() && !m.orgId.isPlatform;
      });

      if (remainingCommunityMemberships.length === 0) {
        // If they don't belong to any other community organization, hard-delete their global user record and all memberships
        await userRepository.delete(id, session);
        await orgMembershipService.deleteMembershipsByUserId(id, session);
        await Technician.deleteMany({ $or: techOrConditions }).session(session);
        await tokenService.deleteTokens({ userId: id }, session);
        
        // Clean up linked SSO identities
        const userIdentityService = (await import('../userIdentity/userIdentity.services.js')).default;
        await userIdentityService.deleteIdentitiesByUserId(id, session);

        // Revoke all active sessions
        const sessionService = (await import('../session/session.services.js')).default;
        await sessionService.revokeAllUserSessions(id, null, session);
      } else {
        const remaining = remainingCommunityMemberships[0];
        const getResidencyTypeFromMemberType = (type) => {
          switch (type) {
            case 'Owner': return 'Resident Owner';
            case 'Tenant': return 'Tenant';
            case 'Family': return 'Family Member';
            default: return 'None';
          }
        };
        const User = (await import('./user.model.js')).default;
        await User.updateOne(
          { _id: id },
          {
            $set: {
              villaId: remaining.villaId || null,
              residencyType: getResidencyTypeFromMemberType(remaining.residentType),
              roleId: remaining.roleId || null,
              roleIds: remaining.roleIds || []
            }
          }
        ).session(session);
      }

      await session.commitTransaction();
      userEvents.emit('USER_UPDATED', { userId: id, orgId, action: 'deleted' });
      return { id };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async inviteUser(
    email,
    orgId,
    villaId = null,
    residentType = 'None',
    roleName = null,
    phone = '',
    name = '',
    invitationSource = 'WEB',
    inviterId = null,
    onboardingMode = 'INVITATION',
    staffData = {},
    isBulk = false,
    rawPassword = null
  ) {
    if (typeof onboardingMode === 'boolean') {
      isBulk = onboardingMode;
      rawPassword = staffData;
      staffData = {};
      onboardingMode = 'INVITATION';
    } else if (typeof staffData === 'boolean') {
      rawPassword = isBulk;
      isBulk = staffData;
      staffData = {};
    } else if (staffData && typeof staffData === 'object') {
      if (staffData.isBulk !== undefined) isBulk = !!staffData.isBulk;
      if (staffData.rawPassword !== undefined) rawPassword = staffData.rawPassword;
    }
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const mode = (onboardingMode || 'INVITATION').toUpperCase();
      const trimmedEmail = email ? email.trim().toLowerCase() : '';
      const trimmedPhone = phone ? String(phone).trim() : '';
      const phoneToAssign = trimmedPhone ? normalizePhone(trimmedPhone) : '';
      if (trimmedPhone && !phoneToAssign) {
        throw new HttpError(400, 'Invalid phone number format.');
      }

      if (!trimmedEmail && !phoneToAssign) {
        throw new HttpError(400, 'Email address or valid phone number is required.');
      }

      // Step 1: Resolve existing user identity safely across Email and Phone
      const existing = await this.resolveUserIdentity(
          { email: trimmedEmail, phone: phoneToAssign },
          session
        );
        const isExisting = !!existing;
        let isAlreadyActiveMemberAssigningUnit = false;

      // Check if membership already exists in this organization
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      const existingMembership = existing ? await orgMembershipService.getMembership(existing._id, orgId, session) : null;

      if (existing) {
          if (existingMembership && existingMembership.status === 'Active' && existing.status === 'Active' && mode === 'INVITATION') {
            if (villaId) {
              isAlreadyActiveMemberAssigningUnit = true;
            } else {
              throw new HttpError(409, `User '${trimmedEmail || phoneToAssign}' is already an active member of this community.`);
            }
          }

        if (phoneToAssign) {
          const existingPhoneUser = await userRepository.findByPhone(phoneToAssign, session);
          if (existingPhoneUser && existingPhoneUser._id.toString() !== existing._id.toString()) {
            throw new HttpError(409, 'This phone number is already linked to another account.');
          }
        }
      } else {
        if (phoneToAssign) {
          const existingPhoneUser = await userRepository.findByPhone(phoneToAssign, session);
          if (existingPhoneUser) {
            throw new HttpError(409, 'This phone number is already linked to another account.');
          }
        }
      }

      let user = existing;
      if (!existing) {
        let emailToUse = trimmedEmail;
        const cleanedName = name ? name.trim() : '';
        let baseUsername = cleanedName
          ? cleanedName.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()
          : (trimmedEmail ? trimmedEmail.split('@')[0] : `user_${phoneToAssign.replace(/\D/g, '')}`);
        if (!emailToUse && phoneToAssign) {
          emailToUse = `user_${phoneToAssign.replace(/\D/g, '')}@noemail.local`;
        }

        let username = baseUsername;
        let usernameExists = await userRepository.findByUsername(username, session);
        while (usernameExists) {
          username = `${baseUsername}${Math.floor(1000 + Math.random() * 9000)}`;
          usernameExists = await userRepository.findByUsername(username, session);
        }

        const userData = {
          email: emailToUse,
          username: username,
          name: cleanedName || name || username,
          status: rawPassword ? 'Active' : 'Pending Verification',
          credentialStatus: 'NOT_INITIALIZED',
          appAccessStatus: 'NOT_YET_ACCESSED',
          ...(phoneToAssign ? { phone: phoneToAssign } : {}),
        };
        
        if (rawPassword) {
          const { hashPassword } = await import('../../utils/crypto.utils.js');
          userData.password = await hashPassword(rawPassword);
          userData.emailVerified = true;
        }
        
        user = await userRepository.create(userData, session);
      } else {
        const updates = {};
        if (phoneToAssign && !user.phone) updates.phone = phoneToAssign;
        if (name && (!user.name || user.name === user.username)) updates.name = name.trim();
        if (rawPassword) {
          const { hashPassword } = await import('../../utils/crypto.utils.js');
          updates.password = await hashPassword(rawPassword);
          updates.status = 'Active';
          updates.emailVerified = true;
        }
        if (Object.keys(updates).length > 0) {
          user = await userRepository.update(user._id, updates, session);
        }
      }

      // Step 2: Roles resolution & tenant isolation validation
      let roleIds = [];
      let calculatedResidentType = residentType;
      let role = null;
      if (roleName) {
        const roleService = (await import('../role/role.services.js')).default;
        const roleNames = roleName.split(',').map((r) => r.trim()).filter(Boolean);
        for (const rName of roleNames) {
          const foundRole = await roleService.getRoleByName(rName, orgId, session);
          if (foundRole) {
            if (!foundRole.orgId || foundRole.orgId.toString() !== orgId.toString()) {
              throw new HttpError(
                403,
                `Role '${foundRole.name}' is a platform or external role and cannot be assigned to members of this community.`
              );
            }
            roleIds.push(foundRole._id);
            if (!role) role = foundRole;
          }
        }
        if (roleIds.length > 0) {
          if (villaId && (!calculatedResidentType || calculatedResidentType === 'None')) {
            calculatedResidentType = role.name;
          }
        } else {
          throw new HttpError(400, `Role '${roleName}' not found in this community.`);
        }
      }

      // Step 3: Villa validation & unit association
      let membershipUnits = [];
      if (existingMembership && existingMembership.units) {
        membershipUnits = [...existingMembership.units];
      }

      if (villaId) {
        const villaService = (await import('../villa/villa.services.js')).default;
        const targetVilla = await villaService.getUnitById(villaId, orgId, session);
        if (!targetVilla) {
          throw new HttpError(400, `Unit with ID '${villaId}' not found in this community.`);
        }

        const unitIndex = membershipUnits.findIndex(u => u.villaId && u.villaId.toString() === villaId.toString());
        if (unitIndex > -1) {
          membershipUnits[unitIndex].residentType = calculatedResidentType;
        } else {
          membershipUnits.push({ villaId, residentType: calculatedResidentType });
        }
      }

      let rootVillaId = null;
      let rootResidentType = 'None';
      if (membershipUnits.length > 0) {
        rootVillaId = membershipUnits[0].villaId;
        rootResidentType = membershipUnits[0].residentType;
      } else if (villaId) {
        rootVillaId = villaId;
        rootResidentType = calculatedResidentType;
      }

      // Step 4: Membership stays Pending until the user verifies via OTP or accepts the invite
      const targetMembershipStatus = rawPassword ? 'Active' : 'Pending';

      let membership = null;
      if (existingMembership) {
        if (roleIds.length > 0) {
          existingMembership.roleIds = roleIds;
          existingMembership.roleId = roleIds[0] || null;
        }
        
        // Always ensure the units array reflects the latest assignment, even for already active users
        existingMembership.villaId = rootVillaId;
        existingMembership.residentType = rootResidentType;
        existingMembership.units = membershipUnits;
        
        if (existingMembership.status !== 'Active') {
          existingMembership.status = targetMembershipStatus;
        }
        membership = await existingMembership.save({ session });
      } else {
        const initialUnits = villaId ? [{ villaId, residentType: calculatedResidentType }] : [];
        membership = await orgMembershipService.createMembership({
          userId: user._id,
          orgId,
          roleIds,
          roleId: roleIds[0] || null,
          villaId: rootVillaId,
          residentType: rootResidentType,
          units: initialUnits,
          status: targetMembershipStatus
        }, session);
      }

      const userResidencyType = rootVillaId ? (calculatedResidentType || roleName || 'None') : 'None';
      if (!existing && rootVillaId) {
        await userRepository.update(user._id, { residencyType: userResidencyType }, session);
      }

      

      // Step 6: Token Generation & Event Emissions
      const tokenService = (await import('../token/token.services.js')).default;
      await tokenService.deleteTokens({ userId: user._id, orgId, type: 'INVITATION' }, session);
      const result = await tokenService.generateInvitationToken(user._id, orgId, session, invitationSource, inviterId);
      const invitationToken = result.invitationToken;

      const OutboxEvent = (await import('../outbox/outboxEvent.model.js')).default;
      const eventType = mode === 'ADMIN_ANNOUNCEMENT' ? 'USER_ANNOUNCED' : 'USER_INVITED';
      const outboxEvent = new OutboxEvent({
        eventType,
        payload: { email: user.email, phone: user.phone, orgId, invitationToken, invitationSource, inviterId, onboardingMode: mode },
        status: 'COMPLETED',
      });
      await outboxEvent.save({ session });

      const isStaffDesignated = staffData?.isStaff || (roleName && this.isStaffRole(roleName));
      if (isStaffDesignated || roleName) {
        await this.syncTechnicianForStaffUser(user._id, orgId, [roleName].filter(Boolean), session, {
          ...staffData,
          name: user.name || name,
          email: user.email,
          phone: user.phone,
          status: targetMembershipStatus,
          villaId: rootVillaId || villaId || null,
          inviterId,
          allowReactivateDeleted: true,
        });
      }

      await session.commitTransaction();

      // Step 5: Immediate Unit Assignment only when membership is already Active;
      // Pending invitees are assigned to the villa upon OTP/invite activation.
      if ((villaId || rootVillaId) && (targetMembershipStatus === 'Active' || isAlreadyActiveMemberAssigningUnit)) {
        const targetAssignVillaId = villaId || rootVillaId;
        const targetAssignResidentType = villaId ? calculatedResidentType : rootResidentType;
        const villaService = (await import('../villa/villa.services.js')).default;
        await villaService.assignExistingUser(targetAssignVillaId, user._id, targetAssignResidentType, orgId, false).catch((err) => {
          logger.warn(`Immediate villa assignment warning: ${err.message}`);
        });
      }

      const domainEventName = mode === 'ADMIN_ANNOUNCEMENT' ? 'USER_ANNOUNCED' : (isAlreadyActiveMemberAssigningUnit ? 'UNIT_ASSIGNED' : 'USER_INVITED');
      userEvents.emit(domainEventName, {
        email: user.email,
        phone: user.phone,
        orgId,
        invitationToken,
        invitationSource,
        villaId: rootVillaId || villaId,
        roleName: roleName || (role ? role.name : null),
        userId: user._id,
        inviterId,
        isExisting,
        isBulk,
        rawPassword,
        onboardingMode: mode,
      });

      userEvents.emit('USER_UPDATED', { userId: user._id, orgId, action: mode === 'ADMIN_ANNOUNCEMENT' ? 'announced' : 'invited', invitationSource });

      return {
        user,
        invitationToken,
        invitationSource,
        membership,
        inviteLink: generateInviteLink(invitationToken),
        onboardingMode: mode,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  isStaffRole(roleName) {
    if (!roleName) return false;
    const lower = String(roleName).toLowerCase().trim();
    return (
      lower.includes('staff') ||
      lower.includes('vendor') ||
      lower.includes('technician') ||
      lower.includes('maintenance') ||
      lower.includes('maid') ||
      lower.includes('driver') ||
      lower.includes('cook') ||
      lower.includes('gardener') ||
      lower.includes('electrician') ||
      lower.includes('plumber') ||
      lower.includes('carpenter') ||
      lower.includes('cleaner') ||
      lower.includes('housekeeping')
    );
  }

  async syncTechnicianForStaffUser(userId, orgId, roleNames = [], session = null, staffExtra = {}) {
    try {
      let isStaff = staffExtra.isStaff || roleNames.some(r => this.isStaffRole(r));
      const { isStaffRoleScope, staffCategoryForRoleScope } = await import('../technician/staffCategory.utils.js');
      // An explicit category from the caller wins; otherwise it follows the role's scope
      // (Community Staff → COMMUNITY, Unit Staff → UNIT).
      let staffCategory = staffExtra.staffCategory || null;
      let staffRoleId = staffExtra.roleId || null;
      // Callers that already resolved a Role Builder role can provide its scope.
      // This avoids depending on a second name lookup during reconciliation.
      if (isStaffRoleScope(staffExtra.roleScope)) {
        isStaff = true;
        staffCategory = staffCategory || staffCategoryForRoleScope(staffExtra.roleScope);
        staffExtra.communityOnly = staffExtra.roleScope === 'COMMUNITY_STAFF' && staffExtra.communityOnly === true;
      }

      if (roleNames.length > 0 && orgId) {
        try {
          const roleService = (await import('../role/role.services.js')).default;
          for (const rName of roleNames) {
            const roleDoc = await roleService.getRoleByName(rName, orgId, session);
            if (roleDoc && isStaffRoleScope(roleDoc.roleScope)) {
              isStaff = true;
              staffCategory = staffCategory || staffCategoryForRoleScope(roleDoc.roleScope);
              staffRoleId = staffRoleId || roleDoc._id;
              // This toggle belongs to the Role Builder role, not a per-user staff form.
              staffExtra.communityOnly = roleDoc.roleScope === 'COMMUNITY_STAFF' && roleDoc.communityOnly === true;
              break;
            }
          }
        } catch (_) {
          // ignore lookup errors, fallback to isStaff
        }
      }

      if (!isStaff) return;

      let name = staffExtra.name;
      let email = staffExtra.email;
      let phone = staffExtra.phone;
      let status = staffExtra.status;

      if (!name || !email) {
        const user = await userRepository.findById(userId, session);
        if (user) {
          name = name || user.name || user.username;
          email = email || user.email;
          phone = phone || user.phone;
          status = status || (user.status === 'Active' ? 'Active' : 'Pending');
        }
      }

      const technicianService = (await import('../technician/technician.service.js')).default;
      const tech = await technicianService.syncOrUpsertTechnicianFromUser({
        userId,
        orgId,
        name: name || 'Staff Member',
        email: email || '',
        phone: phone || 'N/A',
        department: staffExtra.department || null,
        departmentOther: staffExtra.departmentOther || '',
        type: staffExtra.staffType || staffExtra.type || null,
        staffCategory,
        roleId: staffRoleId || undefined,
        communityOnly: staffExtra.communityOnly === true,
        designation: staffExtra.designation || '',
        defaultDesignation: roleNames[0] || 'Staff',
        staffCode: staffExtra.staffCode || null,
        aadhaarNumber: staffExtra.aadhaarNumber || staffExtra.authorId || '',
        status: status || 'Active',
        allowReactivateDeleted: !!staffExtra.allowReactivateDeleted,
      }, session);

      // If unit is configured, link staff to unit via StaffUnitAssociation
      const targetVillaId = staffExtra.villaId;
      if (tech && targetVillaId) {
        const staffUnitAssociationService = (await import('../staffUnitAssociation/staffUnitAssociation.service.js')).default;
        await staffUnitAssociationService.createAssociation(
          staffExtra.inviterId || userId,
          orgId,
          {
            villaId: targetVillaId,
            technicianId: tech._id,
            technicianDoc: tech,
            roleOrTrade: staffExtra.roleOrTrade || staffExtra.designation || staffExtra.department || roleNames[0] || 'Household Staff',
            notes: staffExtra.notes || 'Associated via onboarding'
          },
          true,
          session
        ).catch(err => {
          if (err && err.status !== 409 && err.statusCode !== 409) {
            console.error('Failed to link technician to villa during staff user invite:', err);
          }
        });
      }
    } catch (err) {
      // Do not report a successful staff-role assignment when the corresponding
      // Staff Directory record was not created or updated.
      console.error('Failed to sync technician for staff user:', err);
      throw err;
    }
  }

  /**
   * Repairs historic/incomplete role assignments which have a Community Staff or
   * Unit Staff role but no Staff Directory record. It only creates missing rows;
   * it never overwrites an administrator-maintained staff profile.
   */
  async reconcileMissingStaffDirectoryRecords(orgId) {
    const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
    const Technician = (await import('../technician/technician.model.js')).default;
    const { isStaffRoleScope } = await import('../technician/staffCategory.utils.js');

    const memberships = await OrgMembership.find({ orgId })
      .populate('userId', 'name username email phone status')
      .populate('roleId', 'name roleScope communityOnly')
      .populate('roleIds', 'name roleScope communityOnly')
      .lean();

    for (const membership of memberships) {
      const user = membership.userId;
      if (!user?._id) continue;
      const roles = [membership.roleId, ...(Array.isArray(membership.roleIds) ? membership.roleIds : [])].filter(Boolean);
      const staffRole = roles.find((role) => role && isStaffRoleScope(role.roleScope));
      if (!staffRole) continue;

      const existingDirectoryRecord = await Technician.findOne({ orgId, userId: user._id })
        .select('isDeleted')
        .lean();
      // An active row is already in the directory. A deleted row is restored
      // because the user's current Role Builder assignment explicitly marks
      // them as Community Staff or Unit Staff.
      if (existingDirectoryRecord && !existingDirectoryRecord.isDeleted) continue;

      await this.syncTechnicianForStaffUser(user._id, orgId, [staffRole.name], null, {
        roleId: staffRole._id,
        roleScope: staffRole.roleScope,
        communityOnly: staffRole.communityOnly === true,
        name: user.name || user.username,
        email: user.email,
        phone: user.phone,
        status: user.status === 'Active' ? 'Active' : 'Pending',
        allowReactivateDeleted: true,
      });
    }
  }
  async updateUserRoles(userId, orgId, roles, villaId = null, session = null) {
    let localSession = null;
    if (!session) {
      localSession = await mongoose.startSession();
      localSession.startTransaction();
    }
    const currentSession = session || localSession;

    try {
      const roleService = (await import('../role/role.services.js')).default;
      const roleIds = [];
      const foundRoleNames = [];
      const foundRoles = [];
      
      const roleNames = (Array.isArray(roles) ? roles : [roles]).filter(Boolean);
      
      for (const name of roleNames) {
        const role = await roleService.getRoleByName(name, orgId, currentSession);
        if (role) {
          // ----------------------------------------------------
          // Phase 5.2 Bulk Onboarding Role Security Hardening
          // Explicitly block Platform/Global roles (e.g. Super Admin, orgId: null)
          // and strictly enforce cross-organization isolation.
          // ----------------------------------------------------
          if (!role.orgId || role.orgId.toString() !== orgId.toString()) {
            throw new HttpError(
              403,
              `Role '${role.name}' is a platform or external role and cannot be assigned to members of this community.`
            );
          }
          // ----------------------------------------------------
          
          roleIds.push(role._id);
          foundRoleNames.push(role.name);
          foundRoles.push(role);
        } else {
          throw new HttpError(400, `Role '${name}' not found`);
        }
      }

      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      
      let newResidentType = null;
      if (foundRoleNames.includes('Resident Owner')) {
        newResidentType = 'Owner';
      } else if (foundRoleNames.includes('Resident Tenant')) {
        newResidentType = 'Tenant';
      } else if (foundRoleNames.includes('Family Member')) {
        newResidentType = 'Family';
      } else if (foundRoleNames.some(r => this.isStaffRole(r))) {
        newResidentType = 'Household Staff';
      } else if (foundRoleNames.length > 0) {
        newResidentType = foundRoleNames[0];
      }

      const hasUnitScopedRole = foundRoles.some(
        (role) => role.roleScope === 'UNIT' || (!role.roleScope && role.isTenantRole)
      );

      const updatedMembership = await orgMembershipService.updateMembershipRole(
        userId,
        orgId,
        roleIds,
        villaId,
        newResidentType,
        currentSession,
        { clearVillaAssociations: !hasUnitScopedRole }
      );
      if (!updatedMembership) {
        throw new HttpError(404, 'User organization membership not found.');
      }

      // If the user no longer holds any UNIT-scoped (resident/family) role,
      // remove their association from Villa documents in this community.
      if (!hasUnitScopedRole) {
        const villaService = (await import('../villa/villa.services.js')).default;
        await villaService.removeUserFromAllVillasInOrg(userId, orgId, currentSession);
      }
      
      // Staff Directory is driven by Role Builder scope. Adding a staff role creates
      // or restores its record; removing every staff role removes it from the directory.
      const { isStaffRoleScope } = await import('../technician/staffCategory.utils.js');
      const assignedStaffRole = foundRoles.find((role) => isStaffRoleScope(role.roleScope));
      if (assignedStaffRole) {
        await this.syncTechnicianForStaffUser(userId, orgId, [assignedStaffRole.name], currentSession, {
          roleId: assignedStaffRole._id,
          roleScope: assignedStaffRole.roleScope,
          communityOnly: assignedStaffRole.communityOnly === true,
          allowReactivateDeleted: true,
        });
      } else {
        const technicianRepository = (await import('../technician/technician.repository.js')).default;
        const technician = await technicianRepository.findByUserId(userId, orgId);
        if (technician) {
          await technicianRepository.softDelete(technician._id, orgId);
        }
      }

      // Fetch fresh permission array for newly assigned roles
      const rolePermissionService = (await import('../rolePermission/rolePermission.services.js')).default;
      rolePermissionService.clearCache();
      
      let updatedPermissions = [];
      for (const rId of roleIds) {
        const perms = await rolePermissionService.getPermissionsByRoleId(rId, orgId);
        updatedPermissions.push(...perms.map((p) => p.name));
      }
      updatedPermissions = Array.from(new Set(updatedPermissions));

      if (localSession) {
        await localSession.commitTransaction();
      }
      userEvents.emit('USER_UPDATED', {
        userId,
        orgId,
        action: 'roles_updated',
        roles: foundRoleNames,
        roleIds: roleIds.map((r) => r.toString()),
        permissions: updatedPermissions,
      });
      try {
        const notificationService = (await import('../notification/notification.service.js')).default;
        await notificationService.createNotification({
          recipientId: userId,
          orgId,
          senderId: null,
          title: 'Your Role Was Updated',
          body: `Your role is now ${foundRoleNames.join(', ')}. Your access has been updated.`,
          actionUrl: '/',
          type: 'INFO',
          metadata: { type: 'INFO', entityId: String(userId), roles: foundRoleNames },
        });
      } catch (notifyErr) {
        console.warn('Role change notification failed:', notifyErr?.message);
      }
      return { id: userId, roles: foundRoleNames, permissions: updatedPermissions };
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

  async getAllUsersInOrg(orgId, page = 1, limit = 10, filters = {}) {
    const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
    return await orgMembershipService.getPaginatedUsersForOrg(orgId, page, limit, filters);
  }

  async activateUser(id, hashedPassword, session, additionalData = {}) {
    const updatePayload = { password: hashedPassword, status: 'Active', emailVerified: true };
    if (additionalData.name && typeof additionalData.name === 'string' && additionalData.name.trim()) {
      updatePayload.name = additionalData.name.trim();
    }
    if (additionalData.phone && typeof additionalData.phone === 'string' && additionalData.phone.trim()) {
      updatePayload.phone = additionalData.phone.trim();
    }
    const updatedUser = await userRepository.update(id, updatePayload, session);
    return updatedUser;
  }

  
  async requestCurrentContactOtp(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw new HttpError(404, 'User not found.');

    const contact = user.email || user.phone;
    if (!contact) {
      throw new HttpError(400, 'No email or phone number found on your profile to verify.');
    }

    const type = 'AUTHORIZE_UPDATE';
    const length = user.email ? 6 : 4;
    const plainCode = await otpService.createOTP(contact, type, 15, null, null, length);

    if (user.email) {
      const authEvents = (await import('../auth/auth.events.js')).default;
      authEvents.emit('OTP_SENT', { identifier: user.email, code: plainCode, type: 'EMAIL' });
      return { message: 'Authorization code sent to your current email.', type: 'email', ...(process.env.NODE_ENV !== 'production' && { devCode: plainCode }) };
    } else {
      const authEvents = (await import('../auth/auth.events.js')).default;
      authEvents.emit('OTP_SENT', { identifier: user.phone, code: plainCode, type: 'SMS' });
      return { message: 'Authorization code sent to your current phone.', type: 'phone', ...(process.env.NODE_ENV !== 'production' && { devCode: plainCode }) };
    }
  }

  async verifyCurrentContactOtp(userId, code) {
    const user = await userRepository.findById(userId);
    if (!user) throw new HttpError(404, 'User not found.');

    const contact = user.email || user.phone;
    if (!contact) throw new HttpError(400, 'No contact information found to verify.');

    await otpService.verifyOTP(contact, code, 'AUTHORIZE_UPDATE', null, true);

    const updateAuthToken = signToken({ userId: user._id.toString(), authorizedAction: 'UPDATE_CONTACT' }, '15m');
    return { verified: true, updateAuthToken };
  }

  async requestEmailOtp(userId, newEmail) {
    if (!newEmail) {
      throw new HttpError(400, 'New email address is required.');
    }
    const normalizedEmail = newEmail.trim().toLowerCase();

    // 1. Verify user exists
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new HttpError(404, 'User not found.');
    }

    if (user.email && user.email.toLowerCase() === normalizedEmail) {
      throw new HttpError(400, 'The new email address cannot be the same as your current email.');
    }

    // 2. Check if another user already has this email
    const existingUser = await userRepository.findByEmail(normalizedEmail);
    if (existingUser && existingUser._id.toString() !== userId.toString()) {
      throw new HttpError(400, `An account with email '${normalizedEmail}' already exists.`);
    }

    // 3. Generate OTP via otpService (valid for 15 minutes)
    const plainCode = await otpService.createOTP(normalizedEmail, 'VERIFY', 15);

    // 4. Emit event for logging and email dispatch
    userEvents.emit('EMAIL_OTP_SENT', { email: normalizedEmail, code: plainCode });

    return {
      message: `Verification code sent to ${normalizedEmail}`,
      email: normalizedEmail,
      ...(isOtpDebugEnabled() && { devCode: plainCode }),
    };
  }

  async requestPhoneOtp(userId, newPhone) {
    if (!newPhone || typeof newPhone !== 'string' || !newPhone.trim()) {
      throw new HttpError(400, 'New phone number is required.');
    }
    const normalizedPhone = normalizePhone(newPhone.trim());
    if (!normalizedPhone) {
      throw new HttpError(400, 'Invalid phone number format.');
    }

    // 1. Verify user exists
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new HttpError(404, 'User not found.');
    }

    if (user.phone && user.phone === normalizedPhone) {
      throw new HttpError(400, 'The new phone number cannot be the same as your current phone number.');
    }

    // 2. Check if another user already has this phone number
    const existingUser = await userRepository.findByPhone(normalizedPhone);
    if (existingUser && existingUser._id.toString() !== userId.toString()) {
      throw new HttpError(400, `An account with phone number '${newPhone}' already exists.`);
    }

    if (process.env.NODE_ENV === 'production') {
      const [twilio, messageCentral, msg91] = await Promise.all([
        integrationHubService.getGlobalConnectionByProvider('twilio'),
        integrationHubService.getGlobalConnectionByProvider('messagecentral'),
        integrationHubService.getGlobalConnectionByProvider('msg91')
      ]);
      const msg91Env = Boolean(process.env.MSG91_AUTH_KEY && (process.env.MSG91_TEMPLATE_ID || process.env.MSG91_OTP_TEMPLATE_ID));
      if (!twilio && !messageCentral && !msg91 && !msg91Env) {
        throw new HttpError(503, 'SMS verification is temporarily unavailable. Please contact support.');
      }
    }

    // 3. Generate OTP via otpService (valid for 15 minutes)
    const plainCode = await otpService.createOTP(normalizedPhone, 'VERIFY', 15, null, null, 4);

    // 4. Emit event for logging and SMS dispatch
    const authEvents = (await import('../auth/auth.events.js')).default;
    authEvents.emit('OTP_SENT', { identifier: normalizedPhone, code: plainCode, type: 'SMS' });

    return {
      message: `Verification code sent to ${maskPhone(normalizedPhone)}`,
      phone: normalizedPhone,
      ...(isOtpDebugEnabled() && { devCode: plainCode }),
    };
  }

  async updateProfile(id, {
    name,
    phone,
    phoneOtp,
    email,
    emailOtp,
    bio,
    work,
    hometown,
    allowIntercomCalls,
    showPhoneInDirectory,
    shareProfileInDirectory,
    interests,
    notificationPreferences,
    avatarFilename,
    removeAvatar,
  }) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const user = await this.getUserById(id, session);

      
        const isEmailChanged = email !== undefined && email.trim() !== '' && email.trim().toLowerCase() !== (user.email || '').toLowerCase();
        const isPhoneChanged = phone !== undefined && phone.trim() !== '' && phone.trim() !== (user.phone || '');
        
        if (isEmailChanged || isPhoneChanged) {
          const updateAuthToken = arguments[1].updateAuthToken;
          if (!updateAuthToken) {
            throw new HttpError(401, 'Contact update authorization token is missing. Please verify your current contact first.');
          }
          try {
            const decoded = verifyToken(updateAuthToken);
            if (decoded.userId !== id.toString() || decoded.authorizedAction !== 'UPDATE_CONTACT') {
              throw new HttpError(401, 'Invalid or expired contact update authorization token.');
            }
          } catch (err) {
            throw new HttpError(401, 'Invalid or expired contact update authorization token.');
          }
        }

        const payload = { $set: {}, $unset: {} };
      if (name !== undefined) payload.$set.name = name;
      if (bio !== undefined) payload.$set.bio = String(bio).trim();
      if (work !== undefined) payload.$set.work = String(work).trim();
      if (hometown !== undefined) payload.$set.hometown = String(hometown).trim();
      if (allowIntercomCalls !== undefined) payload.$set.allowIntercomCalls = Boolean(allowIntercomCalls);
      if (showPhoneInDirectory !== undefined) payload.$set.showPhoneInDirectory = Boolean(showPhoneInDirectory);
      if (shareProfileInDirectory !== undefined) payload.$set.shareProfileInDirectory = Boolean(shareProfileInDirectory);
      if (interests !== undefined) {
        payload.$set.interests = interests
          .map((interest) => String(interest).trim())
          .filter(Boolean);
      }
      if (notificationPreferences && typeof notificationPreferences === 'object') {
        if (notificationPreferences.push !== undefined) {
          payload.$set['notificationPreferences.push'] = Boolean(notificationPreferences.push);
        }
        if (notificationPreferences.email !== undefined) {
          payload.$set['notificationPreferences.email'] = Boolean(notificationPreferences.email);
        }
        if (notificationPreferences.sms !== undefined) {
          payload.$set['notificationPreferences.sms'] = Boolean(notificationPreferences.sms);
        }
      }

      // Phone change verification via OTP
      if (phone !== undefined) {
        if (phone === null || (typeof phone === 'string' && phone.trim() === '')) {
          payload.$unset.phone = 1;
          payload.$set.phoneVerified = false;
        } else {
          const normalizedPhone = normalizePhone(String(phone).trim());
          if (!normalizedPhone) throw new HttpError(400, 'Invalid phone number format.');
          if (normalizedPhone !== (user.phone || '')) {
            const existingPhoneUser = await userRepository.findByPhone(normalizedPhone, session);
            if (existingPhoneUser && existingPhoneUser._id.toString() !== id.toString()) {
              throw new HttpError(400, `User with phone number '${phone}' already exists.`);
            }

            if (!phoneOtp || String(phoneOtp).trim() === '') {
              throw new HttpError(400, 'Verification OTP code is required to update phone number.');
            }

            await otpService.verifyOTP(normalizedPhone, String(phoneOtp).trim(), 'VERIFY', session, true);

            payload.$set.phone = normalizedPhone;
            payload.$set.phoneVerified = true;
          }
        }
      }

      // Email change verification via OTP
      if (email !== undefined && email.trim() !== '') {
        const normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail !== (user.email || '').toLowerCase()) {
          const existingEmailUser = await userRepository.findByEmail(normalizedEmail, session);
          if (existingEmailUser && existingEmailUser._id.toString() !== id.toString()) {
            throw new HttpError(400, `User with email '${normalizedEmail}' already exists.`);
          }

          if (!emailOtp || emailOtp.trim() === '') {
            throw new HttpError(400, 'Verification OTP code is required to update email address.');
          }

          await otpService.verifyOTP(normalizedEmail, emailOtp.trim(), 'VERIFY', session, true);

          payload.$set.email = normalizedEmail;
          payload.$set.emailVerified = true;
        }
      }

      if (removeAvatar) {
        payload.$unset.avatar = 1;

        // Delete old avatar from disk if it exists
        if (user.avatar) {
          const oldFilename = path.basename(user.avatar);
          const oldFilePath = path.join(uploadDir, oldFilename);
          void deleteBlobForLocalPath(oldFilePath);
          if (fs.existsSync(oldFilePath)) {
            fs.unlink(oldFilePath, (err) => {
              if (err) console.error('Error deleting old avatar file:', err);
            });
          }
          const publicAvatarDir = path.resolve(projectRoot, 'public/uploads/avatars');
          const oldPublicFilePath = path.join(publicAvatarDir, oldFilename);
          if (fs.existsSync(oldPublicFilePath)) {
            fs.unlink(oldPublicFilePath, (err) => {
              if (err) console.error('Error deleting old public avatar file:', err);
            });
          }
        }
      } else if (avatarFilename !== undefined) {
        payload.$set.avatar = `uploads/avatars/${avatarFilename}`;

        // Ensure public/uploads/avatars directory has a synced copy as well
        const publicAvatarDir = path.resolve(projectRoot, 'public/uploads/avatars');
        if (!fs.existsSync(publicAvatarDir)) {
          try {
            fs.mkdirSync(publicAvatarDir, { recursive: true });
          } catch (e) {}
        }
        const sourcePath = path.join(uploadDir, avatarFilename);
        const publicDestPath = path.join(publicAvatarDir, avatarFilename);
        if (fs.existsSync(sourcePath) && !fs.existsSync(publicDestPath)) {
          try {
            fs.copyFileSync(sourcePath, publicDestPath);
          } catch (e) {}
        }

        // Delete old avatar from disk if it exists
        if (user.avatar) {
          const oldFilename = path.basename(user.avatar);
          const oldFilePath = path.join(uploadDir, oldFilename);
          void deleteBlobForLocalPath(oldFilePath);
          if (fs.existsSync(oldFilePath)) {
            fs.unlink(oldFilePath, (err) => {
              if (err) console.error('Error deleting old avatar file:', err);
            });
          }
          const oldPublicFilePath = path.join(publicAvatarDir, oldFilename);
          if (fs.existsSync(oldPublicFilePath)) {
            fs.unlink(oldPublicFilePath, (err) => {
              if (err) console.error('Error deleting old public avatar file:', err);
            });
          }
        }
      }

      if (Object.keys(payload.$set).length === 0) delete payload.$set;
      if (Object.keys(payload.$unset).length === 0) delete payload.$unset;

      const updatedUser = await userRepository.update(id, payload, session);
      await session.commitTransaction();
      
      userEvents.emit('USER_UPDATED', { userId: id, action: 'profile_updated' });
      return updatedUser;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async bulkValidateUsers(contacts, orgId) {
    const emails = contacts.map(c => c.email?.trim().toLowerCase()).filter(Boolean);
    const phones = contacts.map(c => c.phone?.trim()).filter(Boolean);

    if (emails.length === 0 && phones.length === 0) {
      return { existingEmails: [], existingPhones: [] };
    }

    const User = (await import('./user.model.js')).default;
    const existingUsers = await User.find({
      $or: [
        { email: { $in: emails } },
        { phone: { $in: phones } }
      ]
    }).select('_id email phone').lean();

    if (existingUsers.length === 0) {
      return { existingEmails: [], existingPhones: [] };
    }

    const existingUserIds = existingUsers.map(u => u._id);

    const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
    const existingMemberships = await OrgMembership.find({
      userId: { $in: existingUserIds },
      orgId: orgId
    }).select('userId').lean();

    const memberUserIds = existingMemberships.map(m => m.userId.toString());
    const memberUsers = existingUsers.filter(u => memberUserIds.includes(u._id.toString()));

    return {
      existingEmails: memberUsers.map(u => u.email).filter(Boolean),
      existingPhones: memberUsers.map(u => u.phone).filter(Boolean)
    };
  }

  async bulkInviteUsers(invitations, orgId, defaultSource = 'WEB', inviterId = null, onboardingMode = 'INVITATION') {
    const successes = [];
    const failures = [];

    const villaService = (await import('../villa/villa.services.js')).default;

    for (const invite of invitations) {
      const {
        email,
        phone = '',
        name = '',
        residentType = 'None',
        roleName,
        villaNumber,
        villaId: payloadVillaId,
        invitationSource: itemSource,
        onboardingMode: itemMode,
        password: rawPassword,
      } = invite;
      const trimmedEmail = email ? email.trim().toLowerCase() : '';
      const trimmedPhone = phone ? String(phone).trim() : '';
      const source = (itemSource || defaultSource || 'WEB').toUpperCase();
      const mode = (itemMode || onboardingMode || 'INVITATION').toUpperCase();

      try {
        if (!roleName) {
          throw new HttpError(400, 'Role is required.');
        }

        let villaId = payloadVillaId || null;

        const roleService = (await import('../role/role.services.js')).default;
        const roleObj = roleName ? await roleService.getRoleByName(roleName.trim(), orgId) : null;
        // Check if role is a staff role or global community role
        const isStaff =
          this.isStaffRole(roleName) ||
          (roleObj && (roleObj.roleScope === 'STAFF' || roleObj.roleScope === 'COMMUNITY_STAFF')) ||
          Boolean(invite.isStaff || invite.department || invite.designation);
        const isCommunityAdmin = /community\s*admin/i.test(String(roleName || ''));

        if (isCommunityAdmin && !trimmedEmail) {
          throw new HttpError(400, 'Email address is required for Community Admin.');
        }
        if (!isStaff && !trimmedEmail && !trimmedPhone) {
          throw new HttpError(400, 'Either email address or phone number is required.');
        }
        const isGlobalRole = roleObj
          ? roleObj.roleScope === 'GLOBAL' || roleObj.roleScope === 'COMMUNITY_STAFF' || (!roleObj.isTenantRole && roleObj.roleScope !== 'STAFF')
          : ['community admin', 'security guard', 'community staff'].includes((roleName || '').toLowerCase().trim());

        // If not a global role (or if it's a unit-scoped staff role) and not 'None', resolve villa / unit number if provided
        const hasExplicitVillaId = Boolean(villaId);
        const isNoneUnit = !hasExplicitVillaId && (!villaNumber || String(villaNumber).trim().toLowerCase() === 'none');
        if (!isGlobalRole && !villaId && !isNoneUnit) {
          const rawUnitStr = String(villaNumber).trim();
          let villa = await villaService.getVillaByNumber(rawUnitStr, orgId);

          if (!villa) {
            // Match formats like "101 (Block A)", "Unit 101 (Block A)", "Unit 101", "101"
            const match = rawUnitStr.match(/^(?:Unit\s+)?([^\s(]+)(?:\s*\((.*?)\))?$/i);
            if (match) {
              const unitNum = match[1]?.trim();
              const blockName = match[2]?.trim();

              if (blockName) {
                villa = await villaService.getVillaByNumber(unitNum, orgId, blockName);
              }
              if (!villa && unitNum) {
                villa = await villaService.getVillaByNumber(unitNum, orgId);
              }
            }
          }

          if (villa) {
            villaId = villa._id;
          }
        } else if (isGlobalRole || isNoneUnit) {
          villaId = null;
        }

        const rawAadhaar =
          invite.aadhaarNumber ||
          invite.aadhaar ||
          invite.aadhar ||
          invite.authorId ||
          invite.staffData?.aadhaarNumber ||
          '';
        if (isStaff && String(rawAadhaar).trim() && !isValidAadhaar(rawAadhaar)) {
          throw new HttpError(400, 'Aadhaar number must contain exactly 12 digits.');
        }
        const normalizedAadhaar = isStaff && rawAadhaar ? normalizeAadhaar(rawAadhaar) : '';

        const staffData = isStaff
          ? {
              isStaff: true,
              department: invite.department || 'Others',
              staffType: invite.staffType || invite.type || 'In-House Staff',
              designation: invite.designation || (roleObj ? roleObj.name : roleName),
              staffCode: invite.staffCode || null,
              aadhaarNumber: normalizedAadhaar,
            }
          : {};

        // Staff rows with neither email nor phone cannot create a login account via inviteUser;
        // create the staff profile directly via technicianService.createTechnician instead.
        if (isStaff && !trimmedEmail && !trimmedPhone) {
          if (!roleObj?._id) {
            throw new Error(`Staff role "${roleName || 'unknown'}" not found in this community.`);
          }
          const { default: technicianService } = await import('../technician/technician.service.js');
          await technicianService.createTechnician(orgId, {
            name: name || '',
            email: '',
            phone: '',
            roleId: roleObj._id,
            department: invite.department || 'Others',
            type: invite.staffType || invite.type || 'In-House Staff',
            designation: invite.designation || roleObj.name || roleName,
            staffCode: invite.staffCode || undefined,
            aadhaarNumber: normalizedAadhaar,
          });
        } else {
          // Call the single inviteUser logic with full identity, staff & onboarding parameters
          await this.inviteUser(
            trimmedEmail,
            orgId,
            villaId,
            residentType,
            roleName,
            trimmedPhone,
            name,
            source,
            inviterId,
            mode,
            staffData,
            true, // isBulk
            rawPassword
          );
        }

        successes.push({
          email: trimmedEmail || undefined,
          phone: trimmedPhone || undefined,
          name: name || undefined,
          status: mode === 'ADMIN_ANNOUNCEMENT' ? 'Announced' : 'Invited',
          role: roleName,
          villaNumber: villaNumber || '',
          invitationSource: source,
          onboardingMode: mode,
        });
      } catch (error) {
        failures.push({
          email: trimmedEmail || undefined,
          phone: trimmedPhone || undefined,
          name: name || undefined,
          error: error.message || 'Invitation failed',
          code: error.details?.code || null,
          role: roleName || '',
          villaNumber: villaNumber || '',
          invitationSource: source,
          onboardingMode: mode,
        });
      }
    }

    return {
      total: invitations.length,
      successCount: successes.length,
      failureCount: failures.length,
      successes,
      failures,
    };
  }

  /**
   * Revokes an existing invitation by ID within an organization.
   * Atomic operation wrapped in a Mongoose transaction.
   *
   * @param {string} invitationId - Token ID or token string
   * @param {string} orgId - Organization context
   * @param {string} [inviterId=null] - Requesting admin ID
   */
  async revokeInvitation(invitationId, orgId, inviterId = null) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const tokenService = (await import('../token/token.services.js')).default;
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;

      // 1. Revoke the token using strict lifecycle enforcement
      const tokenDoc = await tokenService.revokeInvitationToken(invitationId, orgId, inviterId, session);

      // 2. If the user had a pending membership in this organization, update it to Rejected
      if (tokenDoc.userId) {
        const membership = await orgMembershipService.getMembership(tokenDoc.userId, orgId, session);
        if (membership && membership.status === 'Pending') {
          await orgMembershipService.updateStatus(tokenDoc.userId, orgId, 'Rejected', session);
        }

        // 3. Remove any pending villa assignments for this user in this organization
        const villaService = (await import('../villa/villa.services.js')).default;
        await villaService.removeUserFromAllVillasInOrg(tokenDoc.userId, orgId, session).catch(() => null);
      }

      await session.commitTransaction();

      // 4. Emit domain events
      userEvents.emit('INVITATION_REVOKED', {
        invitationId,
        userId: tokenDoc.userId,
        orgId,
        inviterId,
      });
      userEvents.emit('USER_UPDATED', {
        userId: tokenDoc.userId,
        orgId,
        action: 'invitation_revoked',
      });

      return {
        message: 'Invitation revoked successfully',
        invitationId,
        userId: tokenDoc.userId,
        orgId,
        status: 'REVOKED',
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Lists invitations for an organization with pagination, filtering, and recipient search.
   * Exclusively delegates to tokenService adhering to feature isolation.
   * @param {Object} params
   */
  async listInvitations(params) {
    const tokenService = (await import('../token/token.services.js')).default;
    return await tokenService.listInvitations(params);
  }

  /**
   * Resends an eligible invitation (PENDING or EXPIRED).
   * Generates a new cryptographically secure token, invalidates old token,
   * re-triggers dual-audience notification, and returns safe administrative metadata.
   * Protected with concurrency-safe single-consumer atomic update.
   *
   * @param {string} invitationId - Invitation token document ID
   * @param {string} orgId - Organization context from authenticated session
   * @param {string} [inviterId=null] - Requesting admin ID
   */
  async resendInvitation(invitationId, orgId, inviterId = null) {
    if (!invitationId) {
      throw new HttpError(400, 'Invitation ID is required.');
    }
    if (!orgId) {
      throw new HttpError(400, 'Organization context is required.');
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const tokenService = (await import('../token/token.services.js')).default;
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;

      // 1. Fetch the target invitation token
      const targetToken = await tokenService.findTokenById(invitationId, session);
      if (!targetToken) {
        throw new HttpError(404, 'Invitation not found.');
      }

      // 2. Strict tenant verification
      if (targetToken.orgId && targetToken.orgId.toString() !== orgId.toString()) {
        throw new HttpError(403, 'Forbidden. Invitation belongs to another organization.');
      }

      // 3. Type verification
      if (targetToken.type !== 'INVITATION') {
        throw new HttpError(400, 'Specified token is not an invitation.');
      }

      // 4. Strict lifecycle validation guards
      if (targetToken.status === 'ACCEPTED' || targetToken.used === true) {
        throw new HttpError(400, 'Cannot resend an invitation that has already been accepted or consumed.');
      }
      if (targetToken.status === 'REJECTED') {
        throw new HttpError(400, 'Cannot resend an invitation that has already been rejected.');
      }
      if (targetToken.status === 'REVOKED') {
        throw new HttpError(400, 'Cannot resend an invitation that has been revoked. Please create a new invitation instead.');
      }

      // 5. Determine correct invalidation status:
      // Naturally expired tokens remain EXPIRED; pending tokens superseded administratively become REVOKED.
      const isNaturallyExpired = targetToken.status === 'EXPIRED' || (targetToken.expiresAt && new Date() >= targetToken.expiresAt);
      const replacementStatus = isNaturallyExpired ? 'EXPIRED' : 'REVOKED';

      // 6. Concurrency-safe atomic invalidation of the old token
      const oldToken = await tokenService.findAndInvalidateForResend(
        invitationId,
        orgId,
        replacementStatus,
        session
      );

      if (!oldToken) {
        throw new HttpError(409, 'Invitation has already been processed or superseded by another action.');
      }

      // 7. Fetch recipient user details
      const recipient = await userRepository.findById(oldToken.userId, session);
      if (!recipient) {
        throw new HttpError(404, 'Invited recipient user record not found.');
      }

      // 8. Verify and maintain membership status
      const membership = await orgMembershipService.getMembership(recipient._id, orgId, session);
      if (membership && membership.status === 'Active' && recipient.status === 'Active') {
        throw new HttpError(400, 'User is already an active member of this organization.');
      }
      if (membership && recipient.status !== 'Active') {
        membership.status = 'Pending';
        await membership.save({ session });
      }

      // 9. Generate brand-new cryptographically secure invitation token
      const newResult = await tokenService.generateInvitationToken(
        oldToken.userId,
        orgId,
        session,
        oldToken.invitationSource || 'WEB',
        inviterId
      );

      // 10. Resolve role name if assigned
      let roleName = null;
      if (membership && membership.roleId) {
        try {
          const roleService = (await import('../role/role.services.js')).default;
          const role = await roleService.getRoleById(membership.roleId, session);
          if (role) roleName = role.name;
        } catch (e) {}
      }

      // 11. Transactional outbox event for audit
      try {
        const OutboxEvent = (await import('../outbox/outboxEvent.model.js')).default;
        const outboxEvent = new OutboxEvent({
          eventType: 'USER_INVITED',
          payload: {
            email: recipient.email,
            orgId,
            invitationToken: newResult.invitationToken,
            invitationSource: oldToken.invitationSource || 'WEB',
            inviterId,
            isResend: true,
          },
          status: 'COMPLETED',
        });
        await outboxEvent.save({ session });
      } catch (e) {}

      await session.commitTransaction();

      // 12. Emit domain events for dual-audience notification
      const isExisting = !!(recipient.status === 'Active' || (recipient.password && recipient.password.length > 0));
      userEvents.emit('USER_INVITED', {
        email: recipient.email,
        phone: recipient.phone,
        orgId,
        invitationToken: newResult.invitationToken,
        invitationSource: oldToken.invitationSource || 'WEB',
        villaId: membership?.villaId || null,
        roleName,
        userId: recipient._id,
        inviterId,
        isExisting,
        isResend: true,
      });

      userEvents.emit('USER_UPDATED', {
        userId: recipient._id,
        orgId,
        action: 'invitation_resent',
        invitationSource: oldToken.invitationSource || 'WEB',
      });

      // 13. Return safe administrative response (zero raw credentials or hashes)
      return {
        message: 'Invitation resent successfully',
        invitationId: newResult.tokenDoc._id,
        recipientEmail: recipient.email,
        recipientName: recipient.name,
        status: 'PENDING',
        expiresAt: newResult.tokenDoc.expiresAt,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async getUsersByIds(ids, session = null) {
    const User = (await import('./user.model.js')).default;
    return await User.find({ _id: { $in: ids } }).session(session);
  }

  async getUserByPhone(phone, session = null) {
    return await userRepository.findByPhone(phone, session);
  }

  async getUserByEmailOrPhone(identifier, session = null) {
    const trimmed = identifier.trim();
    if (trimmed.includes('@')) {
      return await userRepository.findByEmail(trimmed.toLowerCase(), session);
    }
    return await userRepository.findByPhone(trimmed, session);
  }

  /**
   * Self-service account deletion for the authenticated user.
   * Purges personal identifying information while preserving financial integrity.
   * @param {string} userId - Authenticated user ID
   */
  async deleteOwnAccount(userId) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const user = await userRepository.findById(userId, session);
      if (!user) {
        throw new HttpError(404, 'User account not found.');
      }

      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      const villaService = (await import('../villa/villa.services.js')).default;

      // 1. Remove user from all villas in every organization they have membership in
      const memberships = await orgMembershipService.getUserMemberships(userId, session);
      if (Array.isArray(memberships)) {
        for (const m of memberships) {
          const orgId = m.orgId?._id ? m.orgId._id.toString() : m.orgId?.toString();
          if (orgId) {
            await villaService.removeUserFromAllVillasInOrg(userId, orgId, session).catch((err) => {
              logger.warn(`Could not remove user ${userId} from villas in org ${orgId}:`, err.message);
            });
          }
        }
      }

      // 2. Remove all memberships across organizations
      await orgMembershipService.deleteMembershipsByUserId(userId, session);

      // 3. Remove all community notes created by the user
      const CommunityNote = (await import('../communityNote/communityNote.model.js')).default;
      if (CommunityNote) {
        await CommunityNote.deleteMany({ userId }).session(session);
      }

      // 4. Remove linked SSO identities (collect Apple refresh tokens first, revoke after commit)
      const { UserIdentity } = await import('../userIdentity/userIdentity.model.js');
      const appleIdentities = await UserIdentity.find({ userId, provider: 'apple' }).session(session).lean();
      const appleRefreshTokens = appleIdentities
        .map((identity) => identity?.profileData?.appleRefreshToken)
        .filter(Boolean);
      const userIdentityService = (await import('../userIdentity/userIdentity.services.js')).default;
      if (userIdentityService && typeof userIdentityService.deleteIdentitiesByUserId === 'function') {
        await userIdentityService.deleteIdentitiesByUserId(userId, session);
      }

      // 5. Revoke all active sessions and refresh tokens
      const sessionService = (await import('../session/session.services.js')).default;
      if (sessionService && typeof sessionService.revokeAllUserSessions === 'function') {
        await sessionService.revokeAllUserSessions(userId, null, session);
      }

      // 6. Delete technician entries if any
      const Technician = (await import('../technician/technician.model.js')).default;
      if (Technician) {
        const techConditions = [{ userId }];
        if (user.email) techConditions.push({ email: user.email });
        await Technician.deleteMany({ $or: techConditions }).session(session);
      }

      // 7. Purge direct messages and conversations
      const Message = (await import('../directoryMessage/message.model.js')).default;
      const Conversation = (await import('../directoryMessage/conversation.model.js')).default;
      if (Message) {
        await Message.deleteMany({ $or: [{ senderId: userId }, { receiverId: userId }] }).session(session);
      }
      if (Conversation) {
        await Conversation.deleteMany({ participants: userId }).session(session);
      }

      // 8. Purge all notification records for this user
      const Notification = (await import('../notification/notification.model.js')).default;
      if (Notification) {
        await Notification.deleteMany({ $or: [{ recipientId: userId }, { senderId: userId }] }).session(session);
      }

      // 9. Anonymize complaint PII snapshots (denormalized resident data)
      const Complaint = (await import('../complaint/complaint.model.js')).default;
      if (Complaint) {
        await Complaint.updateMany(
          { residentId: userId },
          {
            $set: {
              residentName: 'Deleted User',
              residentEmail: null,
              residentMobile: null,
            },
          }
        ).session(session);
      }

      // 10. Anonymize user personal data and set status to 'Deleted'
      await userRepository.anonymize(userId, session);

      // 11. Collect file paths for post-commit cleanup (avatar + complaint attachments)
      const filesToClean = [];
      if (user.avatar) {
        filesToClean.push(user.avatar);
      }

      await session.commitTransaction();

      // Post-commit: revoke Sign in with Apple tokens (Guideline 5.1.1(v)); best-effort, never blocks deletion.
      if (appleRefreshTokens.length > 0) {
        const { revokeRefreshToken } = await import('../userIdentity/providerAdapters/apple.revocation.js');
        await Promise.all(appleRefreshTokens.map((token) => revokeRefreshToken(token)));
      }

      // Post-commit: Clean up physical uploaded files from disk (non-transactional, best-effort)
      for (const filePath of filesToClean) {
        try {
          const absolutePath = path.isAbsolute(filePath)
            ? filePath
            : path.resolve(projectRoot, filePath);
          void deleteBlobForLocalPath(absolutePath);
          if (fs.existsSync(absolutePath)) {
            fs.unlinkSync(absolutePath);
            logger.info(`Cleaned up file for deleted user ${userId}: ${absolutePath}`);
          }
        } catch (fileErr) {
          logger.warn(`Could not clean up file for deleted user ${userId}: ${fileErr.message}`);
        }
      }

      // Emit event for real-time decoupling
      userEvents.emit('USER_UPDATED', { userId, action: 'account_deleted' });

      return {
        success: true,
        message: 'Account deleted successfully. All personal data has been removed.',
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Public unauthenticated account deletion request handler.
   * Logs deletion request for administrative verification without exposing account existence.
   * @param {Object} params - { email, mobile, reason }
   */
  async requestAccountDeletion({ email, mobile, reason }) {
    logger.info(`[Public Deletion Request] Request received for Email: ${email || 'N/A'}, Mobile: ${mobile || 'N/A'}`);

    try {
      // Internal audit search (non-disclosing)
      if (email || mobile) {
        const existingUser =
          (await userRepository.findByEmail(email)) || (await userRepository.findByPhone(mobile));
        if (existingUser) {
          logger.info(`[Public Deletion Request] Matched existing user ID: ${existingUser._id}. Pending verification ticket generated.`);
          userEvents.emit('USER_UPDATED', { userId: existingUser._id, action: 'deletion_requested', email, mobile });
        }
      }
    } catch (err) {
      logger.warn(`[Public Deletion Request] Non-blocking audit lookup error: ${err.message}`);
    }

    // Always return uniform security-safe confirmation response
    return {
      success: true,
      message: 'Your request has been received. If the information matches an active account, we will contact you through your registered contact method to complete the identity verification process.',
    };
  }
}

export default new UserService();
