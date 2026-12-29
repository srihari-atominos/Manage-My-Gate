import { buildWalkInDetails, earnsPass, passFrom } from './visitorLog.walkInDetails.js';
import crypto from 'crypto';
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
import villaService from '../villa/villa.services.js';
import { getWalkInSettings } from './visitorLog.walkInSettings.js';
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

/** The host gets this long to answer before the guard may ask again. The guard app counts down the same time. */
const ASK_AGAIN_AFTER_MS = 30 * 1000;
const ASK_AGAIN_WITHIN_MS = 24 * 60 * 60 * 1000;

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
            idProofType: pass.visitorDetails?.idProofType,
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
        idProofType: pass.visitorDetails?.idProofType,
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
   * Resolves and deduplicates walk-in destinations against community settings.
   * For each villa without an explicit residentId, picks the primary resident
   * (falling back to the first active occupant).
   */
  async _resolveWalkInDestinations(walkInData, settings, session = null) {
    const rawList =
      Array.isArray(walkInData.destinations) && walkInData.destinations.length > 0
        ? walkInData.destinations
        : walkInData.residentId || walkInData.villaId
        ? [{ villaId: walkInData.villaId, residentId: walkInData.residentId }]
        : [];

    if (rawList.length === 0) {
      throw new HttpError(400, 'At least one destination villa or resident host must be selected.');
    }

    // Deduplicate before enforcing cap so accidental double taps don't waste quota or spam users.
    const seen = new Set();
    const uniqueRaw = [];
    for (const item of rawList) {
      const vId = item?.villaId ? String(item.villaId) : '';
      const rId = item?.residentId ? String(item.residentId) : '';
      if (!vId && !rId) continue;
      const key = vId ? (rId ? `${vId}:${rId}` : vId) : `res:${rId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueRaw.push({ villaId: vId || null, residentId: rId || null });
    }

    if (uniqueRaw.length === 0) {
      throw new HttpError(400, 'At least one destination villa or resident host must be selected.');
    }

    if (uniqueRaw.length > settings.maxDestinations) {
      throw new HttpError(
        400,
        `Maximum ${settings.maxDestinations} villa destination${settings.maxDestinations === 1 ? '' : 's'} allowed per walk-in request.`
      );
    }

    const resolved = [];
    for (const dest of uniqueRaw) {
      let villaLabel = '';
      let villaObj = null;

      if (dest.villaId) {
        const { villa, residents } = await villaService.getVillaDetailsWithResidents(
          dest.villaId,
          walkInData.orgId,
          session
        );
        villaObj = villa;
        const unit = villa.unitNumber ? `Villa ${villa.unitNumber}` : 'Villa';
        const block = villa.blockOrBuilding ? ` (${villa.blockOrBuilding})` : '';
        villaLabel = `${unit}${block}`;

        if (dest.residentId) {
          const membership = await orgMembershipService.getMembership(
            dest.residentId,
            walkInData.orgId,
            session
          );
          if (!membership || membership.status !== 'Active') {
            throw new HttpError(400, `The selected resident for ${villaLabel} is not active in this community.`);
          }
          resolved.push({
            villaId: villa._id,
            residentId: dest.residentId,
            villaLabel,
          });
          continue;
        }

        // No specific resident selected: notify the primary resident (or first active occupant).
        const candidateIds = [];
        const primaryId = villa.primaryResidentId ? String(villa.primaryResidentId) : null;
        if (primaryId) candidateIds.push(primaryId);
        for (const r of residents || []) {
          if (r?.id && !candidateIds.includes(String(r.id))) {
            candidateIds.push(String(r.id));
          }
        }

        let resolvedResidentId = null;
        for (const candidateId of candidateIds) {
          const membership = await orgMembershipService.getMembership(
            candidateId,
            walkInData.orgId,
            session
          );
          if (membership && membership.status === 'Active') {
            resolvedResidentId = candidateId;
            break;
          }
        }

        if (!resolvedResidentId) {
          throw new HttpError(400, `${villaLabel} has no active resident host to notify.`);
        }

        resolved.push({
          villaId: villa._id,
          residentId: resolvedResidentId,
          villaLabel,
        });
      } else {
        const membership = await orgMembershipService.getMembership(
          dest.residentId,
          walkInData.orgId,
          session
        );
        if (!membership || membership.status !== 'Active') {
          throw new HttpError(400, 'The selected resident is not active in this community.');
        }
        resolved.push({
          villaId: membership.villaId || villaObj?._id || null,
          residentId: dest.residentId,
          villaLabel: '',
        });
      }
    }

    return resolved;
  }

  /** Stops a walk-in when the visitor is on the community's blacklist, and tells the managers. */
  async _refuseBlacklisted(orgId, snapshot, hostId) {
    await blacklistService.assertPhoneProvidedIfNameListed(orgId, {
      name: snapshot?.visitorName,
      phone: snapshot?.phone,
    });
    const isBanned = await blacklistService.checkMatch(orgId, {
      name: snapshot?.visitorName,
      phone: snapshot?.phone,
      idProofNumber: snapshot?.idProofNumber,
      plate: snapshot?.vehicleNumber
    });
    if (isBanned) {
      blacklistService.notifyBlockedAttempt(orgId, {
        entry: isBanned,
        visitorName: snapshot?.visitorName,
        hostId: hostId,
        source: 'walk-in',
      });
      // The stored photo lets the guard confirm who matched before refusing entry.
      throw new HttpError(403, `Visitor is blacklisted: ${isBanned.reason}`, {
        code: 'VISITOR_BLACKLISTED',
        photoUrl: isBanned.photoUrl || null,
      });
    }
  }

  /**
   * Initiates a walk-in entry request at the gate (single or multi-villa batch),
   * waiting for resident approval per destination.
   * @param {Object} walkInData - Details of the walk-in visitor.
   * @param {Object} actor - The guard/admin initiating the request.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} Single log for 1 destination, or { batchId, count, logs } for multi-villa.
   */
  async initiateWalkInRequest(walkInData, actor, session = null) {
    assertVisitorPermission(['gate', 'manager'], actor);
    const guardId = getActorId(actor);
    const settings = await getWalkInSettings(walkInData.orgId, session);
    const destinations = await this._resolveWalkInDestinations(walkInData, settings, session);
    const walkIn = await buildWalkInDetails(walkInData.walkIn, { orgId: walkInData.orgId, guardId });

    // Single blacklist check before creating any logs or sending any notifications
    await this._refuseBlacklisted(walkInData.orgId, walkInData.snapshot, destinations[0]?.residentId);

    const batchId = destinations.length > 1 ? crypto.randomUUID() : undefined;
    const ownsSession = !session;
    const txSession = session || (await mongoose.startSession());
    const createdLogs = [];

    try {
      if (ownsSession) txSession.startTransaction();

      for (const dest of destinations) {
        const logData = {
          orgId: walkInData.orgId,
          guardId,
          residentId: dest.residentId,
          villaId: dest.villaId || null,
          ...(batchId ? { batchId } : {}),
          entryType: 'WALK_IN',
          logStatus: 'PENDING',
          snapshot: {
            visitorName: walkInData.snapshot?.visitorName,
            phone: walkInData.snapshot?.phone,
            idProofType: walkInData.snapshot?.idProofType,
            idProofNumber: walkInData.snapshot?.idProofNumber,
            vehicleNumber: walkInData.snapshot?.vehicleNumber,
            vehicleType: walkInData.snapshot?.vehicleType,
            purpose: walkInData.snapshot?.purpose,
            photoUrl: walkInData.snapshot?.photoUrl || walkInData.photoUrl || undefined
          },
          ...(walkIn ? { walkIn } : {}),
          actionHistory: [{
            action: 'REQUESTED',
            actorId: guardId,
            ...(walkInData.gateName ? { gateName: walkInData.gateName } : {}),
            occurredAt: new Date(),
          }],
        };
        if (walkInData.gateName) logData.gateName = walkInData.gateName;
        const created = await visitorLogRepository.create(logData, txSession);
        createdLogs.push({ log: created, villaLabel: dest.villaLabel });
      }

      if (ownsSession) await txSession.commitTransaction();
    } catch (error) {
      if (ownsSession && txSession.inTransaction()) {
        await txSession.abortTransaction();
      }
      throw error;
    } finally {
      if (ownsSession) await txSession.endSession();
    }

    // Emit events strictly after commit so notifications never fire for rolled-back writes.
    for (const { log, villaLabel } of createdLogs) {
      const payload = log.toObject ? log.toObject() : { ...log };
      if (villaLabel) payload.villaLabel = villaLabel;
      visitorLogEvents.emit('walk_in_pending', payload);
    }

    if (createdLogs.length === 1) {
      return createdLogs[0].log;
    }
    return {
      batchId,
      count: createdLogs.length,
      logs: createdLogs.map((entry) => entry.log),
    };
  }

  /**
   * Asks the host again about a walk-in they have not answered, or have denied.
   * @param {string} logId - The visitor log ID.
   * @param {Object} actor - The guard asking.
   * @returns {Promise<Object>} The log, waiting for an answer again.
   */
  async askAgain(logId, actor) {
    assertVisitorPermission(['gate', 'manager'], actor);
    const log = mongoose.isValidObjectId(logId) ? await visitorLogRepository.findById(logId) : null;
    if (!log || String(log.orgId) !== String(actor?.orgId) || log.entryType !== 'WALK_IN') {
      throw new HttpError(404, 'Walk-in request not found.');
    }
    if (!['PENDING', 'REJECTED'].includes(log.logStatus)) {
      throw new HttpError(409, 'This request was already approved.');
    }
    const now = Date.now();
    if (now - new Date(log.createdAt).getTime() > ASK_AGAIN_WITHIN_MS) {
      throw new HttpError(400, 'This request is too old. Send a new one.');
    }
    const wait = new Date(log.lastAskedAt || log.createdAt).getTime() + ASK_AGAIN_AFTER_MS - now;
    if (wait > 0) {
      throw new HttpError(429, `Wait ${Math.ceil(wait / 1000)} seconds before asking again.`);
    }
    await this._refuseBlacklisted(log.orgId, log.snapshot, log.residentId);

    const asked = await visitorLogRepository.askAgainAtomic(logId, log.orgId, {
      askedBefore: new Date(now - ASK_AGAIN_AFTER_MS),
      actionEntry: { action: 'ASKED_AGAIN', actorId: getActorId(actor), occurredAt: new Date(now) },
    });
    if (!asked) throw new HttpError(409, 'This request has just changed. Refresh and try again.');
    visitorLogEvents.emit('walk_in_pending', asked.toObject ? asked.toObject() : asked);
    return asked;
  }

  /**
   * Resident or manager resolves a pending walk-in check-in request atomically (first-click wins).
   * @param {string} logId - The visitor log ID.
   * @param {'APPROVE'|'REJECT'|'LEAVE_AT_GATE'} action - The resolution action.
   * @param {Object} actor - The resolving user.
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

    const actorId = getActorId(actor);
    const now = new Date();
    let updateData = {};
    let recordedAction = 'REJECTED';
    const newPassId = action === 'APPROVE' && earnsPass(log, now) ? new mongoose.Types.ObjectId() : null;

    if (action === 'APPROVE') {
      updateData = {
        logStatus: 'INSIDE',
        checkInTime: now,
        resolvedById: actorId,
        ...(newPassId ? { passId: newPassId } : {}),
      };
      recordedAction = 'APPROVED';
    } else if (action === 'REJECT') {
      updateData = {
        logStatus: 'REJECTED',
        resolvedById: actorId,
      };
      recordedAction = 'REJECTED';
    } else if (action === 'LEAVE_AT_GATE') {
      updateData = {
        logStatus: 'LEFT_AT_GATE',
        checkInTime: now,
        resolvedById: actorId,
      };
      recordedAction = 'LEFT_AT_GATE';
    } else {
      throw new HttpError(400, `Invalid action "${action}". Must be "APPROVE", "REJECT", or "LEAVE_AT_GATE".`);
    }

    const resolve = async (activeSession) => {
      const resolved = await visitorLogRepository.resolvePendingAtomic(
        logId,
        log.orgId,
        updateData,
        {
          action: recordedAction,
          actorId,
          occurredAt: now,
        },
        activeSession
      );
      if (!resolved) {
        throw new HttpError(400, `Visitor log with ID ${logId} is already resolved or not pending.`);
      }
      if (newPassId) {
        await visitorPassService.createPass(passFrom(log, resolved.villaId, newPassId, now), activeSession);
        // This approval is already the first entry.
        await visitorPassService.usePass({ _id: newPassId, orgId: log.orgId }, log.orgId, activeSession);
      }
      return resolved;
    };

    let updatedLog;
    if (newPassId && !session) {
      // Together or not at all: nobody is let in on a pass that was never made.
      const ownSession = await mongoose.startSession();
      try {
        await ownSession.withTransaction(async () => {
          updatedLog = await resolve(ownSession);
        });
      } finally {
        await ownSession.endSession();
      }
    } else {
      updatedLog = await resolve(session);
    }
    visitorLogEvents.emit('walk_in_resolved', updatedLog);
    return updatedLog;
  }

  /**
   * Check out all INSIDE logs belonging to a multi-villa walk-in batch in one transaction.
   */
  async checkoutBatch(batchId, actor, context = {}, session = null) {
    assertVisitorPermission(['gate', 'manager'], actor);
    if (!batchId || typeof batchId !== 'string') {
      throw new HttpError(400, 'Batch ID is required.');
    }

    const ownsSession = !session;
    const txSession = session || (await mongoose.startSession());
    const updatedLogs = [];

    try {
      if (ownsSession) txSession.startTransaction();

      const activeLogs = await visitorLogRepository.findActiveLogsByBatchId(
        context.orgId,
        batchId,
        txSession
      );
      if (activeLogs.length === 0) {
        throw new HttpError(404, 'No active visitors found inside for this batch.');
      }

      const now = new Date();
      const actorId = getActorId(actor);
      for (const log of activeLogs) {
        const updated = await visitorLogRepository.updateLogForCheckout(
          log._id,
          now,
          actorId,
          { gateName: context.gateName, reason: context.reason },
          txSession
        );
        if (updated) updatedLogs.push(updated);
      }

      if (ownsSession) await txSession.commitTransaction();
    } catch (error) {
      if (ownsSession && txSession.inTransaction()) {
        await txSession.abortTransaction();
      }
      throw error;
    } finally {
      if (ownsSession) await txSession.endSession();
    }

    for (const updatedLog of updatedLogs) {
      visitorLogEvents.emit('log_checked_out', updatedLog);
    }

    return {
      batchId,
      checkedOutCount: updatedLogs.length,
      logs: updatedLogs,
    };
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
