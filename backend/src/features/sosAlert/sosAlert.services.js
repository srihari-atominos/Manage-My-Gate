import mongoose from 'mongoose';
import sosAlertRepository from './sosAlert.repository.js';
import sosAlertEvents from './sosAlert.events.js';
import sosContactService from '../sosContact/sosContact.services.js';
import villaService from '../villa/villa.services.js';
import userService from '../user/user.services.js';
import OrgMembership from '../orgMembership/orgMembership.model.js';
import HttpError from '../../utils/httpError.utils.js';
import logger, { loggerStorage } from '../../utils/logger.utils.js';

const SOS_COOLDOWN_MS = 60 * 1000;
const GUARD_ROLE_KEYS = new Set(['securityguard', 'guard', 'security', 'gatekeeper']);

const normalizeRole = (name) => String(name || '').toLowerCase().replace(/[\s_-]+/g, '');

export class SosAlertService {
  /**
   * Resolve active security guard users ({ _id, name, phone }) in an organization.
   */
  async getActiveOrgGuards(orgId) {
    try {
      const memberships = await OrgMembership.find({ orgId, status: 'Active' })
        .populate('roleIds', 'name')
        .populate('roleId', 'name')
        .populate('userId', 'name phone status')
        .lean();

      const guards = [];
      const seen = new Set();

      for (const m of memberships || []) {
        const userObj = m.userId && typeof m.userId === 'object' ? m.userId : null;
        if (!userObj || userObj.status !== 'Active') continue;

        const roleNames = [
          ...(Array.isArray(m.roleIds) ? m.roleIds : []),
          ...(m.roleId ? [m.roleId] : []),
        ].map((r) => normalizeRole(r?.name || r));

        if (Array.isArray(m.assignments)) {
          m.assignments.forEach((a) => {
            if (a?.roleName) roleNames.push(normalizeRole(a.roleName));
          });
        }

        const isGuard = roleNames.some((rn) => GUARD_ROLE_KEYS.has(rn));
        if (isGuard && !seen.has(String(userObj._id))) {
          seen.add(String(userObj._id));
          guards.push({
            _id: userObj._id,
            name: userObj.name || 'Security Guard',
            phone: userObj.phone || '',
          });
        }
      }
      return guards;
    } catch (err) {
      logger.warn('[SosAlertService] Failed to query active org guards:', err?.message);
      return [];
    }
  }

  /**
   * Trigger a new SOS emergency alert. Description is optional.
   */
  async triggerSos(orgId, userId, payload = {}) {
    const correlationId = loggerStorage.getStore() || 'N/A';
    logger.info('Triggering SOS alert', { orgId, userId, emergencyType: payload?.emergencyType, correlationId });

    if (!orgId || !userId) throw new HttpError(400, 'Organization ID and User ID are required.');

    // Cooldown check to prevent accidental duplicate triggers/calls
    const cooldownSince = new Date(Date.now() - SOS_COOLDOWN_MS);
    const existingActive = await sosAlertRepository.findRecentActiveByUser(orgId, userId, cooldownSince);
    if (existingActive) {
      return { alert: existingActive, alreadyActive: true };
    }

    const user = await userService.getUserById(userId);
    const residentName = user?.name || user?.username || 'Resident';
    const residentPhone = user?.phone || '';

    // Resolve resident's villa in this organization
    let villaId = null;
    let villaNumber = '';
    let blockOrBuilding = '';
    try {
      const villas = await villaService.getUnitsByResidentUserIds([userId]);
      const orgVilla = (villas || []).find((v) => String(v.orgId) === String(orgId));
      if (orgVilla) {
        villaId = orgVilla._id;
        villaNumber = orgVilla.unitNumber || '';
        blockOrBuilding = orgVilla.blockOrBuilding || '';
      }
    } catch (err) {
      logger.warn('[SosAlertService] Villa lookup failed during SOS trigger:', err?.message);
    }

    // Resolve configured neighbor users + active guards + first-call preference
    const [neighborUsers, guardUsers, callPref] = await Promise.all([
      sosContactService.getResolvedNeighborUsers(orgId, userId),
      this.getActiveOrgGuards(orgId),
      sosContactService.getPrimaryCallPreference(orgId, userId),
    ]);

    const firstGuardWithPhone = (guardUsers || []).find((g) => g.phone);
    const guardContactPhone = firstGuardWithPhone?.phone || '';

    let primaryCallTarget = 'SECURITY';
    let primaryCallPhone = guardContactPhone;
    let primaryCallName = firstGuardWithPhone?.name || 'Security Gate';

    if (callPref?.primaryCallPreference === 'NEIGHBOR') {
      const pinnedNeighbor = callPref.primaryNeighborUserId
        ? (neighborUsers || []).find(
            (n) => String(n._id) === String(callPref.primaryNeighborUserId) && n.phone
          )
        : null;
      const chosenNeighbor = pinnedNeighbor || (neighborUsers || []).find((n) => n.phone);
      if (chosenNeighbor?.phone) {
        primaryCallTarget = 'NEIGHBOR';
        primaryCallPhone = chosenNeighbor.phone;
        primaryCallName = chosenNeighbor.name || 'Neighbor';
      }
    }

    const alertData = {
      orgId,
      triggeredBy: userId,
      residentName,
      residentPhone,
      guardContactPhone,
      primaryCallPhone,
      primaryCallName,
      primaryCallTarget,
      villaId,
      villaNumber,
      blockOrBuilding,
      emergencyType: payload?.emergencyType || 'GENERAL',
      description: String(payload?.description || '').trim(),
      status: 'ACTIVE',
      notifiedNeighborIds: neighborUsers.map((n) => n._id),
    };

    const session = await mongoose.startSession();
    let transactionStarted = false;
    let createdAlert;

    try {
      session.startTransaction();
      transactionStarted = true;
      createdAlert = await sosAlertRepository.create(alertData, session);
      await session.commitTransaction();
    } catch (error) {
      if (transactionStarted) {
        try {
          await session.abortTransaction();
        } catch {
          // Preserve original error
        }
      }
      if (/retryable writes|Transaction numbers are only allowed|does not support transactions/i.test(error?.message || '')) {
        createdAlert = await sosAlertRepository.create(alertData);
      } else {
        throw error;
      }
    } finally {
      await session.endSession();
    }

    sosAlertEvents.emit('SOS_TRIGGERED', {
      alert: createdAlert,
      guardUsers,
      neighborUsers,
    });

    return { alert: createdAlert, alreadyActive: false };
  }

  /**
   * Acknowledge an active SOS alert (Guard / Admin).
   */
  async acknowledgeSos(orgId, alertId, actorUserId) {
    const existing = await sosAlertRepository.findById(alertId, orgId);
    if (!existing) throw new HttpError(404, 'SOS alert not found.');
    if (['RESOLVED', 'CANCELLED'].includes(existing.status)) {
      throw new HttpError(400, `Cannot acknowledge an alert that is already ${existing.status}.`);
    }

    const actor = await userService.getUserById(actorUserId);
    const updated = await sosAlertRepository.updateById(alertId, orgId, {
      status: 'ACKNOWLEDGED',
      acknowledgedBy: actorUserId,
      acknowledgedByName: actor?.name || 'Security',
      acknowledgedAt: new Date(),
    });

    sosAlertEvents.emit('SOS_ACKNOWLEDGED', { alert: updated });
    return updated;
  }

  /**
   * Resolve an active/acknowledged SOS alert (Guard / Admin).
   */
  async resolveSos(orgId, alertId, actorUserId, resolutionNotes = '') {
    const existing = await sosAlertRepository.findById(alertId, orgId);
    if (!existing) throw new HttpError(404, 'SOS alert not found.');
    if (['RESOLVED', 'CANCELLED'].includes(existing.status)) {
      throw new HttpError(400, `Alert is already ${existing.status}.`);
    }

    const actor = await userService.getUserById(actorUserId);
    const updated = await sosAlertRepository.updateById(alertId, orgId, {
      status: 'RESOLVED',
      resolvedBy: actorUserId,
      resolvedByName: actor?.name || 'Security',
      resolvedAt: new Date(),
      resolutionNotes: String(resolutionNotes || '').trim(),
    });

    sosAlertEvents.emit('SOS_RESOLVED', { alert: updated });
    return updated;
  }

  /**
   * Cancel an active SOS alert by the resident who triggered it ("I'm Safe").
   */
  async cancelSos(orgId, alertId, actorUserId) {
    const existing = await sosAlertRepository.findById(alertId, orgId);
    if (!existing) throw new HttpError(404, 'SOS alert not found.');
    if (String(existing.triggeredBy) !== String(actorUserId)) {
      throw new HttpError(403, 'Only the resident who triggered this SOS alert can cancel it.');
    }
    if (['RESOLVED', 'CANCELLED'].includes(existing.status)) {
      throw new HttpError(400, `Alert is already ${existing.status}.`);
    }

    const updated = await sosAlertRepository.updateById(alertId, orgId, {
      status: 'CANCELLED',
      resolvedBy: actorUserId,
      resolvedAt: new Date(),
      resolutionNotes: 'Cancelled by resident (Safe)',
    });

    sosAlertEvents.emit('SOS_CANCELLED', { alert: updated });
    return updated;
  }

  /**
   * Get active SOS alerts scoped to user role (Guards/Admins see all; Residents see own + neighbors).
   */
  async getActiveAlerts(orgId, userId, canRespond = false) {
    if (canRespond) {
      return await sosAlertRepository.findActiveByOrg(orgId);
    }
    return await sosAlertRepository.findActiveForResident(orgId, userId);
  }

  /**
   * Get paginated SOS alert history scoped to user role.
   */
  async listAlerts(orgId, userId, { page = 1, limit = 20, status, canRespond = false } = {}) {
    return await sosAlertRepository.findPaginated(orgId, {
      page,
      limit,
      status,
      scopeUserId: canRespond ? null : userId,
    });
  }

  /**
   * Get a single SOS alert by ID, verifying caller is a responder, triggerer, or notified neighbor.
   */
  async getAlertById(orgId, alertId, userId, canRespond = false) {
    const alert = await sosAlertRepository.findById(alertId, orgId);
    if (!alert) throw new HttpError(404, 'SOS alert not found.');

    if (!canRespond) {
      const uid = String(userId);
      const isOwner = String(alert.triggeredBy) === uid;
      const isNeighbor = (alert.notifiedNeighborIds || []).some((nId) => String(nId) === uid);
      if (!isOwner && !isNeighbor) {
        throw new HttpError(403, 'You do not have access to view this SOS alert.');
      }
    }

    return alert;
  }
}

export default new SosAlertService();
