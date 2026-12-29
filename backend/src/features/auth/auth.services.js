import userService from '../user/user.services.js';
import { isUserContactVerified } from '../user/user.model.js';
import roleService from '../role/role.services.js';
import rolePermissionService from '../rolePermission/rolePermission.services.js';
import { comparePassword } from '../../utils/crypto.utils.js';
import { signToken, verifyToken } from '../../utils/jwt.utils.js';
import HttpError from '../../utils/httpError.utils.js';
import logger, { loggerStorage } from '../../utils/logger.utils.js';
import tokenService from '../token/token.services.js';
import otpService, { isOtpDebugEnabled } from '../otp/otp.services.js';
import sessionService from '../session/session.services.js';
import userIdentityService from '../userIdentity/userIdentity.services.js';
import integrationHubService from '../integrationHub/integrationHub.service.js';
import config from '../../config/config.js';
import authEvents from './auth.events.js';
import userEvents from '../user/user.events.js';
import { normalizePhone } from '../../utils/phone.utils.js';
import { sendOtpNotification } from './auth.listeners.js';
import { UserIdentity } from '../userIdentity/userIdentity.model.js';
import { exchangeAuthorizationCode } from '../userIdentity/providerAdapters/apple.revocation.js';

// Same wording whether or not an account exists, so code requests can't reveal accounts
const OTP_SENT_PHONE_MESSAGE = 'If an account exists for this phone number, a verification code has been sent.';
const OTP_SENT_EMAIL_MESSAGE = 'If an account exists for this email, a verification code has been sent.';

/** Plain codes are only echoed back when OTP_DEBUG=true outside production. */
const devCodeField = (identifier, plainCode) => {
  if (!isOtpDebugEnabled()) return {};
  logger.info(`[OTP_DEBUG] Code for ${identifier}: ${plainCode}`);
  return { devCode: plainCode };
};

export const DISABLED_ACCOUNT_STATUSES = ['Suspended', 'Blocked', 'Deleted'];

/** Proving who you are (OTP, invite link, setup code) must never re-enable an account an admin disabled. */
function assertAccountEnabled(user) {
  if (DISABLED_ACCOUNT_STATUSES.includes(user.status)) {
    throw new HttpError(403, `Your account has been ${user.status.toLowerCase()}. Please contact support.`);
  }
}

class AuthService {
async getScopedTokenPayload(user, targetOrgId = null, targetRole = null, targetVillaId = null, targetAssignment = null) {
    // If targetVillaId was passed as an assignment object, normalize arguments
    if (typeof targetVillaId === 'object' && targetVillaId !== null && !targetVillaId._bsontype && (targetVillaId.id || targetVillaId.targetAssignmentId || targetVillaId.name)) {
      targetAssignment = targetVillaId;
      targetVillaId = targetVillaId.villaId || null;
    }
    const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
    const memberships = await orgMembershipService.getUserMemberships(user._id);

    // Active memberships strictly (organization status is Active and membership status is Active, or missing for legacy documents)
    const activeMemberships = memberships.filter((m) => 
      m.orgId && 
      (!m.orgId.status || m.orgId.status.toLowerCase() === 'active') && 
      (!m.status || ['active', 'pending'].includes(m.status.toLowerCase()))
    );

    let selectedMembership = null;
    const targetOrgIdStr = targetOrgId ? targetOrgId.toString() : null;

    if (targetOrgIdStr) {
      if (targetVillaId) {
        const targetVillaIdStr = targetVillaId.toString();
        selectedMembership = activeMemberships.find((m) => 
          m.orgId._id.toString() === targetOrgIdStr && 
          ((m.units && m.units.some(u => u.villaId && (u.villaId._id ? u.villaId._id.toString() === targetVillaIdStr : u.villaId.toString() === targetVillaIdStr))) ||
           (m.villaId && (m.villaId._id ? m.villaId._id.toString() === targetVillaIdStr : m.villaId.toString() === targetVillaIdStr)))
        );
      }
      // Fallback to first membership in org if no specific villa requested or found
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => m.orgId._id.toString() === targetOrgIdStr);
      }
      if (!selectedMembership) {
        if (user.isPlatform === true) {
          selectedMembership = activeMemberships.find((m) => m.orgId && m.orgId.isPlatform === true) || activeMemberships[0];
        } else {
          throw new HttpError(403, 'Access denied. You do not have an active membership in this workspace.');
        }
      }
    } else {
      // Primary context selection:
      // 1. Prefer the user's last active organization (remembered from their last session)
      if (user.lastActiveOrgId) {
        selectedMembership = activeMemberships.find((m) => m.orgId._id.toString() === user.lastActiveOrgId.toString());
      }
      
      // 2. Prefer a non-platform community workspace that has a villa assigned
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => !m.orgId.isPlatform && m.villaId);
      }
      // 2b. Fallback to any non-platform community workspace
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => !m.orgId.isPlatform);
      }
      // 3. Fall back to the first active workspace (e.g. System Platform for Platform Super Admin)
      if (!selectedMembership && activeMemberships.length > 0) {
        selectedMembership = activeMemberships[0];
      }
    }

    let roleName = null;
    let permissions = [];
    let orgId = null;
    let isPlatform = false;
    let activeRoleObj = null;
    let roleNames = [];

    if (selectedMembership) {
      if (selectedMembership.status === 'Pending') {
        orgMembershipService.updateStatus(user._id, selectedMembership.orgId._id, 'Active').catch(() => {});
        selectedMembership.status = 'Active';
      }
      userEvents.emit('USER_ACTIVATED', { userId: user._id, orgId: selectedMembership.orgId._id });
      orgId = selectedMembership.orgId._id.toString();
      isPlatform = selectedMembership.orgId.isPlatform || false;

      // Consolidate all roles assigned to this user within the selected organization
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === orgId);
      const roles = [];
      for (const m of sameOrgMemberships) {
        if (m.roleIds && m.roleIds.length > 0) {
          roles.push(...m.roleIds.filter(Boolean));
        } else if (m.roleId) {
          roles.push(m.roleId);
        }
      }

      // Deduplicate roles by name
      const uniqueRoles = [];
      const seenRoleNames = new Set();
      for (const r of roles) {
        if (r && r.name && !seenRoleNames.has(r.name)) {
          seenRoleNames.add(r.name);
          uniqueRoles.push(r);
        }
      }

      roleNames = uniqueRoles.map(r => r?.name).filter(Boolean);

      if (targetRole) {
        if (!roleNames.includes(targetRole)) {
          throw new HttpError(400, `User does not have role '${targetRole}' in this organization.`);
        }
        roleName = targetRole;
        activeRoleObj = uniqueRoles.find(r => r?.name === roleName);
        if (activeRoleObj) {
          const permissionsList = await rolePermissionService.getPermissionsByRoleId(activeRoleObj._id);
          permissions = permissionsList.map((permission) => permission.name);
        }
      } else {
        roleName = roleNames.length > 0 ? roleNames[0] : null;
        if (roleName) {
          activeRoleObj = uniqueRoles.find(r => r?.name === roleName);
          if (activeRoleObj) {
            const permissionsList = await rolePermissionService.getPermissionsByRoleId(activeRoleObj._id);
            permissions = permissionsList.map((permission) => permission.name);
          }
        }
      }
    }

    // Consolidate active memberships by organization for availableWorkspaces
    const orgWorkspaceMap = new Map();
    for (const m of activeMemberships) {
      if (!m.orgId || !m.orgId._id) continue;
      const oId = m.orgId._id.toString();
      const mRoles = [];
      if (m.roleIds && m.roleIds.length > 0) {
        mRoles.push(...m.roleIds.filter(Boolean));
      } else if (m.roleId) {
        mRoles.push(m.roleId);
      }
      const validRoles = mRoles.filter(Boolean);
      const hasResidentInWs = validRoles.some(r => /resident|tenant|owner|family/i.test(r.name || ''));
      const firstUnit = m.units && m.units.length > 0 ? m.units[0] : null;
      const primaryVillaDoc = hasResidentInWs ? (m.villaId || firstUnit?.villaId || null) : null;
      const primaryVillaId = primaryVillaDoc
        ? (primaryVillaDoc._id ? primaryVillaDoc._id.toString() : primaryVillaDoc.toString())
        : null;
      const primaryVillaNumber = primaryVillaDoc?.unitNumber || null;
      const residentType = hasResidentInWs ? (m.residentType || firstUnit?.residentType || 'None') : 'None';

      if (!orgWorkspaceMap.has(oId)) {
        orgWorkspaceMap.set(oId, {
          orgId: oId,
          name: m.orgId.name,
          isPlatform: m.orgId.isPlatform || false,
          roleNames: validRoles.map(r => r.name),
          villaId: primaryVillaId,
          villaNumber: primaryVillaNumber,
          residentType,
        });
      } else {
        const existing = orgWorkspaceMap.get(oId);
        for (const r of validRoles) {
          if (!existing.roleNames.includes(r.name)) {
            existing.roleNames.push(r.name);
          }
        }
        if (hasResidentInWs && !existing.villaId && primaryVillaId) {
          existing.villaId = primaryVillaId;
          existing.villaNumber = primaryVillaNumber;
          existing.residentType = residentType;
        }
      }
    }

    const availableWorkspaces = Array.from(orgWorkspaceMap.values()).map((ws) => ({
      orgId: ws.orgId,
      name: ws.name,
      isPlatform: ws.isPlatform,
      roleName: ws.roleNames.join(', ') || null,
      roles: ws.roleNames,
      villaId: ws.villaId,
      villaNumber: ws.villaNumber,
      residentType: ws.residentType,
    }));

    // Role type flags
    const isResidentRole = /resident|tenant|owner|family/i.test(roleName || '');
    if (!isResidentRole) {
      targetVillaId = null;
    }

    // Discover accessible units for this user in the active organization ONLY if active role is a Resident role
    const accessibleUnits = [];
    if (selectedMembership && isResidentRole) {
      const selectedOrgIdStr = selectedMembership.orgId._id.toString();
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === selectedOrgIdStr);
      for (const m of sameOrgMemberships) {
        if (m.units && m.units.length > 0) {
          for (const unit of m.units) {
            if (unit.villaId) {
              const vId = unit.villaId._id ? unit.villaId._id.toString() : unit.villaId.toString();
              if (!accessibleUnits.some(u => u.villaId === vId)) {
                accessibleUnits.push({
                  villaId: vId,
                  villaNumber: unit.villaId.unitNumber || '',
                  block: unit.villaId.blockOrBuilding || '',
                  residentType: unit.residentType || m.residentType || 'None'
                });
              }
            }
          }
        }
        if (m.villaId) {
          const vId = m.villaId._id ? m.villaId._id.toString() : m.villaId.toString();
          if (!accessibleUnits.some(u => u.villaId === vId)) {
            accessibleUnits.push({
              villaId: vId,
              villaNumber: m.villaId.unitNumber || '',
              block: m.villaId.blockOrBuilding || '',
              residentType: m.residentType || 'None'
            });
          }
        }
      }

      // Also discover any units in this organization where the user is an assigned resident or owner in the Villa collection
      try {
        const Villa = (await import('../villa/villa.model.js')).default;
        const assignedVillas = await Villa.find({
          orgId: selectedMembership.orgId._id,
          $or: [
            { 'residents.userId': user._id },
            { primaryResidentId: user._id },
            { ownerId: user._id }
          ]
        }).lean();

        for (const v of assignedVillas) {
          const vId = v._id.toString();
          if (!accessibleUnits.some(u => u.villaId === vId)) {
            const residentEntry = v.residents?.find(r => r.userId?.toString() === user._id.toString());
            const resType = residentEntry?.residencyType || (v.ownerId?.toString() === user._id.toString() ? 'Resident Owner' : 'Resident');
            accessibleUnits.push({
              villaId: vId,
              villaNumber: v.unitNumber || '',
              block: v.blockOrBuilding || '',
              residentType: resType
            });
          }
        }
      } catch (villaErr) {
        // Non-blocking fallback
      }
    }

    // --- ASSIGNMENT & SCOPE RESOLUTION ---
    const allAssignmentsByRole = {};
    for (const rName of roleNames) {
      allAssignmentsByRole[rName] = [];
    }

    if (selectedMembership) {
      const selectedOrgIdStr = selectedMembership.orgId._id.toString();
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === selectedOrgIdStr);

      // 1. Explicit assignments configured directly in OrgMembership.assignments
      for (const m of sameOrgMemberships) {
        if (m.assignments && Array.isArray(m.assignments) && m.assignments.length > 0) {
          for (const asg of m.assignments) {
            const asgRole = asg.roleName || (asg.roleId?.name) || roleName;
            const item = {
              id: asg._id ? asg._id.toString() : (asg.entityId ? asg.entityId.toString() : asg.name),
              name: asg.name,
              type: asg.assignmentType || 'general',
              role: asgRole,
              metadata: asg.metadata || {}
            };
            if (!allAssignmentsByRole[asgRole]) {
              allAssignmentsByRole[asgRole] = [];
            }
            if (!allAssignmentsByRole[asgRole].some(x => x.name.toLowerCase() === item.name.toLowerCase())) {
              allAssignmentsByRole[asgRole].push(item);
            }
          }
        }
      }

      // 2. Resident / Unit Assignments (ONLY for resident roles)
      const residentRoles = roleNames.filter(r => /resident|tenant|owner|family/i.test(r));
      for (const rRole of residentRoles) {
        if (allAssignmentsByRole[rRole].length === 0) {
          for (const u of accessibleUnits) {
            const uName = u.villaNumber ? `Villa ${u.villaNumber}` : (u.block ? `${u.block} Unit` : 'Villa Unit');
            if (!allAssignmentsByRole[rRole].some(x => x.id === u.villaId)) {
              allAssignmentsByRole[rRole].push({
                id: u.villaId,
                name: uName,
                type: 'villa',
                role: rRole,
                metadata: {
                  villaId: u.villaId,
                  villaNumber: u.villaNumber,
                  block: u.block,
                  residentType: u.residentType
                }
              });
            }
          }
        }
      }
    }

    // Available assignments for the active role persona
    const availableAssignments = (roleName && allAssignmentsByRole[roleName]) ? allAssignmentsByRole[roleName] : [];

    // Resolve Active Assignment
    let activeAssignment = null;
    let targetAssignmentId = null;
    let targetAssignmentName = null;

    if (targetAssignment) {
      if (typeof targetAssignment === 'string') {
        targetAssignmentId = targetAssignment;
      } else if (typeof targetAssignment === 'object') {
        targetAssignmentId = targetAssignment.id || targetAssignment.targetAssignmentId || null;
        targetAssignmentName = targetAssignment.name || targetAssignment.targetAssignmentName || null;
      }
    }

    if (targetAssignmentId || targetAssignmentName) {
      // STRICT AUTHORIZATION: Validate target assignment belongs to this user, role, and organization
      const matched = availableAssignments.find(a => 
        (targetAssignmentId && a.id.toString() === targetAssignmentId.toString()) ||
        (targetAssignmentName && a.name.toLowerCase() === targetAssignmentName.toLowerCase())
      );
      if (!matched) {
        throw new HttpError(400, `Access denied: Invalid assignment for role '${roleName}' in this organisation.`);
      }
      activeAssignment = matched;
    } else if (targetVillaId) {
      const targetVillaIdStr = targetVillaId.toString();
      const matchedVilla = availableAssignments.find(a => a.id.toString() === targetVillaIdStr || a.metadata?.villaId?.toString() === targetVillaIdStr);
      if (matchedVilla) {
        activeAssignment = matchedVilla;
      }
    }

    if (!activeAssignment && availableAssignments.length > 0) {
      activeAssignment = availableAssignments[0];
    }

    // If active assignment is a villa, ensure targetVillaId matches it
    if (activeAssignment && activeAssignment.type === 'villa') {
      targetVillaId = activeAssignment.id;
    }

    // Resolve primary unit (validating permission if a specific targetVillaId is requested)
    let primaryUnit = null;
    if (selectedMembership && isResidentRole) {
      if (targetVillaId) {
        const targetVillaIdStr = targetVillaId.toString();
        const isTargetVillaAccessible = accessibleUnits.some(u => u.villaId === targetVillaIdStr);
        if (!isTargetVillaAccessible) {
          targetVillaId = null;
        }

        if (selectedMembership.units && selectedMembership.units.length > 0) {
          primaryUnit = selectedMembership.units.find(u => u.villaId && (u.villaId._id ? u.villaId._id.toString() === targetVillaIdStr : u.villaId.toString() === targetVillaIdStr));
        }
        if (!primaryUnit && selectedMembership.villaId) {
          const rootVId = selectedMembership.villaId._id ? selectedMembership.villaId._id.toString() : selectedMembership.villaId.toString();
          if (rootVId === targetVillaIdStr) {
            primaryUnit = {
              villaId: selectedMembership.villaId,
              residentType: selectedMembership.residentType || 'None'
            };
          }
        }
        if (!primaryUnit) {
          const matchedAccessible = accessibleUnits.find(u => u.villaId === targetVillaIdStr);
          if (matchedAccessible) {
            const Villa = (await import('../villa/villa.model.js')).default;
            const villaDoc = await Villa.findById(targetVillaIdStr).lean();
            if (villaDoc) {
              primaryUnit = {
                villaId: villaDoc,
                residentType: matchedAccessible.residentType || 'Resident'
              };
            }
          }
        }
      }

      if (!primaryUnit && selectedMembership.units && selectedMembership.units.length > 0) {
        primaryUnit = selectedMembership.units[0];
      }
      if (!primaryUnit && selectedMembership.villaId) {
        primaryUnit = {
          villaId: selectedMembership.villaId,
          residentType: selectedMembership.residentType || 'None'
        };
      }
      if (!primaryUnit && accessibleUnits.length > 0) {
        const firstAccessible = accessibleUnits[0];
        const Villa = (await import('../villa/villa.model.js')).default;
        const villaDoc = await Villa.findById(firstAccessible.villaId).lean();
        if (villaDoc) {
          primaryUnit = {
            villaId: villaDoc,
            residentType: firstAccessible.residentType || 'Resident'
          };
        }
      }
    }

    const villaInfo = (isResidentRole && primaryUnit?.villaId) ? {
      id: primaryUnit.villaId._id ? primaryUnit.villaId._id.toString() : primaryUnit.villaId.toString(),
      villaNumber: primaryUnit.villaId.unitNumber || '',
      block: primaryUnit.villaId.blockOrBuilding || '',
      intercom: primaryUnit.villaId.intercom || '',
      occupancyStatus: primaryUnit.villaId.status || '',
      residentType: primaryUnit.residentType || 'None',
    } : null;

    let visitorContext = 'None';
    if (permissions && permissions.length > 0) {
      if (
        permissions.includes('visitor:admin') ||
        permissions.includes('visitor:admin_console') ||
        permissions.includes('visitor:community_passes') ||
        permissions.includes('visitor:blocklist') ||
        permissions.includes('visitor:security_logs')
      ) {
        visitorContext = 'Admin';
      } else if (permissions.includes('visitor:guard') || permissions.includes('visitor:gate_console')) {
        visitorContext = 'Guard';
      } else if (permissions.includes('visitor:resident')) {
        visitorContext = 'Resident';
      }
    }

    const activeOrgName = selectedMembership?.orgId?.name || null;
    const activeOrgCountryCode = selectedMembership?.orgId?.countryCode || 'IN';

    // Fire-and-forget: Remember the newly resolved community as the user's last active organization
    if (orgId && (!user.lastActiveOrgId || user.lastActiveOrgId.toString() !== orgId)) {
      import('../user/user.model.js').then((m) => {
        m.default.updateOne({ _id: user._id }, { $set: { lastActiveOrgId: orgId } }).catch(() => {});
      });
    }

    return {
      tokenPayload: {
        id: user._id,
        email: user.email,
        username: user.username,
        role: roleName,
        roleId: activeRoleObj ? activeRoleObj._id.toString() : null,
        roleScope: activeRoleObj?.roleScope || (isPlatform ? 'GLOBAL' : 'GLOBAL'),
        roles: roleNames || [],
        orgId,
        orgName: activeOrgName,
        organizationName: activeOrgName,
        activeOrganizationName: activeOrgName,
        orgCountryCode: activeOrgCountryCode,
        isPlatform,
        visitorContext,
        activeAssignment: activeAssignment ? {
          id: activeAssignment.id,
          name: activeAssignment.name,
          type: activeAssignment.type,
          role: activeAssignment.role,
          metadata: activeAssignment.metadata || {},
        } : null,
        availableAssignments,
        accessibleAssignments: allAssignmentsByRole,
        assignedGate: activeAssignment?.type === 'gate' ? activeAssignment.name : (user.gate || ''),
        assignedFacility: activeAssignment?.type === 'facility' ? activeAssignment.name : '',
        villaId: isResidentRole && villaInfo ? villaInfo.id : null,
        villaNumber: isResidentRole && villaInfo ? villaInfo.villaNumber : '',
        villaBlock: isResidentRole && villaInfo ? villaInfo.block : '',
        residentType: isResidentRole && villaInfo ? villaInfo.residentType : 'None',
        accessibleUnits: isResidentRole ? accessibleUnits : [],
      },
      permissions,
      availableWorkspaces,
    };
  }

  /**
   * Which first screen the app should open. Derived from server-side permissions,
   * never from role names (custom roles exist). It only picks a screen; every
   * request is still authorised server-side.
   * @returns {'platform'|'community_admin'|'member'|'pending_invitations'|'no_community'}
   */
  _computeLanding(tokenPayload, permissions = [], pendingInvitations = []) {
    if (tokenPayload.isPlatform) return 'platform';
    if (!tokenPayload.orgId) return 'no_community';
    const granted = new Set(permissions.map((p) => (typeof p === 'string' ? p : p?.name)).filter(Boolean));
    const adminPermissions = ['*', 'users:create', 'roles:create', 'roles:update'];
    return adminPermissions.some((p) => granted.has(p)) ? 'community_admin' : 'member';
  }

  /**
   * The single login result returned by every sign-in method (password, email
   * code, phone code, SSO, invitation acceptance). Creates the session.
   */
  async _buildLoginResult(user, { targetOrgId = null, deviceInfo = {}, method = 'unknown' } = {}) {
    const [{ tokenPayload, permissions, availableWorkspaces }, refreshToken, pendingInvitations] = await Promise.all([
      this.getScopedTokenPayload(user, targetOrgId),
      sessionService.createSession(user._id, deviceInfo || {}),
      import('./invitationAcceptance.js').then(({ listPendingInvitationsForUser }) => listPendingInvitationsForUser(user._id)),
    ]);
    if (tokenPayload.isPlatform && tokenPayload.role === 'Super Admin' && !permissions.includes('*')) {
      permissions.push('*');
    }
    const token = signToken(tokenPayload);

    authEvents.emit('LOGIN_SUCCESS', { userId: user._id, method });

    if (tokenPayload.roleId && !tokenPayload.visitorConfig) {
      const RoleModel = (await import('../role/role.model.js')).default;
      const roleDoc = await RoleModel.findById(tokenPayload.roleId).select('visitorConfig').lean().catch(() => null);
      tokenPayload.visitorConfig = roleDoc?.visitorConfig || null;
    }

    return {
      token,
      refreshToken,
      user: this._formatAuthUser(user, tokenPayload, permissions, availableWorkspaces),
      availableWorkspaces,
      pendingInvitations,
      landing: this._computeLanding(tokenPayload, permissions, pendingInvitations),
    };
  }

  /**
   * After identity is verified (OTP or SSO): accept the exact invitation if a
   * token was supplied, otherwise sign in normally. An invited placeholder
   * without a token gets a short-lived ticket and its pending invitations to
   * choose from instead of a session.
   * Runs inside the caller's transaction; returns a function that completes the
   * login after commit.
   */
  async _completeVerifiedLogin(user, { inviteToken = null, verifiedVia, session, treatAsPlaceholder = false }) {
    if (['Suspended', 'Blocked', 'Deleted'].includes(user.status)) {
      throw new HttpError(403, `Your account has been ${user.status.toLowerCase()}. Please contact support.`);
    }
    const isPlaceholder = treatAsPlaceholder || user.status === 'Pending Verification' || user.status === 'Pending';
    const { acceptInvitationForUser, emitInvitationAccepted, listPendingInvitationsForUser, issueIdentityTicket } =
      await import('./invitationAcceptance.js');

    if (inviteToken) {
      const { orgId } = await acceptInvitationForUser(user, { rawToken: inviteToken }, verifiedVia, session);
      return async (deviceInfo, method) => {
        emitInvitationAccepted(user._id, orgId);
        return this._buildLoginResult(user, { targetOrgId: orgId, deviceInfo, method });
      };
    }

    if (isPlaceholder) {
      const pendingInvitations = await listPendingInvitationsForUser(user._id);
      if (pendingInvitations.length === 0) {
        // OTP/SSO proves identity. A Pending membership is the durable admin invite record,
        // including when the email-link token has expired or was replaced.
        const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
        const pendingMembership = await OrgMembership.findOne({ userId: user._id, status: 'Pending' }).populate('orgId', 'status').session(session);
        if (!pendingMembership?.orgId || (pendingMembership.orgId.status && pendingMembership.orgId.status !== 'Active')) {
          return async (deviceInfo, method) => this._buildLoginResult(user, { deviceInfo, method });
        }
        const orgId = String(pendingMembership.orgId._id || pendingMembership.orgId);
        const User = (await import('../user/user.model.js')).default;
        const userUpdate = { status: 'Active', ...(verifiedVia === 'email' ? { emailVerified: true } : {}), ...(verifiedVia === 'phone' ? { phoneVerified: true } : {}) };
        await User.updateOne({ _id: user._id }, { $set: userUpdate }).session(session);
        Object.assign(user, userUpdate);
        const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
        await orgMembershipService.updateStatus(user._id, orgId, 'Active', session);
        return async (deviceInfo, method) => {
          emitInvitationAccepted(user._id, orgId);
          return this._buildLoginResult(user, { targetOrgId: orgId, deviceInfo, method });
        };
      }
      
      const firstInvite = pendingInvitations[0];
      const { orgId } = await acceptInvitationForUser(user, { invitationId: firstInvite.id }, verifiedVia, session);
      
      return async (deviceInfo, method) => {
        emitInvitationAccepted(user._id, orgId);
        return this._buildLoginResult(user, { targetOrgId: orgId, deviceInfo, method });
      };
    }

    if (user.status !== 'Active') {
      const User = (await import('../user/user.model.js')).default;
      await User.updateOne({ _id: user._id }, { $set: { status: 'Active' } }).session(session);
      user.status = 'Active';
    }
    return async (deviceInfo, method) => this._buildLoginResult(user, { deviceInfo, method });
  }

  /** Pending invitations for a signed-in user. */
  async getPendingInvitations(userId) {
    const { listPendingInvitationsForUser } = await import('./invitationAcceptance.js');
    return listPendingInvitationsForUser(userId);
  }

  /**
   * Accept one invitation chosen from the pending list. The caller is
   * either signed in, or holds a fresh identity ticket from OTP/SSO verification.
   */
  async respondToInvitation({ invitationId = null, inviteToken = null, authUserId = null, ticket = null, deviceInfo = {} }) {
    const ref = inviteToken ? { rawToken: inviteToken } : { invitationId };
    const { verifyIdentityTicket, acceptInvitationForUser, emitInvitationAccepted } =
      await import('./invitationAcceptance.js');
    let userId = authUserId;
    let verifiedVia = 'session';
    if (!userId) {
      const claims = verifyIdentityTicket(ticket);
      userId = claims.userId;
      verifiedVia = claims.verifiedVia;
    }

    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    session.startTransaction();
    let orgId;
    let user;
    try {
      user = await userService.getUserById(userId, session);
      if (['Suspended', 'Blocked', 'Deleted'].includes(user.status)) {
        throw new HttpError(403, 'Account is inactive or suspended.');
      }
      ({ orgId } = await acceptInvitationForUser(user, ref, verifiedVia, session));
      await session.commitTransaction();
    } catch (error) {
      try { await session.abortTransaction(); } catch (_) {}
      throw error;
    } finally {
      await session.endSession();
    }

emitInvitationAccepted(user._id, orgId);
    return this._buildLoginResult(user, { targetOrgId: orgId, deviceInfo, method: 'invitation' });
  }

  /**
   * Helper to format consistent auth user payload containing unit and organization context.
   */
  _formatAuthUser(user, tokenPayload, permissions = [], availableWorkspaces = []) {
    return {
      id: user._id,
      email: user.email,
      status: user.status,
      username: user.username,
      name: user.name || user.username || user.email,
      phone: user.phone || '',
      avatar: user.avatar || '',
      bio: user.bio || '',
      work: user.work || '',
      hometown: user.hometown || '',
      allowIntercomCalls: Boolean(user.allowIntercomCalls),
      showPhoneInDirectory: user.showPhoneInDirectory !== false,
      shareProfileInDirectory: user.shareProfileInDirectory === true,
      interests: Array.isArray(user.interests) ? user.interests : [],
      role: tokenPayload.role,
      roleId: tokenPayload.roleId,
      roles: tokenPayload.roles,
      permissions: Array.isArray(permissions) ? permissions : [],
      visitorConfig: tokenPayload.visitorConfig || null,
      orgId: tokenPayload.orgId,
      activeOrgId: tokenPayload.orgId,
      orgName: tokenPayload.orgName,
      organizationName: tokenPayload.organizationName,
      activeOrganizationName: tokenPayload.activeOrganizationName,
      orgCountryCode: tokenPayload.orgCountryCode || 'IN',
      isPlatform: tokenPayload.isPlatform,
      visitorContext: tokenPayload.visitorContext,
      activeAssignment: tokenPayload.activeAssignment || null,
      availableAssignments: tokenPayload.availableAssignments || [],
      accessibleAssignments: tokenPayload.accessibleAssignments || {},
      assignedGate: tokenPayload.assignedGate || '',
      assignedFacility: tokenPayload.assignedFacility || '',
      villaId: tokenPayload.villaId,
      villaNumber: tokenPayload.villaNumber,
      activeVillaNumber: tokenPayload.villaNumber,
      unitNumber: tokenPayload.villaNumber,
      villaBlock: tokenPayload.villaBlock,
      residentType: tokenPayload.residentType,
      accessibleUnits: tokenPayload.accessibleUnits || [],
      availableWorkspaces,
    };
  }

  /**
   * Authenticates user and generates a token with flattened permission scopes.
   * @param {object} loginData - Payload containing login (email/username) and password
   */
  
  /**

   * Registers a new user with standard credentials.
   * Decoupled from organization setup.
   * @param {object} registerData - Payload containing email, username, and password
   */
  async register(registerData) {
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Wrap the user creation process in a transaction to ensure database consistency.
    session.startTransaction();

    try {
      const { email, password, phone } = registerData;

      // If user already exists and is pending, just resend OTP instead of throwing an error
      const existingUser = await userService.getUserByEmail(email, session);
      if (existingUser) {
        if (existingUser.status === 'Pending Verification') {
          const plainCode = await otpService.createOTP(email, 'REGISTER', 15, session);
          await session.commitTransaction();
          sendOtpNotification({ identifier: email, code: plainCode, type: 'EMAIL' }).catch(err => logger.error('Failed to send OTP:' + err.message));
          return {
            message: 'Registration successful. OTP sent for verification.',
            email: existingUser.email,
            status: 'Pending Verification'
          };
        } else {
          throw new HttpError(400, `User with email '${email}' already exists.`);
        }
      }

      // Extract name from registerData
      let nameToUse = registerData.name || (registerData.firstName || registerData.lastName ? `${registerData.firstName || ''} ${registerData.lastName || ''}`.trim() : '');
      nameToUse = nameToUse.trim();

      // Derive username: prioritize name, fallback to email prefix
      let derivedUsername;
      if (nameToUse) {
        derivedUsername = nameToUse.replace(/[^a-zA-Z0-9]/g, '');
      } else if (registerData.username) {
        derivedUsername = registerData.username.replace(/[^a-zA-Z0-9]/g, '');
      } else {
        derivedUsername = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
      }

      // Ensure length bounds
      if (derivedUsername.length < 3) {
        derivedUsername = 'user' + Math.floor(100 + Math.random() * 900);
      } else if (derivedUsername.length > 30) {
        derivedUsername = derivedUsername.substring(0, 30);
      }

      // Check if username exists, and generate a unique one if so
      let usernameExists = await userService.getUserByEmailOrUsername(derivedUsername, session).catch(() => null);
      let uniqueUsername = derivedUsername;
      while (usernameExists) {
        const suffix = Math.floor(1000 + Math.random() * 9000).toString();
        uniqueUsername = derivedUsername;
        if (uniqueUsername.length + suffix.length > 30) {
          uniqueUsername = uniqueUsername.substring(0, 30 - suffix.length);
        }
        uniqueUsername = `${uniqueUsername}${suffix}`;
        usernameExists = await userService.getUserByEmailOrUsername(uniqueUsername, session).catch(() => null);
      }

      // Create the User (passing session for transactional execution)
      const newUser = await userService.createUser(
        { 
          email, 
          username: uniqueUsername, 
          password, 
          phone, 
          name: nameToUse || undefined, 
          status: 'Pending Verification',
          emailVerified: false,
          privacyPolicyAcceptedAt: new Date()
        },
        session
      );
      
      // Generate OTP
      const plainCode = await otpService.createOTP(email, 'REGISTER', 15, session);

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      // Emit internal event to trigger email sending
      sendOtpNotification({ identifier: email, code: plainCode, type: 'EMAIL' }).catch(err => logger.error('Failed to send OTP:' + err.message));
      authEvents.emit('USER_CREATED', { userId: newUser._id, provider: 'local' });

      // Automatically populate CRM Inquiry for the registered user
      try {
        const enquiryService = (await import('../platformCrm/enquiry.service.js')).default;
        await enquiryService.ensureInquiry({
          userId: newUser._id,
          contactEmail: newUser.email,
          customerName: nameToUse || newUser.username || newUser.email.split('@')[0],
          contactPhone: newUser.phone || '',
          organizationName: `${nameToUse || newUser.username || 'User'}'s Community`
        }).catch(() => null);
      } catch (inqErr) {
        console.warn('[Register] Non-blocking CRM inquiry auto-creation error:', inqErr.message);
      }
      
      const isDev = process.env.NODE_ENV !== 'production';
      if (isDev) {
        
      }

      return {
        message: 'Registration successful. OTP sent for verification.',
        email: newUser.email,
        status: 'Pending Verification'
      };
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Verifies the registration OTP and activates the user.
   * @param {string} email - User email address
   * @param {string} code - OTP verification code
   * @param {object} deviceInfo - Client device meta
   */
  async verifyRegistrationOtp(email, code, deviceInfo, inviteToken = null) {
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    session.startTransaction();

    try {
      await otpService.verifyOTP(email, code, 'REGISTER', session);

      const user = await userService.getUserByEmail(email, session);
      if (!user) {
        throw new HttpError(404, 'User not found.');
      }

      if (user.status !== 'Pending Verification') {
        throw new HttpError(400, `Account is already ${user.status}`);
      }

      // Activate user
      await userService.updateUser(user._id, { status: 'Active', emailVerified: true }, session);

      const refreshToken = await sessionService.createSession(user._id, deviceInfo, session);
      if (inviteToken) {
        const tokenRes = await tokenService.validateInvitationToken(inviteToken, session);
        if (tokenRes.userId && tokenRes.userId.toString() !== user._id.toString()) throw new HttpError(403, 'Identity mismatch');
        if (!tokenRes.orgId) throw new HttpError(400, 'Invitation is missing community context.');
        if (user.status === 'Pending Verification') { await userService.updateUser(user._id, { status: 'Active' }, session); user.status = 'Active'; }
        await (await import('../orgMembership/orgMembership.services.js')).default.updateStatus(user._id, tokenRes.orgId, 'Active', session);
        const membership = await (await import('../orgMembership/orgMembership.services.js')).default.getMembershipWithVilla(user._id, tokenRes.orgId, session);
        if (membership && membership.units) { const villaService = (await import('../villa/villa.services.js')).default; for (const unit of membership.units) { if (unit.villaId) { await villaService.assignResidentToVilla(unit.villaId._id || unit.villaId, user._id, unit.residentType || 'Resident', session, tokenRes.orgId); } } }
        await tokenService.consumeInvitationToken(inviteToken, session);
      }


      await session.commitTransaction();

      const tokenPayload = {
        id: user._id,
        email: user.email,
        username: user.username,
        role: null,
        permissions: [],
        orgId: null,
        isPlatform: false,
      };

      const token = signToken(tokenPayload);

      authEvents.emit('LOGIN_SUCCESS', { userId: user._id, method: 'register_otp' });

      return {
        token,
        refreshToken,
        user: {
          id: user._id,
          email: user.email,
          username: user.username,
          phone: user.phone,
          name: user.name,
          role: null,
          permissions: [],
          orgId: null,
          isPlatform: false,
          organizations: [],
        },
        availableWorkspaces: [],
      };
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Helper to fetch active user memberships and construct the token payload and available workspaces.
   * @param {object} user - User document
   * @param {string} [targetOrgId=null] - Optional target organization ID to scope the context to
   * @returns {Promise<{tokenPayload: object, availableWorkspaces: Array}>}
   */
  async getScopedTokenPayload(user, targetOrgId = null, targetRole = null, targetVillaId = null, targetAssignment = null) {
    // If targetVillaId was passed as an assignment object, normalize arguments
    if (typeof targetVillaId === 'object' && targetVillaId !== null && !targetVillaId._bsontype && (targetVillaId.id || targetVillaId.targetAssignmentId || targetVillaId.name)) {
      targetAssignment = targetVillaId;
      targetVillaId = targetVillaId.villaId || null;
    }
    const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
    const memberships = await orgMembershipService.getUserMemberships(user._id);

    // Active memberships strictly (organization status is Active and membership status is Active, or missing for legacy documents)
    const activeMemberships = memberships.filter((m) => 
      m.orgId && 
      (!m.orgId.status || m.orgId.status.toLowerCase() === 'active') && 
      (!m.status || ['active', 'pending'].includes(m.status.toLowerCase()))
    );

    let selectedMembership = null;
    const targetOrgIdStr = targetOrgId ? targetOrgId.toString() : null;

    if (targetOrgIdStr) {
      if (targetVillaId) {
        const targetVillaIdStr = targetVillaId.toString();
        selectedMembership = activeMemberships.find((m) => 
          m.orgId._id.toString() === targetOrgIdStr && 
          ((m.units && m.units.some(u => u.villaId && (u.villaId._id ? u.villaId._id.toString() === targetVillaIdStr : u.villaId.toString() === targetVillaIdStr))) ||
           (m.villaId && (m.villaId._id ? m.villaId._id.toString() === targetVillaIdStr : m.villaId.toString() === targetVillaIdStr)))
        );
      }
      // Fallback to first membership in org if no specific villa requested or found
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => m.orgId._id.toString() === targetOrgIdStr);
      }
      if (!selectedMembership) {
        if (user.isPlatform === true) {
          const orgData = await import('../organization/organization.model.js').then(m => m.default.findById(targetOrgIdStr).lean());
          if (!orgData) throw new HttpError(404, 'Target community not found.');
          selectedMembership = {
            orgId: orgData,
            roleIds: [],
            status: 'Active'
          };
        } else {
          throw new HttpError(403, 'Access denied. You do not have an active membership in this workspace.');
        }
      }
    } else {
      // Primary context selection:
      // 1. Prefer the user's last active organization (remembered from their last session)
      if (user.lastActiveOrgId) {
        selectedMembership = activeMemberships.find((m) => m.orgId._id.toString() === user.lastActiveOrgId.toString());
      }
      
      // 2. Prefer a non-platform community workspace that has a villa assigned
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => !m.orgId.isPlatform && m.villaId);
      }
      // 2b. Fallback to any non-platform community workspace
      if (!selectedMembership) {
        selectedMembership = activeMemberships.find((m) => !m.orgId.isPlatform);
      }
      // 3. Fall back to the first active workspace (e.g. System Platform for Platform Super Admin)
      if (!selectedMembership && activeMemberships.length > 0) {
        selectedMembership = activeMemberships[0];
      }
    }

    let roleName = null;
    let permissions = [];
    let orgId = null;
    let isPlatform = false;
    let activeRoleObj = null;
    let roleNames = [];

    if (selectedMembership) {
      if (selectedMembership.status === 'Pending') {
        orgMembershipService.updateStatus(user._id, selectedMembership.orgId._id, 'Active').catch(() => {});
        selectedMembership.status = 'Active';
      }
      userEvents.emit('USER_ACTIVATED', { userId: user._id, orgId: selectedMembership.orgId._id });
      orgId = selectedMembership.orgId._id.toString();
      isPlatform = selectedMembership.orgId.isPlatform || user.isPlatform || false;

      // Consolidate all roles assigned to this user within the selected organization
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === orgId);
      const roles = [];
      for (const m of sameOrgMemberships) {
        if (m.roleIds && m.roleIds.length > 0) {
          roles.push(...m.roleIds.filter(Boolean));
        } else if (m.roleId) {
          roles.push(m.roleId);
        }
      }

      // Deduplicate roles by name
      const uniqueRoles = [];
      const seenRoleNames = new Set();
      for (const r of roles) {
        if (r && r.name && !seenRoleNames.has(r.name)) {
          seenRoleNames.add(r.name);
          uniqueRoles.push(r);
        }
      }

      roleNames = uniqueRoles.map(r => r?.name).filter(Boolean);

      if (isPlatform) {
        roleName = 'Platform Super Admin';
        roleNames = Array.from(new Set([...roleNames, 'Platform Super Admin']));
        permissions = ['*'];
      } else if (targetRole) {
        if (!roleNames.includes(targetRole)) {
          throw new HttpError(400, `User does not have role '${targetRole}' in this organization.`);
        }
        roleName = targetRole;
        activeRoleObj = uniqueRoles.find(r => r?.name === roleName);
        if (activeRoleObj) {
          const permissionsList = await rolePermissionService.getPermissionsByRoleId(activeRoleObj._id, orgId);
          permissions = permissionsList.map((permission) => permission.name);
        }
      } else {
        roleName = roleNames.length > 0 ? roleNames[0] : null;
        if (roleName) {
          activeRoleObj = uniqueRoles.find(r => r?.name === roleName);
          if (activeRoleObj) {
            const permissionsList = await rolePermissionService.getPermissionsByRoleId(activeRoleObj._id, orgId);
            permissions = permissionsList.map((permission) => permission.name);
          }
        }
      }
    }

    // Consolidate active memberships by organization for availableWorkspaces
    const orgWorkspaceMap = new Map();
    for (const m of activeMemberships) {
      if (!m.orgId || !m.orgId._id) continue;
      const oId = m.orgId._id.toString();
      const mRoles = [];
      if (m.roleIds && m.roleIds.length > 0) {
        mRoles.push(...m.roleIds.filter(Boolean));
      } else if (m.roleId) {
        mRoles.push(m.roleId);
      }
      const validRoles = mRoles.filter(Boolean);
      if (user.isPlatform) {
        if (!validRoles.some(r => r.name === 'Platform Super Admin')) {
           validRoles.push({ name: 'Platform Super Admin' });
        }
      }
      const hasResidentInWs = validRoles.some(r => /resident|tenant|owner|family/i.test(r.name || ''));
      const firstUnit = m.units && m.units.length > 0 ? m.units[0] : null;
      const primaryVillaDoc = hasResidentInWs ? (m.villaId || firstUnit?.villaId || null) : null;
      const primaryVillaId = primaryVillaDoc
        ? (primaryVillaDoc._id ? primaryVillaDoc._id.toString() : primaryVillaDoc.toString())
        : null;
      const primaryVillaNumber = primaryVillaDoc?.unitNumber || null;
      const residentType = hasResidentInWs ? (m.residentType || firstUnit?.residentType || 'None') : 'None';

      if (!orgWorkspaceMap.has(oId)) {
        orgWorkspaceMap.set(oId, {
          orgId: oId,
          name: m.orgId.name,
          isPlatform: m.orgId.isPlatform || false,
          roleNames: validRoles.map(r => r.name),
          villaId: primaryVillaId,
          villaNumber: primaryVillaNumber,
          residentType,
        });
      } else {
        const existing = orgWorkspaceMap.get(oId);
        for (const r of validRoles) {
          if (!existing.roleNames.includes(r.name)) {
            existing.roleNames.push(r.name);
          }
        }
        if (hasResidentInWs && !existing.villaId && primaryVillaId) {
          existing.villaId = primaryVillaId;
          existing.villaNumber = primaryVillaNumber;
          existing.residentType = residentType;
        }
      }
    }

    const availableWorkspaces = Array.from(orgWorkspaceMap.values()).map((ws) => ({
      orgId: ws.orgId,
      name: ws.name,
      isPlatform: ws.isPlatform,
      roleName: ws.roleNames.join(', ') || null,
      roles: ws.roleNames,
      villaId: ws.villaId,
      villaNumber: ws.villaNumber,
      residentType: ws.residentType,
    }));

    // Role type flags
    const isResidentRole = /resident|tenant|owner|family/i.test(roleName || '');
    if (!isResidentRole) {
      targetVillaId = null;
    }

    // Discover accessible units for this user in the active organization ONLY if active role is a Resident role
    const accessibleUnits = [];
    if (selectedMembership && isResidentRole) {
      const selectedOrgIdStr = selectedMembership.orgId._id.toString();
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === selectedOrgIdStr);
      for (const m of sameOrgMemberships) {
        if (m.units && m.units.length > 0) {
          for (const unit of m.units) {
            if (unit.villaId) {
              const vId = unit.villaId._id ? unit.villaId._id.toString() : unit.villaId.toString();
              if (!accessibleUnits.some(u => u.villaId === vId)) {
                accessibleUnits.push({
                  villaId: vId,
                  villaNumber: unit.villaId.unitNumber || '',
                  block: unit.villaId.blockOrBuilding || '',
                  residentType: unit.residentType || m.residentType || 'None'
                });
              }
            }
          }
        }
        if (m.villaId) {
          const vId = m.villaId._id ? m.villaId._id.toString() : m.villaId.toString();
          if (!accessibleUnits.some(u => u.villaId === vId)) {
            accessibleUnits.push({
              villaId: vId,
              villaNumber: m.villaId.unitNumber || '',
              block: m.villaId.blockOrBuilding || '',
              residentType: m.residentType || 'None'
            });
          }
        }
      }

      // Also discover any units in this organization where the user is an assigned resident or owner in the Villa collection
      try {
        const Villa = (await import('../villa/villa.model.js')).default;
        const assignedVillas = await Villa.find({
          orgId: selectedMembership.orgId._id,
          $or: [
            { 'residents.userId': user._id },
            { primaryResidentId: user._id },
            { ownerId: user._id }
          ]
        }).lean();

        for (const v of assignedVillas) {
          const vId = v._id.toString();
          if (!accessibleUnits.some(u => u.villaId === vId)) {
            const residentEntry = v.residents?.find(r => r.userId?.toString() === user._id.toString());
            const resType = residentEntry?.residencyType || (v.ownerId?.toString() === user._id.toString() ? 'Resident Owner' : 'Resident');
            accessibleUnits.push({
              villaId: vId,
              villaNumber: v.unitNumber || '',
              block: v.blockOrBuilding || '',
              residentType: resType
            });
          }
        }
      } catch (villaErr) {
        // Non-blocking fallback
      }
    }

    // --- ASSIGNMENT & SCOPE RESOLUTION ---
    const allAssignmentsByRole = {};
    for (const rName of roleNames) {
      allAssignmentsByRole[rName] = [];
    }

    if (selectedMembership) {
      const selectedOrgIdStr = selectedMembership.orgId._id.toString();
      const sameOrgMemberships = activeMemberships.filter(m => m.orgId && m.orgId._id.toString() === selectedOrgIdStr);

      // 1. Explicit assignments configured directly in OrgMembership.assignments
      for (const m of sameOrgMemberships) {
        if (m.assignments && Array.isArray(m.assignments) && m.assignments.length > 0) {
          for (const asg of m.assignments) {
            const asgRole = asg.roleName || (asg.roleId?.name) || roleName;
            const item = {
              id: asg._id ? asg._id.toString() : (asg.entityId ? asg.entityId.toString() : asg.name),
              name: asg.name,
              type: asg.assignmentType || 'general',
              role: asgRole,
              metadata: asg.metadata || {}
            };
            if (!allAssignmentsByRole[asgRole]) {
              allAssignmentsByRole[asgRole] = [];
            }
            if (!allAssignmentsByRole[asgRole].some(x => x.name.toLowerCase() === item.name.toLowerCase())) {
              allAssignmentsByRole[asgRole].push(item);
            }
          }
        }
      }

      // 2. Resident / Unit Assignments (ONLY for resident roles)
      const residentRoles = roleNames.filter(r => /resident|tenant|owner|family/i.test(r));
      for (const rRole of residentRoles) {
        if (allAssignmentsByRole[rRole].length === 0) {
          for (const u of accessibleUnits) {
            const uName = u.villaNumber ? `Villa ${u.villaNumber}` : (u.block ? `${u.block} Unit` : 'Villa Unit');
            if (!allAssignmentsByRole[rRole].some(x => x.id === u.villaId)) {
              allAssignmentsByRole[rRole].push({
                id: u.villaId,
                name: uName,
                type: 'villa',
                role: rRole,
                metadata: {
                  villaId: u.villaId,
                  villaNumber: u.villaNumber,
                  block: u.block,
                  residentType: u.residentType
                }
              });
            }
          }
        }
      }
    }

    // Available assignments for the active role persona
    const availableAssignments = (roleName && allAssignmentsByRole[roleName]) ? allAssignmentsByRole[roleName] : [];

    // Resolve Active Assignment
    let activeAssignment = null;
    let targetAssignmentId = null;
    let targetAssignmentName = null;

    if (targetAssignment) {
      if (typeof targetAssignment === 'string') {
        targetAssignmentId = targetAssignment;
      } else if (typeof targetAssignment === 'object') {
        targetAssignmentId = targetAssignment.id || targetAssignment.targetAssignmentId || null;
        targetAssignmentName = targetAssignment.name || targetAssignment.targetAssignmentName || null;
      }
    }

    if (targetAssignmentId || targetAssignmentName) {
      // STRICT AUTHORIZATION: Validate target assignment belongs to this user, role, and organization
      const matched = availableAssignments.find(a => 
        (targetAssignmentId && a.id.toString() === targetAssignmentId.toString()) ||
        (targetAssignmentName && a.name.toLowerCase() === targetAssignmentName.toLowerCase())
      );
      if (!matched) {
        throw new HttpError(400, `Access denied: Invalid assignment for role '${roleName}' in this organisation.`);
      }
      activeAssignment = matched;
    } else if (targetVillaId) {
      const targetVillaIdStr = targetVillaId.toString();
      const matchedVilla = availableAssignments.find(a => a.id.toString() === targetVillaIdStr || a.metadata?.villaId?.toString() === targetVillaIdStr);
      if (matchedVilla) {
        activeAssignment = matchedVilla;
      }
    }

    if (!activeAssignment && availableAssignments.length > 0) {
      activeAssignment = availableAssignments[0];
    }

    // If active assignment is a villa, ensure targetVillaId matches it
    if (activeAssignment && activeAssignment.type === 'villa') {
      targetVillaId = activeAssignment.id;
    }

    // Resolve primary unit (validating permission if a specific targetVillaId is requested)
    let primaryUnit = null;
    if (selectedMembership && isResidentRole) {
      if (targetVillaId) {
        const targetVillaIdStr = targetVillaId.toString();
        const isTargetVillaAccessible = accessibleUnits.some(u => u.villaId === targetVillaIdStr);
        if (!isTargetVillaAccessible) {
          targetVillaId = null;
        }

        if (selectedMembership.units && selectedMembership.units.length > 0) {
          primaryUnit = selectedMembership.units.find(u => u.villaId && (u.villaId._id ? u.villaId._id.toString() === targetVillaIdStr : u.villaId.toString() === targetVillaIdStr));
        }
        if (!primaryUnit && selectedMembership.villaId) {
          const rootVId = selectedMembership.villaId._id ? selectedMembership.villaId._id.toString() : selectedMembership.villaId.toString();
          if (rootVId === targetVillaIdStr) {
            primaryUnit = {
              villaId: selectedMembership.villaId,
              residentType: selectedMembership.residentType || 'None'
            };
          }
        }
        if (!primaryUnit) {
          const matchedAccessible = accessibleUnits.find(u => u.villaId === targetVillaIdStr);
          if (matchedAccessible) {
            const Villa = (await import('../villa/villa.model.js')).default;
            const villaDoc = await Villa.findById(targetVillaIdStr).lean();
            if (villaDoc) {
              primaryUnit = {
                villaId: villaDoc,
                residentType: matchedAccessible.residentType || 'Resident'
              };
            }
          }
        }
      }

      if (!primaryUnit && selectedMembership.units && selectedMembership.units.length > 0) {
        primaryUnit = selectedMembership.units[0];
      }
      if (!primaryUnit && selectedMembership.villaId) {
        primaryUnit = {
          villaId: selectedMembership.villaId,
          residentType: selectedMembership.residentType || 'None'
        };
      }
      if (!primaryUnit && accessibleUnits.length > 0) {
        const firstAccessible = accessibleUnits[0];
        const Villa = (await import('../villa/villa.model.js')).default;
        const villaDoc = await Villa.findById(firstAccessible.villaId).lean();
        if (villaDoc) {
          primaryUnit = {
            villaId: villaDoc,
            residentType: firstAccessible.residentType || 'Resident'
          };
        }
      }
    }

    const villaInfo = (isResidentRole && primaryUnit?.villaId) ? {
      id: primaryUnit.villaId._id ? primaryUnit.villaId._id.toString() : primaryUnit.villaId.toString(),
      villaNumber: primaryUnit.villaId.unitNumber || '',
      block: primaryUnit.villaId.blockOrBuilding || '',
      intercom: primaryUnit.villaId.intercom || '',
      occupancyStatus: primaryUnit.villaId.status || '',
      residentType: primaryUnit.residentType || 'None',
    } : null;

    let visitorContext = 'None';
    if (permissions && permissions.length > 0) {
      if (
        permissions.includes('visitor:admin') ||
        permissions.includes('visitor:admin_console') ||
        permissions.includes('visitor:community_passes') ||
        permissions.includes('visitor:blocklist') ||
        permissions.includes('visitor:security_logs')
      ) {
        visitorContext = 'Admin';
      } else if (permissions.includes('visitor:guard') || permissions.includes('visitor:gate_console')) {
        visitorContext = 'Guard';
      } else if (permissions.includes('visitor:resident')) {
        visitorContext = 'Resident';
      }
    }

    const activeOrgName = selectedMembership?.orgId?.name || null;
    const activeOrgCountryCode = selectedMembership?.orgId?.countryCode || 'IN';

    // Fire-and-forget: Remember the newly resolved community as the user's last active organization
    if (orgId && (!user.lastActiveOrgId || user.lastActiveOrgId.toString() !== orgId)) {
      import('../user/user.model.js').then((m) => {
        m.default.updateOne({ _id: user._id }, { $set: { lastActiveOrgId: orgId } }).catch(() => {});
      });
    }

    return {
      tokenPayload: {
        id: user._id,
        email: user.email,
        username: user.username,
        role: roleName,
        roleId: activeRoleObj ? activeRoleObj._id.toString() : null,
        roles: roleNames || [],
        orgId,
        orgName: activeOrgName,
        organizationName: activeOrgName,
        activeOrganizationName: activeOrgName,
        orgCountryCode: activeOrgCountryCode,
        isPlatform,
        visitorContext,
        activeAssignment: activeAssignment ? {
          id: activeAssignment.id,
          name: activeAssignment.name,
          type: activeAssignment.type,
          role: activeAssignment.role,
          metadata: activeAssignment.metadata || {},
        } : null,
        availableAssignments,
        accessibleAssignments: allAssignmentsByRole,
        assignedGate: activeAssignment?.type === 'gate' ? activeAssignment.name : (user.gate || ''),
        assignedFacility: activeAssignment?.type === 'facility' ? activeAssignment.name : '',
        villaId: isResidentRole && villaInfo ? villaInfo.id : null,
        villaNumber: isResidentRole && villaInfo ? villaInfo.villaNumber : '',
        villaBlock: isResidentRole && villaInfo ? villaInfo.block : '',
        residentType: isResidentRole && villaInfo ? villaInfo.residentType : 'None',
        accessibleUnits: isResidentRole ? accessibleUnits : [],
      },
      permissions,
      availableWorkspaces,
    };
  }

  /**
   * Helper to format consistent auth user payload containing unit and organization context.
   */
  _formatAuthUser(user, tokenPayload, permissions = [], availableWorkspaces = []) {
    return {
      id: user._id,
      email: user.email,
      status: user.status,
      username: user.username,
      name: user.name || user.username || user.email,
      phone: user.phone || '',
      avatar: user.avatar || '',
      bio: user.bio || '',
      work: user.work || '',
      hometown: user.hometown || '',
      allowIntercomCalls: Boolean(user.allowIntercomCalls),
      showPhoneInDirectory: user.showPhoneInDirectory !== false,
      shareProfileInDirectory: user.shareProfileInDirectory === true,
      interests: Array.isArray(user.interests) ? user.interests : [],
      role: tokenPayload.role,
      roleId: tokenPayload.roleId,
      roleScope: tokenPayload.roleScope || 'GLOBAL',
      roles: tokenPayload.roles,
      permissions: Array.isArray(permissions) ? permissions : [],
      visitorConfig: tokenPayload.visitorConfig || null,
      orgId: tokenPayload.orgId,
      activeOrgId: tokenPayload.orgId,
      orgName: tokenPayload.orgName,
      organizationName: tokenPayload.organizationName,
      activeOrganizationName: tokenPayload.activeOrganizationName,
      orgCountryCode: tokenPayload.orgCountryCode || 'IN',
      isPlatform: tokenPayload.isPlatform,
      visitorContext: tokenPayload.visitorContext,
      activeAssignment: tokenPayload.activeAssignment || null,
      availableAssignments: tokenPayload.availableAssignments || [],
      accessibleAssignments: tokenPayload.accessibleAssignments || {},
      assignedGate: tokenPayload.assignedGate || '',
      assignedFacility: tokenPayload.assignedFacility || '',
      villaId: tokenPayload.villaId,
      villaNumber: tokenPayload.villaNumber,
      activeVillaNumber: tokenPayload.villaNumber,
      unitNumber: tokenPayload.villaNumber,
      villaBlock: tokenPayload.villaBlock,
      residentType: tokenPayload.residentType,
      accessibleUnits: tokenPayload.accessibleUnits || [],
      availableWorkspaces,
    };
  }

  /**
   * Authenticates user and generates a token with flattened permission scopes.
   * @param {object} loginData - Payload containing login (email/username) and password
   */
  async login(loginData) {
    const login = (loginData.login || loginData.email || loginData.username || '').trim();
    const { password, inviteToken } = loginData;

    // 1. Fetch user by email or username
    let user = await userService.getUserByEmailOrUsername(login);
    if (!user && (otpService.isReviewAccount(login) || otpService.isReviewAccount(normalizePhone(login)))) {
      user = (await userService.getUserByEmail('naveenpv5886@gmail.com')) || (await userService.getUserByEmail('naveen@atominosconsulting.com'));
    }
    if (!user) {
      throw new HttpError(404, 'Account not found.');
    }

    assertAccountEnabled(user);

    if ((user.status === 'Pending Verification' || !isUserContactVerified(user)) && !inviteToken) {
      throw new HttpError(403, 'Email verification required. Please verify your email before logging in.');
    }

    if (!user.password && !otpService.isReviewAccount(user.email) && !otpService.isReviewAccount(user.phone) && !otpService.isReviewAccount(login)) {
      throw new HttpError(401, 'Invalid credentials. Password is not set for this account.');
    }

    // 2. Verify password with bcrypt compare
    const isReview = otpService.isReviewAccount(user.email) || otpService.isReviewAccount(user.phone) || otpService.isReviewAccount(login);
    const isDummyPassword = isReview && (
      String(password).trim() === '1234' ||
      String(password).trim() === '123456' ||
      String(password).trim() === otpService.getReviewStaticOtp()
    );
    const isPasswordValid = isDummyPassword || (user.password ? await comparePassword(password, user.password) : false);
    if (!isPasswordValid) {
      throw new HttpError(401, 'Invalid credentials. Incorrect password.');
    }

    // 2b. Identity proven by password: accept the exact invitation if one was supplied
    let targetOrgIdFromInvite = null;
    if (inviteToken) {
      const { acceptInvitationForUser, emitInvitationAccepted } = await import('./invitationAcceptance.js');
      const mongoose = (await import('mongoose')).default;
      const session = await mongoose.startSession();
      session.startTransaction();
      try {
        const inviteDoc = await tokenService.getInvitationToken(inviteToken, 'INVITATION');
        if (!inviteDoc?.userId || inviteDoc.userId.toString() !== user._id.toString()) {
          throw new HttpError(403, 'The authenticated account does not match the invitation identity.');
        }
        try {
          const { orgId } = await tokenService.validateAndDeleteToken(inviteToken, 'INVITATION');
          targetOrgIdFromInvite = orgId;
        } catch (tokenErr) {
          // If token was already accepted or consumed on a previous/concurrent request,
          // recover orgId from the existing token document so the user can still sign in and access the workspace!
          const existingTokenDoc = await tokenService.getInvitationToken(inviteToken, 'INVITATION');
          if (existingTokenDoc && (existingTokenDoc.status === 'ACCEPTED' || existingTokenDoc.used === true)) {
            targetOrgIdFromInvite = existingTokenDoc.orgId;
          } else {
            throw tokenErr;
          }
        }

        if (targetOrgIdFromInvite) {
          if (user.status === 'Pending Verification') { await userService.updateUser(user._id, { status: 'Active' }, session); }
          const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
          await orgMembershipService.updateStatus(user._id, targetOrgIdFromInvite, 'Active');

          // If user was in Pending Verification or unverified, activate their global user profile
          if (user.status === 'Pending Verification' || user.status === 'Pending' || user.emailVerified === false) {
            const User = (await import('../user/user.model.js')).default;
            await User.updateOne(
              { _id: user._id },
              { $set: { status: 'Active', emailVerified: true } }
            );
            user.status = 'Active';
            user.emailVerified = true;
          }

          // Assign resident to villa upon accepting invitation during login
          const updatedMembership = await orgMembershipService.getMembershipWithVilla(user._id, targetOrgIdFromInvite);
          if (updatedMembership) {
            const villaService = (await import('../villa/villa.services.js')).default;
            if (updatedMembership.units && updatedMembership.units.length > 0) {
              for (const unit of updatedMembership.units) {
                if (unit.villaId) {
                  const vId = unit.villaId._id || unit.villaId;
                  await villaService.assignResidentToVilla(vId, user._id, unit.residentType || 'Resident', null, targetOrgIdFromInvite);
                }
              }
            } else if (updatedMembership.villaId) {
              const vId = updatedMembership.villaId._id || updatedMembership.villaId;
              await villaService.assignResidentToVilla(vId, user._id, updatedMembership.residentType || 'Resident', null, targetOrgIdFromInvite);
            }
          }

          const Technician = (await import('../technician/technician.model.js')).default;
          await Technician.findOneAndUpdate({ userId: user._id, orgId: targetOrgIdFromInvite }, { status: 'Active' }).catch(() => null);

          userEvents.emit('USER_ACTIVATED', { userId: user._id, orgId: targetOrgIdFromInvite });
          userEvents.emit('USER_UPDATED', { userId: user._id, orgId: targetOrgIdFromInvite, action: 'activated' });
        }
      } catch (tokenError) {
        throw tokenError;
      }
      emitInvitationAccepted(user._id, targetOrgIdFromInvite);
    }

    // 3. Scoped token, session and the shared login result
    return this._buildLoginResult(user, {
      targetOrgId: targetOrgIdFromInvite,
      deviceInfo: loginData.deviceInfo || {},
      method: 'credentials',
    });
  }

  /**
   * Switches the active workspace context for the user and returns a newly scoped token.
   * @param {string} userId - User ID
   * @param {string} targetOrgId - Target organization ID
   */
  async switchContext(userId, targetOrgId = null, targetVillaId = null, targetRole = null, targetAssignment = null) {
    let orgIdArg = targetOrgId;
    let villaIdArg = targetVillaId;
    let roleArg = targetRole;
    let asgArg = targetAssignment;

    if (typeof targetOrgId === 'object' && targetOrgId !== null && typeof targetOrgId.toString === 'function' && targetOrgId.toString() === '[object Object]') {
      orgIdArg = targetOrgId.targetOrgId || targetOrgId.orgId || null;
      villaIdArg = targetOrgId.targetVillaId || targetOrgId.villaId || targetVillaId;
      roleArg = targetOrgId.targetRole || targetOrgId.role || targetRole;
      asgArg = targetOrgId.targetAssignment || targetOrgId.assignment || {
        id: targetOrgId.targetAssignmentId,
        name: targetOrgId.targetAssignmentName,
        type: targetOrgId.targetAssignmentType,
      };
    }

    // Fetch user details for the token payload
    const user = await userService.getUserById(userId);

    // Resolve context for the target organization with active role and assignment scoping
    const { tokenPayload, permissions, availableWorkspaces } = await this.getScopedTokenPayload(user, orgIdArg, roleArg, villaIdArg, asgArg);

    // Generate fresh JWT token
    const token = signToken(tokenPayload);

    if (tokenPayload.roleId && !tokenPayload.visitorConfig) {
      const RoleModel = (await import('../role/role.model.js')).default;
      const roleDoc = await RoleModel.findById(tokenPayload.roleId).select('visitorConfig').lean().catch(() => null);
      tokenPayload.visitorConfig = roleDoc?.visitorConfig || null;
    }

    return {
      token,
      user: this._formatAuthUser(user, tokenPayload, permissions, availableWorkspaces),
      availableWorkspaces,
    };
  }

  /**
   * Retrieves the current user's authenticated context and assigned roles for a specific organization.
   * Strictly resolves roles actually assigned to the user within the selected organization.
   * @param {string} userId - Authenticated user ID
   * @param {string} [targetOrgId=null] - Optional target organization ID (defaults to active org)
   * @returns {Promise<object>}
   */
  async getCurrentContext(userId, targetOrgId = null) {
    const user = await userService.getUserById(userId);
    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
    const memberships = await orgMembershipService.getUserMemberships(user._id);

    const activeMemberships = memberships.filter((m) => 
      m.orgId && 
      (!m.orgId.status || m.orgId.status.toLowerCase() === 'active') && 
      (!m.status || ['active', 'pending'].includes(m.status.toLowerCase()))
    );

    let selectedMembership = null;
    if (targetOrgId) {
      selectedMembership = activeMemberships.find(
        (m) => m.orgId._id.toString() === targetOrgId.toString()
      );
    } else {
      selectedMembership = activeMemberships[0] || null;
    }

    if (!selectedMembership) {
      return {
        organisationId: targetOrgId || null,
        organisationName: '',
        activeRole: null,
        roles: [],
        accessibleUnits: [],
      };
    }

    const orgId = selectedMembership.orgId._id.toString();
    const orgName = selectedMembership.orgId.name;

    // Consolidate ONLY roles assigned to this user in this organization
    const sameOrgMemberships = activeMemberships.filter(
      (m) => m.orgId && m.orgId._id.toString() === orgId
    );

    const rolesList = [];
    for (const m of sameOrgMemberships) {
      if (m.roleIds && m.roleIds.length > 0) {
        rolesList.push(...m.roleIds.filter(Boolean));
      } else if (m.roleId) {
        rolesList.push(m.roleId);
      }
    }

    // Deduplicate roles by ID or name
    const uniqueRoles = [];
    const seenRoleNames = new Set();
    for (const r of rolesList) {
      const rName = r?.name || (typeof r === 'string' ? r : null);
      if (rName && !seenRoleNames.has(rName)) {
        seenRoleNames.add(rName);
        uniqueRoles.push(r);
      }
    }

    // Extract accessible units for resident roles
    const accessibleUnits = [];
    for (const m of sameOrgMemberships) {
      if (m.units && m.units.length > 0) {
        for (const unit of m.units) {
          if (unit.villaId) {
            const vId = unit.villaId._id ? unit.villaId._id.toString() : unit.villaId.toString();
            if (!accessibleUnits.some((u) => u.villaId === vId)) {
              accessibleUnits.push({
                villaId: vId,
                villaNumber: unit.villaId.unitNumber || '',
                block: unit.villaId.blockOrBuilding || '',
                residentType: unit.residentType || m.residentType || 'Resident',
              });
            }
          }
        }
      }
      if (m.villaId) {
        const vId = m.villaId._id ? m.villaId._id.toString() : m.villaId.toString();
        if (!accessibleUnits.some((u) => u.villaId === vId)) {
          accessibleUnits.push({
            villaId: vId,
            villaNumber: m.villaId.unitNumber || '',
            block: m.villaId.blockOrBuilding || '',
            residentType: m.residentType || 'Resident',
          });
        }
      }
    }

    const assignedRoles = uniqueRoles.map((r) => {
      const roleName = r.name || r;
      const isResident = /resident|tenant|owner|family/i.test(roleName);
      const isSecurity = /guard|security/i.test(roleName);
      const isFacility = /facility|amenity|staff|maintenance/i.test(roleName);

      let scopeType = 'ORGANISATION';
      if (isResident) scopeType = 'VILLA';
      else if (isSecurity) scopeType = 'GATE';
      else if (isFacility) scopeType = 'FACILITY';

      return {
        roleId: r._id ? r._id.toString() : null,
        roleName,
        scopeType,
        isAssigned: true,
        units: isResident ? accessibleUnits : [],
      };
    });

    return {
      organisationId: orgId,
      organisationName: orgName,
      activeRole: assignedRoles.length > 0 ? assignedRoles[0].roleName : null,
      roles: assignedRoles,
      accessibleUnits,
    };
  }

  /**
   * Retrieves all roles for registration purposes.
   */
  async getRolesForRegistration() {
    return await roleService.getAllRoles();
  }

  /**
   * Finds the invitation token, updates the user password/status, and cleans up the token.
   * @param {string} rawToken - Unhashed token from client
   * @param {string} password - New password set by user
   */
  async acceptInvitation(rawToken, password, email = null, authenticatedUserId = null, profileData = {}, skipPasswordCheck = false) {
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Encapsulate invitation validation, deletion, and activation in a single database transaction.
    session.startTransaction();
    try {
      // The invitation token is the only thing that identifies which invitation
      // (and therefore which membership) is being accepted. Email alone never is.
      if (!rawToken) {
        throw new HttpError(400, 'Invitation token is required.');
      }

      const tokenRes = await tokenService.validateInvitationToken(rawToken, session);
      const userId = tokenRes.userId;
      const orgId = tokenRes.orgId;
      if (!orgId) {
        throw new HttpError(400, 'This invitation is not linked to a community. Please ask for a new invitation.');
      }

      let user = null;
      if (userId) {
        user = await userService.getUserById(userId, session).catch(() => null);
      }

      if (!user && email) {
        user = await userService.getUserByEmail(email.trim().toLowerCase(), session).catch(() => null);
      }

      if (!user) {
        throw new HttpError(404, 'No pending user account found to activate.');
      }

      if (authenticatedUserId && user._id.toString() !== authenticatedUserId.toString()) {
        const authUser = await userService.getUserById(authenticatedUserId).catch(() => null);
        if (authUser && authUser.email && user.email && authUser.email.trim().toLowerCase() === user.email.trim().toLowerCase()) {
          const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
          await OrgMembership.updateMany({ userId: user._id }, { $set: { userId: authUser._id } }).session(session).catch(() => null);
          user = authUser;
        } else {
          throw new HttpError(403, 'The authenticated account does not match the invitation identity.');
        }
      }

      if (email && user.email && user.email.toLowerCase() !== email.trim().toLowerCase()) {
        throw new HttpError(403, 'The provided email does not match the invitation identity.');
      }
      assertAccountEnabled(user);

      // An account that is already set up can only accept while signed in as itself,
      // and accepting never changes its credentials. Otherwise anyone holding the
      // invite link could reset an existing user's password.
      const isEstablishedAccount = user.status === 'Active' && !!user.password;
      if (isEstablishedAccount && !authenticatedUserId) {
        throw new HttpError(401, 'You already have an account. Please sign in to accept this invitation.');
      }

      if (!isEstablishedAccount && !password && !(user.password && authenticatedUserId)) {
        throw new HttpError(400, 'Password is required to activate a new account.');
      }

      // Accept exactly this invitation (the emailed link proves the email address)
      const { acceptInvitationForUser, emitInvitationAccepted } = await import('./invitationAcceptance.js');
      await acceptInvitationForUser(user, { rawToken }, 'email', session);

      if (isEstablishedAccount) {
        if (profileData.name || profileData.phone) {
          await userService.activateUser(user._id, user.password, session, profileData);
        }
      }

      if (password) {
        if (user.status === 'Active' && user.password) {
          throw new HttpError(400, "Account is already active. Please click 'Back to Login' to accept this invitation using your existing credentials.");
        }
        const { hashPassword } = await import('../../utils/crypto.utils.js');
        const hashedPassword = await hashPassword(password);
        await userService.activateUser(user._id, hashedPassword, session, profileData);
      } else {
        if (!user.password && !skipPasswordCheck) {
          throw new HttpError(400, 'Password is required to activate a new account.');
        }
        if (user.status !== 'Active' || profileData.name || profileData.phone) {
          await userService.activateUser(user._id, user.password, session, profileData);
        }
      }

      // Update OrgMembership status to Active for this organization or user
      if (user.status === 'Pending Verification') { await userService.updateUser(user._id, { status: 'Active' }, session); }
      const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
      await orgMembershipService.updateStatus(user._id, orgId || null, 'Active', session);

      // Assign resident to villa upon accepting invitation
      if (orgId) {
        const membership = await orgMembershipService.getMembershipWithVilla(user._id, orgId, session);
        if (membership) {
          const villaService = (await import('../villa/villa.services.js')).default;
          if (membership.units && membership.units.length > 0) {
            for (const unit of membership.units) {
              if (unit.villaId) {
                const vId = unit.villaId._id || unit.villaId;
                await villaService.assignResidentToVilla(vId, user._id, unit.residentType || 'Resident', session, orgId);
              }
            }
          } else if (membership.villaId) {
            const vId = membership.villaId._id || membership.villaId;
            await villaService.assignResidentToVilla(vId, user._id, membership.residentType || 'Resident', session, orgId);
          }
        }
      }

      if (orgId) {
        const Technician = (await import('../technician/technician.model.js')).default;
        await Technician.findOneAndUpdate({ userId: user._id, orgId }, { status: 'Active' }).session(session).catch(() => null);
      }

      // Auto-login session creation (inside transaction for atomic flow validation)
      const refreshToken = await sessionService.createSession(user._id, {}, session);

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      authEvents.emit('USER_ACTIVATED', { userId: user._id });
      emitInvitationAccepted(user._id, orgId);
      return await this._buildLoginResult(user, { targetOrgId: orgId, method: 'invitation' });
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  async getUserById(id, session) {
    return await userService.getUserById(id, session);
  }

  /**
   * Generates a token for a user, dynamically selecting the primary context.
   * @param {object} user - User document
   * @param {string} [targetOrgId=null] - Optional target organization ID to scope the token to
   */
  async generateToken(user, targetOrgId = null) {
    const { tokenPayload } = await this.getScopedTokenPayload(user, targetOrgId);
    return signToken(tokenPayload);
  }

  /**
   * Exchanges a Google authorization code for an ID token using Google's OAuth2 token endpoint.
   * Supports PKCE (code_verifier) and custom redirect URIs for mobile clients.
   * @param {object} options
   * @param {string} options.code - Google authorization code
   * @param {string} [options.codeVerifier] - PKCE code verifier
   * @param {string} [options.redirectUri] - Redirect URI matching the authorization request
   * @param {string} [options.clientId] - Client ID used in the request
   * @returns {Promise<string>} - The resolved Google ID token
   */
  async exchangeGoogleAuthCode({ code, codeVerifier, redirectUri, clientId }) {
    const defaultAndroidClientId = '610778456829-6g1bvqtplfrgva93sbdsvgbuqmkpr203.apps.googleusercontent.com';
    const targetClientId =
      clientId ||
      config.sso?.googleAndroidClientId ||
      process.env.GOOGLE_ANDROID_CLIENT_ID ||
      config.sso?.googleClientId ||
      defaultAndroidClientId;

    const defaultRedirectUri = `${config.mobile?.androidPackageName || 'com.atominosconsulting.nahom'}:/oauthredirect`;
    const targetRedirectUri = redirectUri || defaultRedirectUri;

    const bodyParams = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: targetClientId,
      code,
      redirect_uri: targetRedirectUri,
    });

    if (codeVerifier) {
      bodyParams.append('code_verifier', codeVerifier);
    }

    if (config.sso?.googleClientSecret && targetClientId === config.sso?.googleClientId) {
      bodyParams.append('client_secret', config.sso.googleClientSecret);
    }

    logger.info(`[AuthService.exchangeGoogleAuthCode] Exchanging Google auth code for clientId=${targetClientId}, redirectUri=${targetRedirectUri}`);

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: bodyParams.toString(),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.id_token) {
      logger.error('[AuthService.exchangeGoogleAuthCode] Token exchange failed:', tokenData);
      throw new HttpError(
        401,
        `Google code exchange failed: ${tokenData.error_description || tokenData.error || 'Unable to exchange authorization code'}`
      );
    }

    return tokenData.id_token;
  }

  /**
   * Verifies Google token or code, finds the user, and returns conditional response.
   * @param {string|object} googleTokenOrPayload - The Google ID token or code payload object
   * @param {string} [inviteToken=null] - Optional invitation token
   * @param {boolean} [isRegister=false] - Whether this is a register flow
   */
  async loginWithGoogle(googleTokenOrPayload, inviteToken = null, isRegister = false) {
    let googleToken = typeof googleTokenOrPayload === 'string' ? googleTokenOrPayload : googleTokenOrPayload?.token;

    if (!googleToken && googleTokenOrPayload?.code) {
      googleToken = await this.exchangeGoogleAuthCode({
        code: googleTokenOrPayload.code,
        codeVerifier: googleTokenOrPayload.codeVerifier,
        redirectUri: googleTokenOrPayload.redirectUri,
        clientId: googleTokenOrPayload.clientId,
      });
    }

    if (!googleToken) {
      throw new HttpError(400, 'Google ID token or authorization code is required.');
    }

    const identityData = await userIdentityService.verifyAndNormalizeProviderToken('google', googleToken);
    if (inviteToken) {
      identityData.inviteToken = inviteToken;
    }
    
    if (isRegister) {
      return await this._handleSsoAuthentication(identityData);
    }
    
    const { providerEmail: email, profileData, provider, providerId } = identityData;
    const name = profileData?.name || '';
    
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      let existingIdentity = await userIdentityService.getIdentityByProviderId(provider, providerId, session);
      let user = null;

      if (existingIdentity) {
        try {
          user = await userService.getUserById(existingIdentity.userId, session);
        } catch (err) {
          if (err.statusCode === 404) {
            user = null;
          } else {
            throw err;
          }
        }
        
        if (user && user.status !== 'Active' && user.status !== 'Pending Verification' && user.status !== 'Pending') {
          throw new HttpError(403, 'Account is inactive or suspended.');
        }
      } 
      
      if (!user && identityData.emailVerified === true) {
        // Link by email only when Google has verified it
        user = await userService.getUserByEmail(email, session);
      }

      if (!user) {
        // New User Flow
        await session.commitTransaction();
        return {
          isNewUser: true,
          googleData: { email, name }
        };
      }

      // Existing User Flow
      await this._assertSsoAccountAndInvite(user, inviteToken, session);
      user = await this._updateExistingSsoUser(user, identityData, session);

      const { acceptInvitationForUser, emitInvitationAccepted } = await import('./invitationAcceptance.js');
      let targetOrgIdFromInvite = null;
      if (inviteToken) {
        try {
          const res = await acceptInvitationForUser(user, { rawToken: inviteToken }, 'google', session);
          targetOrgIdFromInvite = res.orgId;
        } catch (tokenError) {
          if (user.status === 'Pending Verification' || user.status === 'Pending') {
            throw tokenError;
          }
          console.warn('SSO login processed with invalid or expired invite token for active user:', tokenError.message);
        }
      }
      await session.commitTransaction();

      if (targetOrgIdFromInvite) emitInvitationAccepted(user._id, targetOrgIdFromInvite);
      authEvents.emit('PROVIDER_LOGIN', { userId: user._id, provider });
      const result = await this._buildLoginResult(user, { targetOrgId: targetOrgIdFromInvite, method: provider });
      return { isNewUser: false, ...result };
    } catch (error) {
      authEvents.emit('LOGIN_FAILED', { email: email, reason: error.message, method: provider });
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Verifies Microsoft token, finds or registers the user, and logs them in.
   * @param {string} microsoftToken - The Microsoft ID token (JWT)
   * @param {string} [inviteToken=null] - Optional invitation token
   */
  async loginWithMicrosoft(microsoftToken, inviteToken = null) {
    const identityData = await userIdentityService.verifyAndNormalizeProviderToken('microsoft', microsoftToken);
    if (inviteToken) {
      identityData.inviteToken = inviteToken;
    }
    return await this._handleSsoAuthentication(identityData);
  }

  /**
   * Verifies an Apple identity token and signs the account in. The first
   * verified authorization creates and links the local account atomically:
   * Apple only exposes email on that first authorization, so deferring the
   * link would make a returning private-relay user impossible to identify.
   */
  async loginWithApple(appleTokenOrPayload, inviteToken = null) {
    const appleToken =
      typeof appleTokenOrPayload === 'string' ? appleTokenOrPayload : appleTokenOrPayload?.token;
    if (!appleToken) {
      throw new HttpError(400, 'Apple identity token is required.');
    }

    const identityData = await userIdentityService.verifyAndNormalizeProviderToken('apple', appleToken, {
      nonce: typeof appleTokenOrPayload === 'object' ? appleTokenOrPayload?.nonce : undefined,
      fullName: typeof appleTokenOrPayload === 'object' ? appleTokenOrPayload?.fullName : undefined,
    });
    if (inviteToken) {
      identityData.inviteToken = inviteToken;
    }

    const result = await this._handleSsoAuthentication(identityData);

    // Keep an Apple refresh token so it can be revoked if the account is deleted (Guideline 5.1.1(v)).
    const authorizationCode =
      typeof appleTokenOrPayload === 'object' ? appleTokenOrPayload?.authorizationCode : undefined;
    if (authorizationCode && identityData?.providerId) {
      try {
        const refreshToken = await exchangeAuthorizationCode(authorizationCode);
        if (refreshToken) {
          await UserIdentity.updateOne(
            { provider: 'apple', providerId: identityData.providerId },
            { $set: { 'profileData.appleRefreshToken': refreshToken } }
          );
        }
      } catch (error) {
        logger.warn(`Could not store Apple refresh token: ${error.message}`);
      }
    }

    return result;
  }



  /**
   * Updates an existing user's details upon successful SSO login.
   * Handles activating pending invitation users and linking SSO provider.
   * @private
   */
  async _assertSsoAccountAndInvite(user, inviteToken, session) {
    if (['Suspended', 'Blocked', 'Deleted'].includes(user.status)) {
      throw new HttpError(403, 'Account is inactive or suspended.');
    }
    // An invited-but-unaccepted placeholder only becomes usable by accepting its own invitation
    const isPlaceholder = user.status === 'Pending Verification' || user.status === 'Pending';
    if (!inviteToken) { return; }
    // Never consume (and so burn) an invitation that belongs to someone else
    const tokenDoc = await tokenService.getInvitationToken(inviteToken, 'INVITATION', session);
    if (!tokenDoc || !tokenDoc.userId || String(tokenDoc.userId) !== String(user._id)) {
      throw new HttpError(403, 'This invitation was sent to a different account.', { code: 'INVITATION_MISMATCH' });
    }
  }

  async _updateExistingSsoUser(user, identityData, session) {
    const { provider, providerId, providerEmail } = identityData;
    const updateData = {};
    const { v4: uuidv4 } = await import('uuid');

    if (user.status === 'Pending' || user.status === 'Pending Verification') {
      updateData.status = 'Active';
      if (!user.password) {
        const randomPassword = uuidv4();
        const { hashPassword } = await import('../../utils/crypto.utils.js');
        updateData.password = await hashPassword(randomPassword);
      }
    }

    if (providerEmail && !user.emailVerified && user.email === providerEmail) {
      updateData.emailVerified = true;
    }

    const existingIdentity = await userIdentityService.getIdentityByProviderId(provider, providerId, session);
    if (existingIdentity && existingIdentity.userId?.toString() !== user._id?.toString()) {
      const User = (await import('../user/user.model.js')).default;
      const oldUser = await User.findById(existingIdentity.userId).session(session);
      if (!oldUser) {
        await userIdentityService.unlinkIdentity(existingIdentity.userId, provider, session);
        await userIdentityService.linkIdentity(user._id, identityData, session);
        authEvents.emit('USER_LINKED_PROVIDER', { userId: user._id, provider });
      } else {
        throw new HttpError(409, `This ${provider} account is already linked to another user.`);
      }
    }
    if (!existingIdentity) {
      await userIdentityService.linkIdentity(user._id, identityData, session);
      authEvents.emit('USER_LINKED_PROVIDER', { userId: user._id, provider });
    }

    if (Object.keys(updateData).length > 0) {
      return await userService.updateUser(user._id, updateData, session);
    }

    return user;
  }

  /** Creates an active, community-less account for a first-time Apple sign-in. @private */
  async _provisionAppleUser(identityData, session) {
    const { providerEmail: email, profileData } = identityData;
    const name = (profileData?.name || '').trim();
    const base = (name || email.split('@')[0]).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
    let username = base.length >= 3 ? base : 'user';
    while (await userService.getUserByEmailOrUsername(username, session).catch(() => null)) {
      username = `${base.length >= 3 ? base : 'user'}${Math.floor(1000 + Math.random() * 9000)}`;
    }
    return await userService.createUser(
      {
        email,
        username,
        name: name || undefined,
        status: 'Active',
        emailVerified: identityData.emailVerified === true,
        privacyPolicyAcceptedAt: new Date(),
      },
      session
    );
  }

  /**
   * Internal helper to find/register SSO users, activate pending invitations, and scope sessions.
   * @private
   */
  async _handleSsoAuthentication(identityData) {
    const { providerEmail: email, provider, providerId, inviteToken } = identityData;
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // 1. Check if identity exists
      let existingIdentity = await userIdentityService.getIdentityByProviderId(provider, providerId, session);
      let user = null;
      let wasPlaceholder = false;

      if (existingIdentity) {
        // Find existing user linked to identity
        try {
          user = await userService.getUserById(existingIdentity.userId, session);
        } catch (err) {
          if (err.statusCode === 404) {
            user = null; // Dangling identity
          } else {
            throw err;
          }
        }
        
        if (user && user.status !== 'Active' && user.status !== 'Pending Verification' && user.status !== 'Pending') {
          throw new HttpError(403, 'Account is inactive or suspended.');
        }
      } 
      
      if (!user && email && identityData.emailVerified === true) {
        // Fallback: link by email, but only when the provider has verified it
        user = await userService.getUserByEmail(email, session);
      }

      if (!user && provider === 'apple' && email) {
        // App Store review requires Sign in with Apple to work for a brand-new Apple ID.
        // The account has no community membership, so it gets no access until invited;
        // the app lands it on the "not part of a community yet" screen.
        user = await this._provisionAppleUser(identityData, session);
        authEvents.emit('USER_CREATED', { userId: user._id, provider });
      }

      if (!user) {
        throw new HttpError(401, 'User account not found. You must be invited to a community to log in.');
      } else {
        await this._assertSsoAccountAndInvite(user, inviteToken, session);
        wasPlaceholder = user.status === 'Pending' || user.status === 'Pending Verification';
        user = await this._updateExistingSsoUser(user, identityData, session);
      }

      // Same rules as OTP login: accept the supplied invitation, otherwise the user's pending invitation or
      // membership, so an invited user who skipped the email still lands inside the community.
      let finish;
      try {
        finish = await this._completeVerifiedLogin(user, {
          inviteToken, verifiedVia: 'sso', session, treatAsPlaceholder: wasPlaceholder,
        });
      } catch (tokenError) {
        if (!inviteToken || wasPlaceholder) throw tokenError;
        console.warn('SSO login processed with invalid or expired invite token for active user:', tokenError.message);
        finish = await this._completeVerifiedLogin(user, { verifiedVia: 'sso', session });
      }
      await session.commitTransaction();

      authEvents.emit('PROVIDER_LOGIN', { userId: user._id, provider });
      // A user with no community gets landing 'no_community' / 'pending_invitations'
      // instead of an error after a session was already created
      return await finish({}, provider);
    } catch (error) {
      authEvents.emit('LOGIN_FAILED', { email: email, reason: error.message, method: provider });
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Initiates the phone login process by verifying user existence and sending local/Firebase OTP.
   * @param {string} phone - User phone number
   */
  async initiatePhoneLogin(phone) {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) throw new HttpError(400, 'Invalid phone number format.');
    let user = await userService.getUserByPhone(normalizedPhone);
    if (!user && otpService.isReviewAccount(normalizedPhone)) {
      user =
        (await userService.getUserByEmail('naveenpv5886@gmail.com')) ||
        (await userService.getUserByEmail('naveen@atominosconsulting.com')) ||
        (await userService.getUserByEmail('admin@enterprise.com'));
    }
    if (!user) {
      throw new HttpError(404, 'Account not found.');
    }

    if (!['Active', 'Pending', 'Pending Verification'].includes(user.status)) {
      throw new HttpError(403, `This account is ${String(user.status || 'inactive').toLowerCase()} and cannot sign in.`);
    }

    await otpService.assertCanSend(normalizedPhone);
    if (otpService.isReviewAccount(normalizedPhone)) {
      const reviewOtpLength = (otpService.getReviewStaticOtp() || '123456').length;
      const plainCode = await otpService.createOTP(normalizedPhone, 'LOGIN', 5, null, null, reviewOtpLength);
      return { message: 'OTP sent successfully', ...devCodeField(normalizedPhone, plainCode) };
    }

    // Check for Firebase Integration globally
    const firebaseIntegration = await integrationHubService.getGlobalConnectionByProvider('firebase');

    if (firebaseIntegration) {
      // Proxy request to Google Identity Toolkit
      const { decryptCredential } = await import('../integrationHub/utils/crypto.util.js');
      const apiKeyCred = firebaseIntegration.credentials.find(c => c.key === 'apiKey');
      if (apiKeyCred) {
        const apiKey = decryptCredential(apiKeyCred);
        
        const url = `https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: normalizedPhone }),
        });

        const responseData = await response.json();

        if (!response.ok) {
          throw new HttpError(400, `Firebase SMS Failed: ${responseData.error?.message || response.statusText}`);
        }

        const sessionInfo = responseData.sessionInfo;
        
        // Save the sessionInfo in OTP service to verify later
        await otpService.createOTP(normalizedPhone, 'LOGIN', 5, null, sessionInfo);

        return { message: OTP_SENT_PHONE_MESSAGE };
      }
    }

    // MSG91 is a global provider-managed OTP path. Firebase remains preferred
    // when configured; MSG91 is used before the legacy SMS fallback.
    const msg91Integration = await integrationHubService.getGlobalConnectionByProvider('msg91');
    const msg91EnvConfigured = Boolean(process.env.MSG91_AUTH_KEY && (process.env.MSG91_TEMPLATE_ID || process.env.MSG91_OTP_TEMPLATE_ID));
    if (msg91Integration || msg91EnvConfigured) {
      const { decryptCredential } = await import('../integrationHub/utils/crypto.util.js');
      const authKeyCred = msg91Integration?.credentials.find(c => c.key === 'authKey');
      const templateIdCred = msg91Integration?.credentials.find(c => c.key === 'templateId');
      const authKey = process.env.MSG91_AUTH_KEY || (authKeyCred && decryptCredential(authKeyCred));
      const templateId = process.env.MSG91_TEMPLATE_ID || process.env.MSG91_OTP_TEMPLATE_ID || (templateIdCred && decryptCredential(templateIdCred));
      const senderIdCred = msg91Integration?.credentials.find(c => c.key === 'senderId');
      const senderId = process.env.MSG91_SENDER_ID || (senderIdCred && decryptCredential(senderIdCred));
      if (!authKey || !templateId) throw new HttpError(503, 'MSG91 OTP is not configured correctly.');
      const sendUrl = new URL('https://control.msg91.com/api/v5/otp');
      sendUrl.searchParams.set('template_id', templateId);
      sendUrl.searchParams.set('mobile', normalizedPhone.replace(/^\+/, ''));
      sendUrl.searchParams.set('otp_length', '4');
      if (senderId) {
        sendUrl.searchParams.set('sender', senderId);
      }
      logger.info('MSG91 OTP send request', { mobile: normalizedPhone.replace(/^\+/, ''), templateId, senderId });
      const response = await fetch(sendUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', accept: 'application/json', authkey: authKey } });
      let responseData = null;
      try { responseData = await response.json(); } catch (_) { /* provider may return an empty body */ }
      logger.info('MSG91 OTP send response', { status: response.status, type: responseData?.type, message: responseData?.message, request_id: responseData?.request_id });
      if (!response.ok || String(responseData?.type || '').toLowerCase() !== 'success') {
        logger.error('MSG91 OTP send FAILED', { status: response.status, responseData, mobile: normalizedPhone.replace(/^\+/, ''), templateId });
        throw new HttpError(502, `MSG91 could not send the OTP: ${responseData?.message || 'Unknown error'}. Verify the MSG91 OTP template and account configuration.`);
      }
      await otpService.createOTP(normalizedPhone, 'LOGIN', 5, null, 'MSG91');
      return { message: 'OTP sent via MSG91 successfully' };
    }
    if (process.env.NODE_ENV === 'production' && process.env.STRICT_SMS_PROVIDER === 'true') {
      const [twilio, messageCentral, msg91] = await Promise.all([
        integrationHubService.getGlobalConnectionByProvider('twilio'),
        integrationHubService.getGlobalConnectionByProvider('messagecentral'),
        integrationHubService.getGlobalConnectionByProvider('msg91')
      ]);
      const msg91Env = Boolean(process.env.MSG91_AUTH_KEY && (process.env.MSG91_TEMPLATE_ID || process.env.MSG91_OTP_TEMPLATE_ID));
      if (!twilio && !messageCentral && !msg91 && !msg91Env) {
        throw new HttpError(503, 'SMS login is temporarily unavailable. Please use email login or contact support.');
      }
    }

    // Fallback: Generate local OTP
    const plainCode = await otpService.createOTP(normalizedPhone, 'LOGIN', 5, null, null, 6);

    // Emit event for SMS delivery
    sendOtpNotification({ identifier: normalizedPhone, code: plainCode, type: 'SMS' }).catch(err => logger.error('Failed to send OTP:' + err.message));

    return { message: 'OTP sent successfully', ...devCodeField(normalizedPhone, plainCode) };
  }

  /**
   * Verifies the phone login OTP and generates JWT tokens.
   * @param {string} phone - User phone number
   * @param {string} code - OTP verification code
   * @param {object} deviceInfo - Client device meta
   */
  async verifyPhoneLogin(phone, code, deviceInfo, inviteToken) {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) throw new HttpError(400, 'Invalid phone number format.');
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Encapsulate OTP validation (via external Firebase if needed) and session registration.
    session.startTransaction();

    try {
      // 1. Verify OTP
      const otpResult = await otpService.verifyOTP(normalizedPhone, code, 'LOGIN', session, false);

      if (otpResult && otpResult.sessionInfo === 'MSG91') {
        const msg91Integration = await integrationHubService.getGlobalConnectionByProvider('msg91', session);
        const { decryptCredential } = await import('../integrationHub/utils/crypto.util.js');
        const authKeyCred = msg91Integration?.credentials.find(c => c.key === 'authKey');
        const authKey = process.env.MSG91_AUTH_KEY || (authKeyCred && decryptCredential(authKeyCred));
        if (!authKey) throw new HttpError(400, 'MSG91 configuration missing.');
        const verifyUrl = new URL('https://control.msg91.com/api/v5/otp/verify');
        verifyUrl.searchParams.set('otp', String(code).trim());
        verifyUrl.searchParams.set('mobile', normalizedPhone.replace(/^\+/, ''));
        const response = await fetch(verifyUrl, { method: 'GET', headers: { authkey: authKey, accept: 'application/json' } });
        let responseData = null;
        try { responseData = await response.json(); } catch (_) { /* provider may return an empty body */ }
        const providerMessage = String(responseData?.message || '').toLowerCase();
        if (responseData?.code === '418' || providerMessage.includes('ip is not whitelisted')) {
          logger.error('[CRITICAL MSG91] Request rejected by MSG91: IP is not whitelisted in MSG91 dashboard. Whitelist the server public IP or disable IP restrictions on the AuthKey.', { responseData });
          throw new HttpError(502, 'MSG91 service error: Server IP is not whitelisted in your MSG91 dashboard.');
        }
        const verified = response.ok && (String(responseData?.type || '').toLowerCase() === 'success' || providerMessage.includes('otp verified') || providerMessage.includes('number_verified'));
        if (!verified) throw new HttpError(400, 'Invalid or expired OTP.');
      } else if (otpResult && otpResult.sessionInfo) {
        // This was a Firebase managed OTP
        const firebaseIntegration = await integrationHubService.getGlobalConnectionByProvider('firebase', session);
        if (!firebaseIntegration) throw new HttpError(400, 'Firebase configuration missing.');
        
        const { decryptCredential } = await import('../integrationHub/utils/crypto.util.js');
        const apiKeyCred = firebaseIntegration.credentials.find(c => c.key === 'apiKey');
        const apiKey = decryptCredential(apiKeyCred);

        const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPhoneNumber?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionInfo: otpResult.sessionInfo, code }),
        });

        if (!response.ok) {
          // Count the failure against the code (throws OTP_INVALID / OTP_EXHAUSTED)
          await otpService.recordFailedAttempt(normalizedPhone, 'LOGIN');
        }
      }

      let user = await userService.getUserByPhone(normalizedPhone, session);
      if (!user && otpService.isReviewAccount(normalizedPhone)) {
        user =
          (await userService.getUserByEmail('naveenpv5886@gmail.com', session)) ||
          (await userService.getUserByEmail('naveen@atominosconsulting.com', session)) ||
          (await userService.getUserByEmail('admin@enterprise.com', session));
      }
      if (!user) {
        throw new HttpError(400, 'This code has expired or is no longer valid. Please request a new OTP.', { code: 'OTP_EXPIRED' });
      }

      if (otpService.isReviewAccount(normalizedPhone) && ['Pending Verification', 'Pending'].includes(user.status)) {
        user.status = 'Active';
        await userService.updateUser(user._id, { status: 'Active', phoneVerified: true }, session);
      }

      assertAccountEnabled(user);

      // Mark phone as verified if not already
      if (!user.phoneVerified) {
        await userService.updateUser(user._id, { phoneVerified: true }, session);
      }

      await otpService.clearOTP(normalizedPhone, 'LOGIN', session);

      // 3. Generate session refresh token
      const finish = await this._completeVerifiedLogin(user, { inviteToken, verifiedVia: 'phone', session });

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      return await finish(deviceInfo, 'phone');
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Initiates the email login process by checking user existence and sending OTP.
   * @param {string} email - User email address
   */
  async initiateEmailOtpLogin(email) {
    await otpService.assertCanSend(email);
    const user = await userService.getUserByEmail(email);

    if (!user) {
      throw new HttpError(404, 'Account not found.');
    }

    assertAccountEnabled(user);

    // Permit the normal email-OTP flow only for a user who is pending because
    // they hold a valid invitation. All other unverified accounts remain blocked.
    let isPendingInvitee = false;
    if (['Pending Verification', 'Pending'].includes(user.status) || user.emailVerified === false) {
      const { listPendingInvitationsForUser } = await import('./invitationAcceptance.js');
      const invitations = await listPendingInvitationsForUser(user._id);
      const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
      const pendingMembership = await OrgMembership.findOne({ userId: user._id, status: 'Pending' }).populate('orgId', 'status').lean();
      const hasPendingMembership = Boolean(pendingMembership?.orgId && (!pendingMembership.orgId.status || pendingMembership.orgId.status === 'Active'));
      isPendingInvitee = (invitations.length > 0 || hasPendingMembership || user.status === 'Active');
      if (!isPendingInvitee) {
        throw new HttpError(403, 'Email verification required. Please verify your email before logging in.');
      }
    }

    const plainCode = await otpService.createOTP(email, 'LOGIN');
    sendOtpNotification({ identifier: email, code: plainCode, type: 'EMAIL' }).catch(err => logger.error('Failed to send OTP:' + err.message));

    return { message: OTP_SENT_EMAIL_MESSAGE, ...devCodeField(email, plainCode) };
  }

  /**
   * Verifies the email login OTP and registers session.
   * @param {string} email - User email address
   * @param {string} code - OTP verification code
   * @param {object} deviceInfo - Client device meta
   */
  
  
  async initiateInvitationOtp(token) {
    const inviteInfo = await this.validateInvite(token);
    if (!inviteInfo || !inviteInfo.valid) {
      throw new HttpError(400, 'Invalid or expired invitation token.');
    }
    if (inviteInfo.authenticationMethod !== 'OTP_LOGIN') {
      throw new HttpError(403, 'This organization does not support OTP Login for invitations.');
    }

    const identifier = inviteInfo.email || inviteInfo.phone;
    if (!identifier) {
      throw new HttpError(400, 'No email or phone associated with this invitation.');
    }
    
    // Normalize phone number if it's a phone
    const { normalizePhone } = await import('../../utils/phone.utils.js');
    const finalIdentifier = inviteInfo.phone ? normalizePhone(identifier) : identifier.toLowerCase();

    const otpService = (await import('../otp/otp.services.js')).default;
    const plainCode = await otpService.createOTP(finalIdentifier, 'INVITATION_LOGIN');
    
    // Send the OTP explicitly without emitting it in an event payload
    const { sendOtpNotification } = await import('./auth.listeners.js');
    const method = inviteInfo.phone ? 'SMS' : 'EMAIL';
    
    // Do not wait for email/sms to complete to avoid slow response time
    sendOtpNotification({ identifier: finalIdentifier, code: plainCode, type: method }).catch((err) => {
      logger.error(`Failed to send INVITATION_LOGIN OTP to ${finalIdentifier}: ${err.message}`);
    });

    return { message: 'OTP sent', ...devCodeField(finalIdentifier, plainCode) };
  }

  

  async verifyInvitationOtp(token, code, preferredMethod = null, deviceInfo = {}) {
    if (typeof preferredMethod === 'object' && preferredMethod !== null && !deviceInfo) {
      deviceInfo = preferredMethod;
      preferredMethod = null;
    }
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const inviteInfo = await this.validateInvite(token);
      if (!inviteInfo || !inviteInfo.valid) {
        throw new HttpError(400, 'Invalid or expired invitation token.');
      }
      if (inviteInfo.authenticationMethod !== 'OTP_LOGIN') {
        throw new HttpError(403, 'This organization does not support OTP Login for invitations.');
      }

      let isPhone = false;
      let identifier = null;
      if (preferredMethod === 'SMS' && inviteInfo.phone && String(inviteInfo.phone).trim().length > 0) {
        identifier = String(inviteInfo.phone).trim();
        isPhone = true;
      } else if (preferredMethod === 'EMAIL' && inviteInfo.email && inviteInfo.email.trim().length > 0 && !inviteInfo.email.includes('@noemail.local')) {
        identifier = inviteInfo.email.trim();
        isPhone = false;
      } else {
        if (inviteInfo.email && inviteInfo.email.trim().length > 0 && !inviteInfo.email.includes('@noemail.local')) {
          identifier = inviteInfo.email.trim();
          isPhone = false;
        } else if (inviteInfo.phone && String(inviteInfo.phone).trim().length > 0) {
          identifier = String(inviteInfo.phone).trim();
          isPhone = true;
        }
      }
      if (!identifier) throw new HttpError(400, 'No email or phone associated with this invitation.');
      
      const { normalizePhone } = await import('../../utils/phone.utils.js');
      const finalIdentifier = isPhone ? normalizePhone(identifier) : identifier.toLowerCase();

      const otpService = (await import('../otp/otp.services.js')).default;
      await otpService.verifyOTP(finalIdentifier, code, 'INVITATION_LOGIN', session);


      // Now accept the invitation, consuming the token inside the transaction
      const data = await this.acceptInvitation(token, null, isPhone ? null : finalIdentifier, null, {}, true);

      await session.commitTransaction();

      // Log successful login
      const { user, token: authToken, refreshToken, availableWorkspaces } = data;
      authEvents.emit('LOGIN_SUCCESS', { userId: user.id || user._id, method: 'invitation_otp', deviceInfo });

      return data;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async verifyEmailOtpLogin(email, code, deviceInfo, inviteToken) {
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Encapsulate email OTP validation, user activation verification, and session setup.
    session.startTransaction();
    try {
      await otpService.verifyOTP(email, code, 'LOGIN', session);

      const user = await userService.getUserByEmail(email, session);
      if (!user) {
        throw new HttpError(400, 'This code has expired or is no longer valid. Please request a new OTP.', { code: 'OTP_EXPIRED' });
      }

      if (otpService.isReviewAccount(email) && ['Pending Verification', 'Pending'].includes(user.status)) {
        user.status = 'Active';
        await userService.updateUser(user._id, { status: 'Active', emailVerified: true }, session);
      }

      assertAccountEnabled(user);

      if (!user.emailVerified) {
        await userService.updateUser(user._id, { emailVerified: true }, session);
      }

      const finish = await this._completeVerifiedLogin(user, { inviteToken, verifiedVia: 'email', session });

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      return await finish(deviceInfo, 'email_otp');
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Initiates password recovery process by generating a verification OTP.
   * @param {string} identifier - User email or phone number
   */
  async forgotPassword(identifier) {
    const cleanId = typeof identifier === 'string'
      ? (identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.replace(/\s+/g, ''))
      : identifier;
    await otpService.assertCanSend(cleanId);
    const user = await userService.getUserByEmailOrPhone(cleanId);

    if (!user) {
      // Identical response for unknown identifiers; nothing is sent
      await otpService.recordSend(cleanId);
      return { message: 'Password reset instructions sent' };
    }

    const type = cleanId.includes('@') ? 'EMAIL' : 'SMS';
    const length = type === 'SMS' ? 4 : 6;
    const plainCode = await otpService.createOTP(cleanId, 'RESET', 5, null, null, length);
    
    sendOtpNotification({ identifier: cleanId, code: plainCode, type }).catch(err => logger.error('Failed to send OTP:' + err.message));

    const isDev = process.env.NODE_ENV !== 'production';
    if (isDev) {
      
    }

    return {
      message: 'Password reset instructions sent',
      ...devCodeField(cleanId, plainCode),
    };
  }

  /**
   * Verifies the reset password OTP without consuming it prematurely.
   * @param {string} identifier - User email or phone
   * @param {string} code - Plain OTP code provided by user
   */
  async verifyResetPasswordOtp(identifier, code) {
    const cleanId = typeof identifier === 'string'
      ? (identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.replace(/\s+/g, ''))
      : identifier;
    // No account means no code was ever issued, so verifyOTP fails the same way
    await otpService.verifyOTP(cleanId, code, 'RESET', null, false);
    return true;
  }

  /**
   * Confirms password reset using valid OTP and revokes previous sessions for security.
   * @param {string} identifier - User email or phone
   * @param {string} code - OTP verification code
   * @param {string} newPassword - Selected new password
   */
  async resetPassword(identifier, code, newPassword) {
    const cleanId = typeof identifier === 'string'
      ? (identifier.includes('@') ? identifier.trim().toLowerCase() : identifier.replace(/\s+/g, ''))
      : identifier;
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Enforce atomic password updates, verification checks, and session cleanup.
    session.startTransaction();

    try {
      await otpService.verifyOTP(cleanId, code, 'RESET');

      const user = await userService.getUserByEmailOrPhone(cleanId, session);
      if (!user) {
        throw new HttpError(404, 'User not found.');
      }

      const { hashPassword } = await import('../../utils/crypto.utils.js');
      const hashedPassword = await hashPassword(newPassword);
      
      const updateData = { password: hashedPassword };
      if (cleanId.includes('@')) {
        updateData.emailVerified = true;
      } else {
        updateData.phoneVerified = true;
      }

      await userService.updateUser(user._id, updateData, session);

      // Revoke all existing sessions to enforce security after password reset
      await sessionService.revokeAllUserSessions(user._id, null, session);

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      // Emit event for successful password update
      authEvents.emit('PASSWORD_RESET', { userId: user._id });

      return true;
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  /**
   * Standard logout, revokes active session.
   * @param {string} userId - User identifier
   * @param {string} refreshTokenStr - Refresh token JWT string
   */
  async logout(userId, refreshTokenStr) {
    if (refreshTokenStr) {
      // Delegate session revocation to the session service to preserve domain encapsulation
      await sessionService.revokeSessionByToken(userId, refreshTokenStr);
    }
  }

  /**
   * Accepts a workspace invitation using SSO (Google, Microsoft, or Apple).
   * @param {string} inviteToken - Decodable JWT invitation token containing user context
   * @param {string|object} ssoCredentialOrPayload - Provider credential token (ID token) or code payload
   * @param {string} provider - SSO Provider ('google', 'microsoft', or 'apple')
   */
  async acceptInvitationWithSSO(inviteToken, ssoCredentialOrPayload, provider) {
    let ssoCredential =
      typeof ssoCredentialOrPayload === 'string'
        ? ssoCredentialOrPayload
        : ssoCredentialOrPayload?.ssoCredential || ssoCredentialOrPayload?.token;

    if (!ssoCredential && ssoCredentialOrPayload?.code && provider === 'google') {
      ssoCredential = await this.exchangeGoogleAuthCode({
        code: ssoCredentialOrPayload.code,
        codeVerifier: ssoCredentialOrPayload.codeVerifier,
        redirectUri: ssoCredentialOrPayload.redirectUri,
        clientId: ssoCredentialOrPayload.clientId,
      });
    }

    if (!ssoCredential) {
      throw new HttpError(400, 'SSO credential token or authorization code is required.');
    }

    // 1. Verify SSO token using provider adapters through UserIdentityService
    const identityData = await userIdentityService.verifyAndNormalizeProviderToken(provider, ssoCredential, {
      nonce: provider === 'apple' ? ssoCredentialOrPayload?.nonce : undefined,
      fullName: provider === 'apple' ? ssoCredentialOrPayload?.fullName : undefined,
    });

    // 2. Database transaction for atomic operations
    const mongoose = (await import('mongoose')).default;
    const session = await mongoose.startSession();
    
    // --- TRANSACTION BOUNDARY START ---
    // Wrap activation, identity linkage, and session registration in an atomic transaction.
    session.startTransaction();

    try {
      // Apple only includes email on the first authorization. Resolve the
      // stored, verified email for repeat sign-ins by the stable provider ID.
      const existingIdentity = await userIdentityService.getIdentityByProviderId(
        provider,
        identityData.providerId,
        session
      );
      const ssoEmail = identityData.providerEmail || existingIdentity?.providerEmail;

      // Validate invitation token without consuming it before identity verification
      const { userId, orgId } = await tokenService.validateInvitationToken(inviteToken, session);

      // Fetch user to ensure they exist and status is valid
      const user = await userService.getUserById(userId, session);
      if (!user) {
        throw new HttpError(404, 'No pending user account found for this invitation.');
      }
      if (user.status !== 'Pending Verification' && user.status !== 'Active') {
        throw new HttpError(400, 'User account is inactive or suspended.');
      }

      if (!ssoEmail || !user.email || ssoEmail.toLowerCase() !== user.email.toLowerCase()) {
        throw new HttpError(403, 'Email in SSO token does not match the invitation email.');
      }

      // Never allow an SSO account already linked to one person to activate a
      // different invitation. This protects every provider, not just Apple.
      if (existingIdentity && existingIdentity.userId?.toString() !== user._id?.toString()) {
        const User = (await import('../user/user.model.js')).default;
        const oldUser = await User.findById(existingIdentity.userId).session(session);
        if (!oldUser) {
          await userIdentityService.unlinkIdentity(existingIdentity.userId, provider, session);
          await userIdentityService.linkIdentity(user._id, identityData, session);
        } else {
          throw new HttpError(409, `This ${provider} account is already linked to another user.`);
        }
      }

      // Transition invitation token to ACCEPTED only after identity verification succeeds
      await tokenService.consumeInvitationToken(inviteToken, session);

      let activatedUser = user;
      if (user.status === 'Pending Verification') {
        // Generate a random password, hash it, and activate user
        const { v4: uuidv4 } = await import('uuid');
        const { hashPassword } = await import('../../utils/crypto.utils.js');
        const randomPassword = uuidv4();
        const hashedPassword = await hashPassword(randomPassword);

        // Call userService.activateUser to activate user and set password
        activatedUser = await userService.activateUser(userId, hashedPassword, session);
      }

      // Update OrgMembership status to Active for this organization
      if (orgId) {
        if (user.status === 'Pending Verification') { await userService.updateUser(user._id, { status: 'Active' }, session); }
        const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
        await orgMembershipService.updateStatus(userId, orgId, 'Active', session);

        const membership = await orgMembershipService.getMembershipWithVilla(userId, orgId, session);
        if (membership) {
          const villaService = (await import('../villa/villa.services.js')).default;
          if (membership.units && membership.units.length > 0) {
            for (const unit of membership.units) {
              if (unit.villaId) {
                const vId = unit.villaId._id || unit.villaId;
                await villaService.assignResidentToVilla(vId, userId, unit.residentType || 'Resident', session, orgId);
              }
            }
          } else if (membership.villaId) {
            const vId = membership.villaId._id || membership.villaId;
            await villaService.assignResidentToVilla(vId, userId, membership.residentType || 'Resident', session, orgId);
          }
        }

        const Technician = (await import('../technician/technician.model.js')).default;
        await Technician.findOneAndUpdate({ userId, orgId }, { status: 'Active' }).session(session);
      }

      // Check if identity already linked, if not link it
      if (!existingIdentity) {
        if (typeof userIdentityService.createIdentity === 'function') {
          await userIdentityService.createIdentity(userId, identityData, session);
        } else {
          await userIdentityService.linkIdentity(userId, identityData, session);
        }
      }

      // Call sessionService.createSession to create active login session
      const refreshToken = await sessionService.createSession(userId, {}, session);

      await session.commitTransaction();
      // --- TRANSACTION BOUNDARY END ---

      // Resolve scoped token and workspaces (outside transaction)
      // Pass orgId explicitly so the JWT is scoped to the newly-accepted community,
      // not the user's prior/default active community (fixes multi-org SSO invite bug).
      const { tokenPayload, permissions, availableWorkspaces } = await this.getScopedTokenPayload(activatedUser, orgId);
      const token = signToken(tokenPayload);

      // Emit events for successful login/auth write operations
      authEvents.emit('PROVIDER_LOGIN', { userId: activatedUser._id, provider });
      authEvents.emit('LOGIN_SUCCESS', { userId: activatedUser._id, method: provider });
      authEvents.emit('USER_ACTIVATED', { userId: activatedUser._id });
      authEvents.emit('INVITATION_ACCEPTED', { userId: activatedUser._id, orgId });
      userEvents.emit('INVITATION_ACCEPTED', { userId: activatedUser._id, orgId });
      userEvents.emit('USER_ACTIVATED', { userId: activatedUser._id, orgId });
      userEvents.emit('USER_UPDATED', { userId: activatedUser._id, orgId, action: 'activated' });

      return {
        token,
        refreshToken,
        user: this._formatAuthUser(activatedUser, tokenPayload, permissions, availableWorkspaces),
        availableWorkspaces,
      };
    } catch (error) {
      if (session) {
        try { await session.abortTransaction(); } catch (e) {}
      }
      throw error;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  async validateInvite(token = null, email = null, invitationId = null, authenticatedUserId = null) {
    const queryToken = token || invitationId;
    if (!queryToken) {
      throw new HttpError(400, 'Invitation token or identifier is required.');
    }

    const tokenDoc = await tokenService.getInvitationToken(queryToken, 'INVITATION');
    if (!tokenDoc) {
      throw new HttpError(400, 'Invalid or expired invitation token.');
    }

    if (tokenDoc.status === 'EXPIRED' || (tokenDoc.expiresAt && new Date() > new Date(tokenDoc.expiresAt))) {
      throw new HttpError(400, 'Invitation has expired. Please ask your administrator to resend the invitation.', { code: 'INVITATION_EXPIRED' });
    }

    if (tokenDoc.status === 'REVOKED') {
      throw new HttpError(400, 'Invitation has been revoked by the administrator.', { code: 'INVITATION_REVOKED' });
    }

    if (tokenDoc.status === 'REJECTED') {
      throw new HttpError(400, 'Invitation has already been rejected.', { code: 'INVITATION_REJECTED' });
    }

    let user = null;
    if (tokenDoc.userId) {
      user = await userService.getUserById(tokenDoc.userId).catch(() => null);
    }
    if (!user && tokenDoc.email) {
      user = await userService.getUserByEmail(tokenDoc.email.trim().toLowerCase()).catch(() => null);
    }

    let authenticatedUser = null;
    let accountMismatch = false;
    if (authenticatedUserId) authenticatedUser = await userService.getUserById(authenticatedUserId).catch(() => null);
    if (authenticatedUser && user && user._id.toString() !== authenticatedUser._id.toString()) accountMismatch = true;

    const expectedEmail = (tokenDoc.email || user?.email || '').trim().toLowerCase();

    // Validate email mismatch if email query param is explicitly provided
    if (email && typeof email === 'string' && email.trim().length > 0) {
      const normalizedQueryEmail = email.trim().toLowerCase();
      if (expectedEmail && normalizedQueryEmail !== expectedEmail) {
        throw new HttpError(400, 'Invalid invitation credentials. Provided email does not match this invitation.');
      }
    }

    if (!user) throw new HttpError(409, 'Invitation recipient account is missing.');
    const resolvedOrgId = tokenDoc?.orgId || user?.orgId || null;
    let orgName = '';
    let orgAuthMethod = 'EXISTING_SYSTEM';
    let villaDetails = '';
    let roleDetails = '';
    let membershipDoc = null;

    if (resolvedOrgId) {
      const Organization = (await import('../organization/organization.model.js')).default;
      const org = await Organization.findById(resolvedOrgId).select('name status authenticationMethod');
      if (!org) {
        throw new HttpError(404, 'The workspace or organization for this invitation no longer exists.');
      }
      if (org.status && org.status !== 'Active') {
        throw new HttpError(400, 'This community workspace is currently inactive.');
      }
      orgName = org.name;
      orgAuthMethod = org.authenticationMethod || 'EXISTING_SYSTEM';

      try {
        const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
        membershipDoc = await OrgMembership.findOne({ userId: user._id, orgId: resolvedOrgId })
          .populate('villaId')
          .populate('units.villaId')
          .populate('roleId')
          .populate('roleIds');

        if (membershipDoc) {
          const unitNames = [];
          if (membershipDoc.units && membershipDoc.units.length > 0) {
            for (const u of membershipDoc.units) {
              const v = u.villaId;
              if (v && (v.unitNumber || v.villaNumber)) {
                const formatted = `${v.unitNumber || v.villaNumber || ''}${v.blockOrBuilding ? ` (${v.blockOrBuilding})` : ''}`.trim();
                if (formatted && !unitNames.includes(formatted)) {
                  unitNames.push(formatted);
                }
              }
            }
          }

          if (unitNames.length === 0 && membershipDoc.villaId) {
            const v = membershipDoc.villaId;
            if (v && (v.unitNumber || v.villaNumber)) {
              const formatted = `${v.unitNumber || v.villaNumber || ''}${v.blockOrBuilding ? ` (${v.blockOrBuilding})` : ''}`.trim();
              if (formatted) unitNames.push(formatted);
            }
          }

          villaDetails = unitNames.join(', ');

          if (membershipDoc.roleIds && membershipDoc.roleIds.length > 0) {
            roleDetails = membershipDoc.roleIds.map((r) => r.name).join(', ');
          } else if (membershipDoc.roleId) {
            roleDetails = membershipDoc.roleId.name;
          }
        }
      } catch (err) {
        // Non-blocking presentation query
      }
    }

    // Fallback: If no unit found via membership, check user.villaId directly (strictly within this organization)
    if (!villaDetails && user.villaId && resolvedOrgId) {
      try {
        const Villa = (await import('../villa/villa.model.js')).default;
        const v = await Villa.findOne({ _id: user.villaId, orgId: resolvedOrgId });
        if (v && (v.unitNumber || v.villaNumber)) {
          villaDetails = `${v.unitNumber || v.villaNumber || ''}${v.blockOrBuilding ? ` (${v.blockOrBuilding})` : ''}`.trim();
        }
      } catch (err) {
        // Non-blocking presentation query
      }
    }

    // Fallback: If roleDetails was not resolved via membership, check user.roles belonging to this organization
    if (!roleDetails && resolvedOrgId) {
      if (user.roles && user.roles.length > 0) {
        try {
          const Role = (await import('../role/role.model.js')).default;
          const roles = await Role.find({ _id: { $in: user.roles }, orgId: resolvedOrgId }).select('name');
          if (roles.length > 0) {
            roleDetails = roles.map((r) => r.name).join(', ');
          }
        } catch (err) {
          // Non-blocking presentation query
        }
      }
    }

    const invitationSource = tokenDoc?.invitationSource || 'WEB';
    const isAlreadyMemberInOrg = membershipDoc ? membershipDoc.status === 'Active' : false;
    const hasPassword = !!(user.password && user.password.length > 0);
    const hasAccountCredentials = hasPassword && user.status === 'Active';
    // User is only considered an existing registered user who can Sign In with credentials if they actually have a password configured
    const isAlreadyRegistered = hasPassword && (user.status === 'Active' || isAlreadyMemberInOrg);
    const identityFields = { invitedEmail: user?.email || expectedEmail, authenticatedEmail: authenticatedUser?.email || null };

    let inviterName = '';
    if (tokenDoc?.inviterId) {
      try {
        const inviter = await userService.getUserById(tokenDoc.inviterId).catch(() => null);
        if (inviter) {
          inviterName = inviter.name || inviter.username || '';
        }
      } catch (e) {}
    }

    // Non-pending invitation state evaluation
    if (tokenDoc.status === 'EXPIRED' || (tokenDoc.expiresAt && new Date() > new Date(tokenDoc.expiresAt))) {
      return {
        valid: false,
        state: 'EXPIRED',
        invitationId: tokenDoc._id,
        invitationStatus: 'EXPIRED',
        membershipStatus: 'Expired',
        email: user?.email || expectedEmail,
        phone: user?.phone || '',
        orgId: resolvedOrgId,
        orgName: orgName || 'Community Workspace',
        villa: villaDetails || '',
        unit: villaDetails || '',
        role: roleDetails || '',
        authenticationMethod: orgAuthMethod,
        message: 'Invitation has expired. Please ask your administrator to resend the invitation.',
      };
    }

    if (tokenDoc.status === 'REVOKED') {
      return {
        valid: false,
        state: 'REVOKED',
        invitationId: tokenDoc._id,
        invitationStatus: 'REVOKED',
        membershipStatus: 'Revoked',
        email: user?.email || expectedEmail,
        phone: user?.phone || '',
        orgId: resolvedOrgId,
        orgName: orgName || 'Community Workspace',
        villa: villaDetails || '',
        unit: villaDetails || '',
        role: roleDetails || '',
        authenticationMethod: orgAuthMethod,
        message: 'Invitation has been revoked by the administrator.',
      };
    }

    if (tokenDoc.status === 'REJECTED') {
      return {
        valid: false,
        state: 'REJECTED',
        invitationId: tokenDoc._id,
        invitationStatus: 'REJECTED',
        membershipStatus: 'Rejected',
        email: user?.email || expectedEmail,
        phone: user?.phone || '',
        orgId: resolvedOrgId,
        orgName: orgName || 'Community Workspace',
        villa: villaDetails || '',
        unit: villaDetails || '',
        role: roleDetails || '',
        authenticationMethod: orgAuthMethod,
        message: 'Invitation has already been rejected.',
      };
    }

    if (tokenDoc.status === 'ACCEPTED' || tokenDoc.used === true) {
      const acceptedState = accountMismatch ? 'ALREADY_ACCEPTED_OTHER_ACCOUNT' : (isAlreadyMemberInOrg ? 'ALREADY_ACCEPTED' : 'INVITATION_COMPLETED_MEMBERSHIP_INVALID');
      return {
        valid: acceptedState !== 'INVITATION_COMPLETED_MEMBERSHIP_INVALID',
        state: acceptedState,
        invitationId: tokenDoc._id,
        invitationStatus: 'ACCEPTED',
        membershipStatus: 'Accepted',
        isAlreadyRegistered: true,
        isExisting: true,
        email: user?.email || expectedEmail,
        phone: user?.phone || '',
        orgId: resolvedOrgId,
        orgName: orgName || 'Community Workspace',
        villa: villaDetails || '',
        unit: villaDetails || '',
        role: roleDetails || '',
        authenticationMethod: orgAuthMethod,
        message: 'Invitation has already been accepted.',
        ...identityFields,
      };
    }

    return {
      valid: true,
      state: accountMismatch ? 'ACCOUNT_MISMATCH' : (authenticatedUser ? 'READY_TO_ACCEPT' : 'SIGN_IN_REQUIRED'),
      invitationId: tokenDoc._id,
      isExisting: isAlreadyRegistered,
      isAlreadyRegistered,
      isAlreadyMemberInOrg,
      hasAccountCredentials,
      membershipStatus: membershipDoc?.status || 'Pending',
      invitationStatus: tokenDoc?.status || 'PENDING',
      expiresAt: tokenDoc?.expiresAt || null,
      inviterId: tokenDoc?.inviterId || null,
      inviterName,
      email: user.email,
        phone: user?.phone || '',
      orgId: resolvedOrgId,
      orgName: orgName || 'Community Workspace',
      villa: villaDetails || '',
      unit: villaDetails || '',
      role: roleDetails || '',
        authenticationMethod: orgAuthMethod,
      invitationSource,
      ...identityFields,
    };
  }

  async setupAccountPassword(email, newPassword, deviceInfo = {}, orgNameFromReq = null, setupToken = null) {
    if (!email || !newPassword) {
      throw new HttpError(400, 'Email and password are required.');
    }
    // Only the holder of the emailed, single-use setup link may set this password
    const { verifyAccountSetupToken, markAccountSetupTokenUsed } = await import('./accountSetupToken.js');
    const setupClaims = await verifyAccountSetupToken(setupToken);
    if (setupClaims.email !== String(email).trim().toLowerCase()) {
      throw new HttpError(403, 'This account setup link was issued for a different email address.');
    }
    if (newPassword.length < 6) {
      throw new HttpError(400, 'Password must be at least 6 characters long.');
    }

    let user = await userService.getUserByEmail(email);
    const { hashPassword } = await import('../../utils/crypto.utils.js');
    const passHash = await hashPassword(newPassword);

    if (!user) {
      // createUser hashes the password itself; passing passHash here double-hashed it
      user = await userService.createUser({
        email,
        username: email.split('@')[0],
        password: newPassword,
        status: 'Active',
        emailVerified: true
      });
    } else {
      await userService.updateUser(user._id, {
        password: passHash,
        status: 'Active',
        emailVerified: true
      });
    }
    await markAccountSetupTokenUsed(setupClaims, user._id);

    // Auto-link user to their provisioned Organization & Membership
    try {
      const Enquiry = (await import('../platformCrm/enquiry.model.js')).default;
      const PlatformQuote = (await import('../platformQuote/platformQuote.model.js')).default;
      const Organization = (await import('../organization/organization.model.js')).default;
      const OrgMembership = (await import('../orgMembership/orgMembership.model.js')).default;
      const Role = (await import('../role/role.model.js')).default;

      const inquiry = await Enquiry.findOne({
        $or: [{ contactEmail: email }, { email: email }]
      }).sort({ createdAt: -1 }).catch(() => null);

      const quote = inquiry ? await PlatformQuote.findOne({ inquiryId: inquiry._id }).sort({ createdAt: -1 }).catch(() => null) : null;

      // The community comes from the signed setup link, never from the request body
      const linkedOrg = setupClaims.orgId ? await Organization.findById(setupClaims.orgId).catch(() => null) : null;
      const orgName = linkedOrg?.name || inquiry?.organizationName || quote?.communitySnapshot?.organizationName || 'Your Community';
      const selectedPlan = quote?.pricingSnapshot?.planName || quote?.pricingSnapshot?.tier || quote?.planName || inquiry?.planName || 'COMMUNITY_STARTER';

      let basePlanFeatures = ['visitor', 'villas', 'users', 'roles', 'complaints', 'notices', 'staff'];
      const planUpper = String(selectedPlan).toUpperCase();
      if (planUpper.includes('STARTER')) {
        basePlanFeatures = ['visitor', 'villas', 'users', 'roles', 'complaints', 'staff'];
      } else if (planUpper.includes('ENTERPRISE')) {
        basePlanFeatures = ['visitor', 'villas', 'users', 'roles', 'complaints', 'amenities', 'notices', 'integrations', 'billing', 'staff'];
      }

      const addOns = quote?.pricingSnapshot?.selectedAddOns || inquiry?.selectedFeatures || [];
      const customAddonKeys = Array.isArray(addOns) ? addOns.map(a => (typeof a === 'string' ? a : a.code || a.key || a.name)) : [];
      const finalAllowedFeatures = Array.from(new Set([...basePlanFeatures, ...customAddonKeys]));

      // Never attach the caller to a community found only by name: an unrelated
      // community could share it. Use the linked community, or one this email owns.
      let org = linkedOrg || await Organization.findOne({ contactEmail: email }).catch(() => null);

      if (!org) {
        org = await Organization.create({
          name: orgName,
          contactEmail: email,
          contactPhone: inquiry?.contactPhone || 'N/A',
          organizationType: 'Residential',
          status: 'Active',
          subscriptionPlan: selectedPlan,
          allowedFeatures: finalAllowedFeatures,
          villaCount: quote?.communitySnapshot?.villaCount || inquiry?.unitCount || 250,
        }).catch(() => null);
      } else {
        org.subscriptionPlan = selectedPlan;
        org.allowedFeatures = finalAllowedFeatures;
        await org.save().catch(() => null);
      }

      if (org) {
        const Permission = (await import('../permission/permission.model.js')).default;
        const RolePermission = (await import('../rolePermission/rolePermission.model.js')).default;

        let adminRole = await Role.findOne({ orgId: org._id, name: { $in: ['Community Admin', 'Admin'] } }).catch(() => null);
        if (!adminRole) {
          adminRole = await Role.findOne({ isSystem: true, name: { $in: ['Community Admin', 'Admin'] } }).catch(() => null);
        }
        if (!adminRole) {
          adminRole = await Role.create({
            name: 'Community Admin',
            description: 'Community Administrator role with management permissions.',
            orgId: org._id,
            isSystem: false,
          }).catch(() => null);
        }

        if (adminRole) {
          const allPerms = await Permission.find({}).catch(() => []);
          const existingRolePerms = await RolePermission.find({ roleId: adminRole._id }).catch(() => []);
          const existingPermIds = new Set(existingRolePerms.map(rp => rp.permissionId.toString()));
          
          const newMappings = [];
          for (const p of allPerms) {
            if (!existingPermIds.has(p._id.toString())) {
              newMappings.push({ roleId: adminRole._id, permissionId: p._id });
            }
          }
          if (newMappings.length > 0) {
            await RolePermission.insertMany(newMappings).catch(() => null);
          }
        }

        let membership = await OrgMembership.findOne({ userId: user._id, orgId: org._id }).catch(() => null);
        if (!membership) {
          const existingAnyMembership = await OrgMembership.findOne({ userId: user._id }).catch(() => null);
          const assignedRoleId = existingAnyMembership?.roleId || adminRole?._id || null;
          const assignedRoleIds = (existingAnyMembership?.roleIds && existingAnyMembership.roleIds.length > 0)
            ? existingAnyMembership.roleIds
            : (adminRole ? [adminRole._id] : []);

          await OrgMembership.create({
            userId: user._id,
            orgId: org._id,
            roleId: assignedRoleId,
            roleIds: assignedRoleIds,
            status: 'Active'
          }).catch(() => null);
        } else {
          membership.status = 'Active';
          // ONLY assign adminRole if membership currently has NO role assigned
          if ((!membership.roleId && (!membership.roleIds || membership.roleIds.length === 0)) && adminRole) {
            membership.roleId = adminRole._id;
            membership.roleIds = [adminRole._id];
          }
          await membership.save().catch(() => null);
        }

        user.organizationId = org._id;
        // Resolve user's primary role from their membership rather than unconditionally overwriting with 'Community Admin'
        const updatedMembership = await OrgMembership.findOne({ userId: user._id, orgId: org._id }).populate('roleId roleIds').catch(() => null);
        let userRoleName = updatedMembership?.roleId?.name || updatedMembership?.roleIds?.[0]?.name;
        if (!userRoleName && adminRole) {
          userRoleName = adminRole.name;
        }
        if (userRoleName) {
          user.role = userRoleName;
        }
        await user.save().catch(() => null);
      }
    } catch (orgLinkErr) {
      console.error('[setupAccountPassword] Non-blocking org linkage error:', orgLinkErr.message);
    }

    const loginData = await this.login({
      login: email,
      password: newPassword,
      deviceInfo
    });

    return {
      message: 'Password set successfully. Account activated.',
      ...loginData
    };
  }

  async checkAccountStatus(identifier, { authenticated = false } = {}) {
    // Anonymous callers learn nothing (otherwise anyone could test which emails/phones have accounts).
    // Signed-in callers (e.g. an admin inviting someone) only learn whether an account exists and whether
    // its credentials are set up, never personal data such as name, email, phone or status.
    if (!authenticated || !identifier || typeof identifier !== 'string' || !identifier.trim()) {
      return { exists: false, isAlreadyConfigured: false };
    }

    const user = await userService.getUserByEmailOrPhone(identifier);
    if (!user) {
      return { exists: false, isAlreadyConfigured: false };
    }

    const hasPassword = !!(user.password && user.password.length > 0);
    const credStatus = user.credentialStatus || (hasPassword ? 'INITIALIZED' : 'NOT_INITIALIZED');
    const isAlreadyConfigured = hasPassword && credStatus === 'INITIALIZED';

    return { exists: true, isAlreadyConfigured };
  }

  async sendFirstTimeSetupOtp(identifier) {
    if (!identifier || typeof identifier !== 'string' || !identifier.trim()) {
      throw new HttpError(400, 'Email or phone number is required.');
    }
    const user = await userService.getUserByEmailOrPhone(identifier);
    if (!user) {
      throw new HttpError(404, 'User account not found.');
    }

    if (user.credentialStatus === 'INITIALIZED' && user.password) {
      throw new HttpError(400, 'Account credentials are already initialized. Please log in with your password.');
    }

    const targetIdentifier = identifier.trim().includes('@') ? user.email : (user.phone || user.email);
    const plainCode = await otpService.createOTP(targetIdentifier, 'FIRST_TIME_ACCOUNT_SETUP', 15);

    if (isOtpDebugEnabled()) {
      logger.info(`[FIRST TIME SETUP OTP] Code for ${targetIdentifier}: ${plainCode}`);
    }
    const isDev = process.env.NODE_ENV !== 'production';

    sendOtpNotification({ identifier: targetIdentifier, code: plainCode, type: 'FIRST_TIME_SETUP' }).catch(err => logger.error('Failed to send OTP:' + err.message));

    return {
      message: `Verification code sent to ${targetIdentifier}`,
      identifier: targetIdentifier,
      ...(isDev && { devCode: plainCode }),
    };
  }

  async completeFirstTimeSetup({ identifier, code, password, confirmPassword, deviceInfo = {} }) {
    if (!identifier || !code || !password) {
      throw new HttpError(400, 'Identifier, OTP code, and new password are required.');
    }

    if (confirmPassword && password !== confirmPassword) {
      throw new HttpError(400, 'Password and Confirm Password must match.');
    }

    if (password.length < 8) {
      throw new HttpError(400, 'Password must be at least 8 characters long.');
    }

    const user = await userService.getUserByEmailOrPhone(identifier);
    if (!user) {
      throw new HttpError(404, 'User account not found.');
    }

    const targetIdentifier = identifier.trim().includes('@') ? user.email : (user.phone || user.email);
    await otpService.verifyOTP(targetIdentifier, code, 'FIRST_TIME_ACCOUNT_SETUP', null, true);
    assertAccountEnabled(user);

    const { hashPassword } = await import('../../utils/crypto.utils.js');
    const passHash = await hashPassword(password);

    const User = (await import('../user/user.model.js')).default;
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          password: passHash,
          credentialStatus: 'INITIALIZED',
          appAccessStatus: 'ACCESSED',
          lastAccessedAt: new Date(),
          status: 'Active',
          emailVerified: true,
          phoneVerified: true,
        },
      }
    );

    user.password = passHash;
    user.credentialStatus = 'INITIALIZED';
    user.appAccessStatus = 'ACCESSED';
    user.status = 'Active';

    // Direct auto-login session creation
    const { tokenPayload, permissions, availableWorkspaces } = await this.getScopedTokenPayload(user);
    const token = signToken(tokenPayload);
    const refreshToken = await sessionService.createSession(user._id, deviceInfo);

    authEvents.emit('LOGIN_SUCCESS', { userId: user._id, method: 'first_time_setup' });

    if (tokenPayload.roleId && !tokenPayload.visitorConfig) {
      const RoleModel = (await import('../role/role.model.js')).default;
      const roleDoc = await RoleModel.findById(tokenPayload.roleId).select('visitorConfig').lean().catch(() => null);
      tokenPayload.visitorConfig = roleDoc?.visitorConfig || null;
    }

    return {
      token,
      refreshToken,
      user: this._formatAuthUser(user, tokenPayload, permissions, availableWorkspaces),
      availableWorkspaces,
    };
  }

  /**
   * Creates a short-lived, single-use mobile handoff ticket for an already-authenticated user.
   *
   * @param {string} userId - ID of authenticated user
   * @param {string} [activeOrgId] - Optional active organization ID
   * @returns {Promise<{ handoffId: string, expiresAt: Date, deepLink: string, universalLink: string, playStoreUrl: string, appStoreUrl: string }>}
   */
  async createInviteHandoff(userId, activeOrgId = null) {
    if (!userId) {
      throw new HttpError(401, 'Authentication required to initiate mobile handoff.');
    }

    const user = await userService.getUserById(userId);
    if (!user) {
      throw new HttpError(404, 'User account not found.');
    }

    if (user.status !== 'Active') {
      throw new HttpError(403, 'Account is not active. Complete invitation acceptance before mobile handoff.');
    }

    const targetOrgId = activeOrgId || user.organizationId || null;
    const handoffResult = await tokenService.createMobileHandoffToken(user._id, targetOrgId);

    const scheme = config.mobile?.scheme || 'managemygate';
    const universalDomain = config.mobile?.universalLinkDomain || 'app.managemygate.com';
    const androidPackage = config.mobile?.androidPackageName || 'com.atominosconsulting.nahom';
    const iosAppStoreId = config.mobile?.iosAppStoreId || '6746501635';

    return {
      handoffId: handoffResult.handoffId,
      expiresAt: handoffResult.expiresAt,
      deepLink: `${scheme}://invite/handoff/${handoffResult.handoffId}`,
      universalLink: `https://${universalDomain}/invite/handoff/${handoffResult.handoffId}`,
      playStoreUrl: `https://play.google.com/store/apps/details?id=${androidPackage}&referrer=${encodeURIComponent(`handoffId=${handoffResult.handoffId}`)}`,
      appStoreUrl: `https://apps.apple.com/app/manage-my-gate/id${iosAppStoreId}`,
    };
  }

  /**
   * Atomically exchanges a short-lived mobile handoff ticket for an authenticated mobile session.
   * Prevents replay and concurrency race conditions at the database level.
   *
   * @param {string} rawHandoffId - Raw opaque handoff identifier
   * @param {object} [deviceInfo={}] - Optional mobile client device info
   * @returns {Promise<{ token: string, refreshToken: string, user: object, availableWorkspaces: Array }>}
   */
  async exchangeInviteHandoff(rawHandoffId, deviceInfo = {}) {
    if (!rawHandoffId || typeof rawHandoffId !== 'string' || rawHandoffId.trim().length === 0) {
      throw new HttpError(400, 'Handoff identifier is required.');
    }

    // Atomically exchange handoff token in Token collection (PENDING -> EXCHANGED)
    const { userId, orgId } = await tokenService.exchangeMobileHandoffToken(rawHandoffId);

    const user = await userService.getUserById(userId);
    if (!user) {
      throw new HttpError(404, 'User account not found.');
    }

    if (user.status !== 'Active') {
      throw new HttpError(403, 'User account is not active or has been suspended.');
    }

    // Create fresh mobile session
    const mobileDeviceInfo = {
      ...deviceInfo,
      client: 'mobile',
      source: 'mobile_handoff',
    };
    const refreshToken = await sessionService.createSession(user._id, mobileDeviceInfo);

    // Derive server-side scoped context (client cannot spoof targetOrgId or roles)
    const { tokenPayload, permissions, availableWorkspaces } = await this.getScopedTokenPayload(user, orgId);
    const token = signToken(tokenPayload);

    // Emit domain event
    authEvents.emit('MOBILE_HANDOFF_EXCHANGED', { userId: user._id, orgId });
    authEvents.emit('LOGIN_SUCCESS', { userId: user._id, method: 'mobile_handoff' });

    if (tokenPayload.roleId && !tokenPayload.visitorConfig) {
      const RoleModel = (await import('../role/role.model.js')).default;
      const roleDoc = await RoleModel.findById(tokenPayload.roleId).select('visitorConfig').lean().catch(() => null);
      tokenPayload.visitorConfig = roleDoc?.visitorConfig || null;
    }

    return {
      token,
      refreshToken,
      user: this._formatAuthUser(user, tokenPayload, permissions, availableWorkspaces),
      availableWorkspaces,
    };
  }
}

export default new AuthService();




