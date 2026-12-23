import mongoose from 'mongoose';
import visitorLogRepository from './visitorLog.repository.js';
import VisitorLog from './visitorLog.model.js';
import VisitorPass from '../visitorPass/visitorPass.model.js';
import visitorPassService from '../visitorPass/visitorPass.service.js';
import visitorLogEvents from './visitorLog.events.js';
import HttpError from '../../utils/httpError.utils.js';
import blacklistService from '../blacklist/blacklist.service.js';
import visitorPassTokenService from '../visitorPassToken/visitorPassToken.service.js';
import orgMembershipService from '../orgMembership/orgMembership.services.js';
import { verifyVisitorFaceToken } from '../../utils/visitorFaceToken.utils.js';
import { withSingleUseFaceNonce } from '../../utils/faceNonce.utils.js';
import { purgeOlderFilesInDir } from '../../utils/uploadCleanup.utils.js';
import {
  assertVisitorPermission,
  assertWalkInResolutionAccess,
  canViewSecurityLogs,
  getActorId,
  isGateOperator,
  isVisitorManager,
} from '../visitorPass/visitorPass.policy.js';

export class VisitorLogService {
  /**
   * Logs entry for a pre-approved visitor pass.
   * Modifies pass status and usages transactionally inside the session.
   * @param {string} passId - The visitor pass ID.
   * @param {string} guardId - The checking-in guard's user ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The created entry log.
   */
  async logPreApprovedEntry(passId, actor, context = {}, session = null) {
    assertVisitorPermission(['gate', 'manager'], actor);
    const guardId = getActorId(actor);
    const clientRequestId = typeof context.clientRequestId === 'string' ? context.clientRequestId.trim().slice(0, 100) : '';
    if (clientRequestId) {
      const already = await VisitorLog.findOne({ orgId: context.orgId, clientRequestId });
      if (already) return already;
    }
    if (context.offline) return this._recordOfflineEntry(passId, guardId, { ...context, clientRequestId }, session);
    const admit = () => this._admitPreApproved(passId, guardId, { ...context, clientRequestId }, session);
    if (!context.faceVerificationToken) return admit();

    const verified = verifyVisitorFaceToken(context.faceVerificationToken, {
      orgId: context.orgId,
      passId,
      guardId,
    });
    return withSingleUseFaceNonce(
      {
        key: `vface:nonce:${verified.nonce}`,
        expiresAtMs: verified.expiresAtMs,
        usedMessage: 'Visitor face verification token has already been used. Please scan again.',
      },
      admit
    );
  }

  /**
   * A check-in the guard made while the gate was offline, sent later by the guard app. The visitor is
   * already inside, so the entry is always recorded at the time it happened. If the server would have
   * refused it (pass revoked, used up or blacklisted in the meantime) the log carries offlineConflict
   * so admins can follow up, instead of the entry being lost.
   */
  async _recordOfflineEntry(passId, guardId, context, session) {
    const now = Date.now();
    const at = context.occurredAt ? new Date(context.occurredAt).getTime() : now;
    // The phone's clock is trusted only within the last 24 hours and never in the future.
    const checkInTime = new Date(Number.isNaN(at) ? now : Math.min(now, Math.max(now - 24 * 3600 * 1000, at)));
    try {
      return await this._admitPreApproved(passId, guardId, { ...context, checkInTime, recordedOffline: true }, session);
    } catch (err) {
      if (!(err instanceof HttpError) || ![400, 403].includes(err.statusCode)) throw err;
      const pass = await VisitorPass.findOne({ _id: passId, orgId: context.orgId });
      if (!pass) throw err;
      const log = await visitorLogRepository.create(
        {
          orgId: pass.orgId,
          passId: pass._id,
          guardId,
          residentId: pass.createdById,
          ...(context.gateName ? { gateName: context.gateName } : {}),
          entryType: 'PRE_APPROVED',
          logStatus: 'INSIDE',
          snapshot: {
            visitorName: pass.visitorDetails?.name,
            idProofNumber: pass.visitorDetails?.idProofNumber,
            vehicleNumber: pass.vehicleDetails?.number,
          },
          checkInTime,
          clientRequestId: context.clientRequestId || undefined,
          recordedOffline: true,
          offlineConflict: String(err.message || 'Entry would have been refused').slice(0, 300),
          actionHistory: [{ action: 'CHECKED_IN', actorId: guardId, ...(context.gateName ? { gateName: context.gateName } : {}), occurredAt: checkInTime }],
        },
        session
      );
      visitorLogEvents.emit('log_created', log);
      return log;
    }
  }

  /**
   * Consumes the pass and records the check-in for an already-authorized gate actor.
   */
  async _admitPreApproved(passId, guardId, context, session) {
    // 1. Verify pass status, dates, times, allowed days, usage limits
    const pass = await visitorPassService.verifyPassForEntry(passId, context.orgId, session);
    if (String(pass.orgId) !== String(context.orgId)) {
      throw new HttpError(404, `Visitor pass with ID ${passId} not found.`);
    }

    // 2. Use pass transactionally (increments usage count, updates status)
    await visitorPassService.usePass(pass, context.orgId, session);

    // 3. Prepare log data
    const logData = {
      orgId: pass.orgId,
      passId: pass._id,
      guardId,
      residentId: pass.createdById,
      ...(context.gateName ? { gateName: context.gateName } : {}),
      entryType: 'PRE_APPROVED',
      logStatus: 'INSIDE',
      snapshot: {
        visitorName: pass.visitorDetails?.name,
        idProofNumber: pass.visitorDetails?.idProofNumber,
        vehicleNumber: pass.vehicleDetails?.number
      },
      checkInTime: context.checkInTime || new Date(),
      ...(context.clientRequestId ? { clientRequestId: context.clientRequestId } : {}),
      ...(context.recordedOffline ? { recordedOffline: true } : {}),
    };
    logData.actionHistory = [{
      action: 'CHECKED_IN',
      actorId: guardId,
      ...(context.gateName ? { gateName: context.gateName } : {}),
      occurredAt: logData.checkInTime,
    }];

    // 4. Create log entry
    const log = await visitorLogRepository.create(logData, session);

    // 5. Emit events
    visitorLogEvents.emit('log_created', log);

    return log;
  }

  /**
   * Initiates a walk-in entry request at the gate, waiting for resident approval.
   * @param {Object} walkInData - Details of the walk-in visitor.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The pending visitor log.
   */
  async initiateWalkInRequest(walkInData, actor, session = null) {
    assertVisitorPermission(['gate', 'manager'], actor);
    const guardId = getActorId(actor);
    if (!walkInData.residentId) {
      throw new HttpError(400, 'A resident host must be selected before a walk-in request can be sent.');
    }
    const residentMembership = await orgMembershipService.getMembership(
      walkInData.residentId,
      walkInData.orgId,
      session
    );
    if (!residentMembership || residentMembership.status !== 'Active') {
      throw new HttpError(400, 'The selected resident is not active in this community.');
    }
    // Check Blacklist before initiating walk-in
    await blacklistService.assertPhoneProvidedIfNameListed(walkInData.orgId, {
      name: walkInData.snapshot?.visitorName,
      phone: walkInData.snapshot?.phone,
    });
    const isBanned = await blacklistService.checkMatch(walkInData.orgId, {
      name: walkInData.snapshot?.visitorName,
      phone: walkInData.snapshot?.phone,
      idProofNumber: walkInData.snapshot?.idProofNumber,
      plate: walkInData.snapshot?.vehicleNumber
    });
    if (isBanned) {
      blacklistService.notifyBlockedAttempt(walkInData.orgId, {
        entry: isBanned,
        visitorName: walkInData.snapshot?.visitorName,
        hostId: walkInData.residentId,
        source: 'walk-in',
      });
      // The stored photo lets the guard confirm who matched before refusing entry.
      throw new HttpError(403, `Visitor is blacklisted: ${isBanned.reason}`, {
        code: 'VISITOR_BLACKLISTED',
        photoUrl: isBanned.photoUrl || null,
      });
    }

    const logData = {
      orgId: walkInData.orgId,
      guardId,
      residentId: walkInData.residentId,
      entryType: 'WALK_IN',
      logStatus: 'PENDING',
      snapshot: {
        visitorName: walkInData.snapshot?.visitorName,
        phone: walkInData.snapshot?.phone,
        idProofNumber: walkInData.snapshot?.idProofNumber,
        vehicleNumber: walkInData.snapshot?.vehicleNumber,
        photoUrl: walkInData.snapshot?.photoUrl || walkInData.photoUrl || undefined
      }
    };
    if (walkInData.gateName) logData.gateName = walkInData.gateName;
    logData.actionHistory = [{
      action: 'REQUESTED',
      actorId: guardId,
      ...(walkInData.gateName ? { gateName: walkInData.gateName } : {}),
      occurredAt: new Date(),
    }];

    const log = await visitorLogRepository.create(logData, session);
    visitorLogEvents.emit('walk_in_pending', log);
    return log;
  }

  /**
   * Resident resolves a pending walk-in check-in request (APPROVE or REJECT).
   * @param {string} logId - The visitor log ID.
   * @param {'APPROVE'|'REJECT'} action - The resident action.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The resolved visitor log.
   */
  async resolveWalkInRequest(logId, action, actor, session = null) {
    const log = await visitorLogRepository.findById(logId, session);
    if (!log) {
      throw new HttpError(404, `Visitor log with ID ${logId} not found.`);
    }

    if (String(log.orgId) !== String(actor?.orgId)) {
      throw new HttpError(404, `Visitor log with ID ${logId} not found.`);
    }
    if (log.logStatus !== 'PENDING') {
      throw new HttpError(400, `Visitor log with ID ${logId} is already resolved or not pending.`);
    }
    assertWalkInResolutionAccess(log, actor);

    let updateData = {};
    let recordedAction = 'REJECTED';

    if (action === 'APPROVE') {
      updateData = {
        logStatus: 'INSIDE',
        checkInTime: new Date()
      };
      recordedAction = 'APPROVED';
    } else if (action === 'REJECT') {
      updateData = {
        logStatus: 'REJECTED'
      };
      recordedAction = 'REJECTED';
    } else if (action === 'LEAVE_AT_GATE') {
      updateData = {
        logStatus: 'LEFT_AT_GATE',
        checkInTime: new Date()
      };
      recordedAction = 'LEFT_AT_GATE';
    } else {
      throw new HttpError(400, `Invalid action "${action}". Must be "APPROVE", "REJECT", or "LEAVE_AT_GATE".`);
    }

    const updatedLog = await visitorLogRepository.update(logId, {
      $set: updateData,
      $push: {
        actionHistory: {
          action: recordedAction,
          actorId: getActorId(actor),
          occurredAt: new Date(),
        },
      },
    }, session);
    visitorLogEvents.emit('walk_in_resolved', updatedLog);
    return updatedLog;
  }

  /**
   * Record checkout for a visitor.
   * @param {string} logIdOrPassId - The visitor log ID or visitor pass ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The checked out log.
   */
  async checkout(logIdOrPassId, actor, context = {}, session = null) {
    assertVisitorPermission(['gate', 'manager'], actor);
    let log = await visitorLogRepository.findById(logIdOrPassId, session);
    
    // If log not found by ID, it might be a pass ID from the admin screens, so check for active logs matching this passId
    if (!log) {
      log = await visitorLogRepository.findActiveLogByPassId(logIdOrPassId, session);
    }

    if (!log) {
      try {
        await visitorPassService.getPassById(logIdOrPassId, context.orgId);
      } catch (err) {
        // Ignore pass fetch errors and throw standard log not found error below
      }
      throw new HttpError(404, `Visitor log with ID ${logIdOrPassId} not found.`);
    }

    if (String(log.orgId) !== String(context.orgId)) {
      throw new HttpError(404, `Visitor log with ID ${logIdOrPassId} not found.`);
    }
    if (log.logStatus !== 'INSIDE') {
      throw new HttpError(400, `Visitor log with ID ${log._id} status is not INSIDE.`);
    }

    const updatedLog = await visitorLogRepository.updateLogForCheckout(
      log._id,
      new Date(),
      getActorId(actor),
      { gateName: context.gateName, reason: context.reason },
      session
    );
    
    // Update pass status to EXPIRED upon check-out if usage limit reached and no other visitors remain inside
    if (updatedLog.passId) {
      try {
        const pass = await visitorPassService.getPassById(updatedLog.passId, log.orgId, session);
        if (pass && (pass.status === 'ACTIVE' || pass.status === 'PENDING')) {
          const logsInside = await visitorLogRepository.findActiveLogsInside(log.orgId, null, session);
          const anyoneLeft = logsInside.some(l => 
            l.passId?.toString() === pass._id?.toString() && 
            l._id?.toString() !== log._id.toString()
          );
          if (!anyoneLeft && (pass.usageLimit?.currentUses >= pass.usageLimit?.maxUses)) {
            await visitorPassService.updatePassStatus(pass._id, 'EXPIRED', log.orgId, session, { actorId: getActorId(actor) });
            await visitorPassTokenService.deleteTokenByPassId(pass._id, session, log.orgId);
          }
        }
      } catch (err) {
        console.error('Failed to update pass status on checkout:', err);
      }
    }

    visitorLogEvents.emit('log_checked_out', updatedLog);
    return updatedLog;
  }

  /**
   * Fetch active logs for visitors currently inside the premises.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object[]>}
   */
  async getActiveLogsInside(orgId, actor, session = null) {
    assertVisitorPermission(['resident', 'gate', 'manager', 'security_logs'], actor);
    const residentId = canViewSecurityLogs(actor) ? null : getActorId(actor);
    return visitorLogRepository.findActiveLogsInside(orgId, residentId, session);
  }

  /**
   * Look up an open INSIDE log for a specific visitor pass within an organization.
   */
  async findActiveLogForPass(orgId, passId, session = null) {
    const log = await visitorLogRepository.findActiveLogByPassId(passId, session);
    if (!log || String(log.orgId) !== String(orgId) || log.logStatus !== 'INSIDE') {
      return null;
    }
    return log;
  }

  /**
   * Fetch pending walk-in log approvals.
   * @param {string} orgId - The organization ID.
   * @param {string|null} residentId - Optional resident ID to filter by.
   * @returns {Promise<Object[]>}
   */
  /**
   * Walk-in requests raised since `since`, in every status, for the gate's walk-in board.
   * @param {string} orgId - The organization ID.
   * @param {Object} actor - The requesting user.
   * @param {Date} since - Lower bound on request time.
   * @returns {Promise<Object[]>}
   */
  async getWalkInBoard(orgId, actor, since) {
    assertVisitorPermission(['gate', 'manager', 'security_logs'], actor);
    return await visitorLogRepository.findPendingApprovals({
      orgId,
      entryType: 'WALK_IN',
      createdAt: { $gte: since },
    });
  }

  async getPendingApprovals(orgId, actor) {
    assertVisitorPermission(['resident', 'gate', 'manager', 'security_logs'], actor);
    const isMongoId = mongoose.isValidObjectId(orgId);
    const orgQuery = isMongoId
      ? { $or: [{ orgId: new mongoose.Types.ObjectId(orgId) }, { orgId: String(orgId) }] }
      : { orgId: String(orgId) };

    const query = {
      ...orgQuery,
      logStatus: 'PENDING'
    };

    if (!canViewSecurityLogs(actor)) {
      const residentId = getActorId(actor);
      if (residentId) {
        const isResMongoId = mongoose.isValidObjectId(residentId);
        const resConditions = isResMongoId
          ? [{ residentId: new mongoose.Types.ObjectId(residentId) }, { residentId: String(residentId) }]
          : [{ residentId: String(residentId) }];

        if (query.$or) {
          query.$and = [{ $or: query.$or }, { $or: resConditions }];
          delete query.$or;
        } else {
          query.$or = resConditions;
        }
      }
    }

    return await visitorLogRepository.findPendingApprovals(query);
  }

  /**
   * Fetch paginated visitor logs history in an organization.
   * @param {string} orgId - The organization ID.
   * @param {number} skip - Number of items to skip.
   * @param {number} limit - Number of items to return.
   * @param {Object} [filters={}] - Optional filters.
   * @param {import('mongoose').ClientSession} [session=null] - Optional Mongoose session.
   * @returns {Promise<{ data: Object[], totalRecords: number }>}
   */
  async getHistoryLogs(orgId, skip, limit, filters = {}, actor, session = null) {
    assertVisitorPermission(['resident', 'gate', 'manager', 'security_logs'], actor);
    const scopedFilters = { ...filters };
    if (!canViewSecurityLogs(actor)) {
      scopedFilters.residentId = getActorId(actor);
    }
    return visitorLogRepository.findHistoryLogsByOrg(orgId, skip, limit, scopedFilters, session);
  }

  /**
   * Gate timeline of one pass: every entry log for it with its step-by-step history
   * (requested -> approved -> checked in -> checked out). Residents only see their own passes.
   */
  async getPassTimeline(orgId, passId, actor) {
    assertVisitorPermission(['resident', 'gate', 'manager', 'security_logs'], actor);
    if (!mongoose.Types.ObjectId.isValid(passId)) throw new HttpError(400, 'Invalid pass id.');
    const filter = { orgId, passId };
    if (!canViewSecurityLogs(actor)) {
      filter.residentId = getActorId(actor);
    }
    const logs = await VisitorLog.find(filter)
      .sort({ createdAt: 1 })
      .limit(50)
      .select('entryType logStatus gateName checkInTime checkOutTime actionHistory createdAt snapshot.visitorName')
      .lean();
    return logs.map((log) => ({
      id: String(log._id),
      entryType: log.entryType,
      logStatus: log.logStatus,
      gateName: log.gateName || null,
      visitorName: log.snapshot?.visitorName || null,
      checkInTime: log.checkInTime || null,
      checkOutTime: log.checkOutTime || null,
      steps: (log.actionHistory || []).map((a) => ({
        action: a.action,
        gateName: a.gateName || null,
        reason: a.reason || null,
        occurredAt: a.occurredAt,
      })),
    }));
  }

  /**
   * Purges visitor logs older than the specified cutoff date (defaults to 30 days ago)
   * and deletes expired visitor photos from uploads/visitors/ unless still referenced by Blacklist.
   * @param {Date} [cutoffDate]
   */
  async purgeExpiredLogs(cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    const dbResult = await visitorLogRepository.purgeExpiredLogs(cutoffDate);
    const { deletedCount: filesDeleted } = await purgeOlderFilesInDir(
      'uploads/visitors',
      cutoffDate,
      async (filename) => await blacklistService.isPhotoReferenced(`/uploads/visitors/${filename}`)
    );
    return {
      deletedCount: dbResult?.deletedCount || 0,
      filesDeleted,
    };
  }

  /**
   * Ensures the 30-day MongoDB TTL index exists on VisitorLog.
   */
  async ensureRetentionPolicy() {
    await visitorLogRepository.ensureTTLIndex();
  }
}

export default new VisitorLogService();
