import visitorPassRepository from './visitorPass.repository.js';
import visitorPassEvents from './visitorPass.events.js';
import HttpError from '../../utils/httpError.utils.js';
import blacklistService from '../blacklist/blacklist.service.js';
import visitorPassTokenService from '../visitorPassToken/visitorPassToken.service.js';
import { getPassEntryFailure } from './visitorPass.time.js';

export class VisitorPassService {
  /**
   * Create a new VisitorPass.
   * @param {Object} passData - The visitor pass details.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The created pass document.
   */
  async createPass(passData, session) {
    await blacklistService.assertPhoneProvidedIfNameListed(passData.orgId, {
      name: passData.visitorDetails?.name,
      phone: passData.visitorDetails?.phone,
    });
    const blacklistedVisitor = await blacklistService.checkMatch(passData.orgId, {
      name: passData.visitorDetails?.name,
      phone: passData.visitorDetails?.phone,
      idProofNumber: passData.visitorDetails?.idProofNumber,
      plate: passData.vehicleDetails?.number,
    });
    if (blacklistedVisitor) {
      blacklistService.notifyBlockedAttempt(passData.orgId, {
        entry: blacklistedVisitor,
        visitorName: passData.visitorDetails?.name,
        hostId: passData.createdById,
        source: 'pass creation',
      });
      throw new HttpError(403, 'This visitor cannot receive a pass because they are on the visitor blacklist.');
    }

    if (Array.isArray(passData.groupGuests) && passData.groupGuests.length > 0) {
      for (const guest of passData.groupGuests) {
        if (!guest?.idProofNumber && !guest?.phone) continue;
        const blacklistedGuest = await blacklistService.checkMatch(passData.orgId, {
          name: guest.name,
          phone: guest.phone,
          idProofNumber: guest.idProofNumber,
        });
        if (blacklistedGuest) {
          blacklistService.notifyBlockedAttempt(passData.orgId, {
            entry: blacklistedGuest,
            visitorName: guest.name || passData.visitorDetails?.name,
            hostId: passData.createdById,
            source: 'group pass creation',
          });
          throw new HttpError(403, `Guest ${guest.name || ''} cannot receive a pass because they are on the visitor blacklist.`);
        }
      }
    }

    if (Array.isArray(passData.targetDestinations) && passData.targetDestinations.length > 0) {
      const seenDest = new Set();
      const normalizedDestinations = [];
      for (const dest of passData.targetDestinations) {
        const vId = dest?.villaId ? String(dest.villaId).trim() : '';
        const rId = dest?.residentId ? String(dest.residentId).trim() : '';
        if (!vId && !rId) continue;
        const key = `${vId}:${rId}`;
        if (seenDest.has(key)) continue;
        seenDest.add(key);
        normalizedDestinations.push({
          ...(vId ? { villaId: vId } : {}),
          ...(dest?.villaLabel ? { villaLabel: String(dest.villaLabel).trim() } : {}),
          ...(rId ? { residentId: rId } : {}),
          ...(dest?.residentName ? { residentName: String(dest.residentName).trim() } : {}),
        });
      }
      passData.targetDestinations = normalizedDestinations;
      if (!passData.villaId && normalizedDestinations[0]?.villaId) {
        passData.villaId = normalizedDestinations[0].villaId;
      }
    }

    if (passData.vehicleDetails?.arrivalMode === 'BY_WALK') {
      passData.vehicleDetails = {
        ...passData.vehicleDetails,
        arrivalMode: 'BY_WALK',
        vehicleType: 'BY_WALK',
        number: undefined,
      };
    } else if (passData.vehicleDetails?.arrivalMode === 'VEHICLE') {
      passData.vehicleDetails = {
        ...passData.vehicleDetails,
        arrivalMode: 'VEHICLE',
        vehicleType: passData.vehicleDetails.vehicleType || 'VEHICLE',
      };
    }

    if (passData && passData.validity) {
      if (passData.validity.startDate) {
        const start = new Date(passData.validity.startDate);
        start.setHours(0, 0, 0, 0);
        passData.validity.startDate = start;
      }
      if (passData.validity.endDate) {
        const end = new Date(passData.validity.endDate);
        // Preserve intraday expiration times if explicit time was passed (e.g. 30-min or 1-hr passes)
        if (end.getHours() === 0 && end.getMinutes() === 0 && end.getSeconds() === 0) {
          end.setHours(23, 59, 59, 999);
        }
        passData.validity.endDate = end;
      }
    }
    const pass = await visitorPassRepository.create(passData, session);
    const shortKey = await visitorPassTokenService.generateToken(pass.orgId, pass._id, pass.validity.endDate, session);
    
    const passObj = pass.toObject ? pass.toObject() : pass;
    passObj.shortKey = shortKey;

    visitorPassEvents.emit('pass_created', passObj);
    return passObj;
  }

  /**
   * Find a VisitorPass by unique client reference (idempotency key).
   * @param {string} orgId
   * @param {string} createdById
   * @param {string} clientReference
   * @param {import('mongoose').ClientSession} [session]
   * @returns {Promise<Object|null>}
   */
  async getPassByClientReference(orgId, createdById, clientReference, session = null) {
    return await visitorPassRepository.findByClientReference(orgId, createdById, clientReference, session);
  }

  /**
   * Revoke an active or pending VisitorPass.
   * @param {string} passId - The ID of the pass to revoke.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @param {Object} [metadata] - actorId and reason for the history; canManagePasses when the caller has
   *   already verified that the actor may manage other people's passes.
   * @returns {Promise<Object>} The revoked pass document.
   */
  async revokePass(passId, orgId = null, session = null, metadata = {}) {
    let actualOrgId = orgId;
    let actualSession = session;
    let actualMetadata = metadata;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || orgId?.inTransaction)) {
      actualSession = orgId;
      actualOrgId = null;
      actualMetadata = session || {};
    }
    if (!actualOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const pass = await visitorPassRepository.findById(passId, actualOrgId, actualSession);
    if (!pass || String(pass.orgId) !== String(actualOrgId)) {
      throw new HttpError(404, `Visitor pass with ID ${passId} not found.`);
    }

    if (pass.status === 'REVOKED' || pass.status === 'EXPIRED') {
      throw new HttpError(400, `Visitor pass is already ${pass.status.toLowerCase()}.`);
    }

    if (actualMetadata?.actorId) {
      const isCreator = String(pass.createdById?._id || pass.createdById) === String(actualMetadata.actorId);
      const isManager = actualMetadata.canManagePasses === true || (actualMetadata.actor
        ? (actualMetadata.actor.role === 'Community Admin' || actualMetadata.actor.role === 'Super Admin' || actualMetadata.actor.role === 'admin')
        : ['Community Admin', 'admin', 'Super Admin'].includes(actualMetadata.role));
      if (!isCreator && !isManager) {
        throw new HttpError(403, 'Forbidden. This visitor pass belongs to another resident.');
      }
    }

    const updatedPass = await visitorPassRepository.updateStatus(
      passId,
      actualOrgId,
      'REVOKED',
      actualSession,
      { $nin: ['REVOKED', 'EXPIRED'] },
      {
        fromStatus: pass.status,
        toStatus: 'REVOKED',
        ...(actualMetadata?.actorId ? { actorId: actualMetadata.actorId } : {}),
        ...(actualMetadata?.reason ? { reason: actualMetadata.reason } : {}),
        occurredAt: new Date(),
      }
    );

    if (!updatedPass) {
      const current = await visitorPassRepository.findById(passId, actualOrgId, actualSession);
      if (current && current.status === 'REVOKED') {
        return current;
      }
      throw new HttpError(400, 'Visitor pass is already revoked or expired.');
    }

    await visitorPassTokenService.deleteTokenByPassId(passId, actualSession, actualOrgId);

    visitorPassEvents.emit('pass_revoked', updatedPass);
    return updatedPass;
  }

  /**
   * Verify if a pass is valid for entry.
   * @param {string} passId - The ID of the pass to verify.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The verified pass document if valid.
   */
  async verifyPassForEntry(passId, orgId = null, session = null) {
    let actualOrgId = orgId;
    let actualSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || orgId?.inTransaction)) {
      actualSession = orgId;
      actualOrgId = null;
    }
    if (!actualOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const pass = await visitorPassRepository.findById(passId, actualOrgId, actualSession);
    if (!pass || String(pass.orgId) !== String(actualOrgId)) {
      throw new HttpError(404, `Visitor pass with ID ${passId} not found.`);
    }

    const now = new Date();
    const failure = getPassEntryFailure(pass, now);
    if (failure) throw new HttpError(400, failure);

    // 6. Check Blacklist Banned Profile
    const isBanned = await blacklistService.checkMatch(pass.orgId, {
      name: pass.visitorDetails?.name,
      phone: pass.visitorDetails?.phone,
      idProofNumber: pass.visitorDetails?.idProofNumber,
      plate: pass.vehicleDetails?.number
    });
    if (isBanned) {
      blacklistService.notifyBlockedAttempt(pass.orgId, {
        entry: isBanned,
        visitorName: pass.visitorDetails?.name,
        hostId: pass.createdById,
        source: 'gate entry',
      });
      throw new HttpError(403, `Visitor is blacklisted: ${isBanned.reason}`);
    }

    return pass;
  }

  /**
   * Record pass usage (increments uses, transitions status from PENDING to ACTIVE, and to EXPIRED if limit reached).
   * @param {string|Object} pass - Pass ID or pass document.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The updated pass document.
   */
  async usePass(pass, orgId = null, session = null) {
    let actualOrgId = orgId;
    let actualSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || orgId?.inTransaction)) {
      actualSession = orgId;
      actualOrgId = null;
    }
    if (!actualOrgId) {
      throw new HttpError(400, 'orgId is required');
    }

    const passDoc = typeof pass === 'string'
      ? await this.verifyPassForEntry(pass, actualOrgId, actualSession)
      : pass;

    if (passDoc.orgId && String(passDoc.orgId) !== String(actualOrgId)) {
      throw new HttpError(403, 'Forbidden. Pass belongs to a different organization.');
    }

    const updated = await visitorPassRepository.consumeForEntry(passDoc._id, actualOrgId, actualSession);
    if (!updated) {
      throw new HttpError(409, 'Visitor pass was already used, revoked, or changed by another gate action.');
    }

    visitorPassEvents.emit('pass_updated', updated);
    return updated;
  }

  /**
   * Get a pass by its ID (read-only, does not perform gate validations).
   * @param {string} id - The pass ID.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The pass document.
   */
  async getPassById(id, orgId = null, session = null) {
    let actualOrgId = orgId;
    let actualSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || orgId?.inTransaction)) {
      actualSession = orgId;
      actualOrgId = null;
    }
    if (!actualOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const pass = await visitorPassRepository.findByIdWithParties(id, actualOrgId, actualSession);
    if (!pass || String(pass.orgId) !== String(actualOrgId)) {
      throw new HttpError(404, `Visitor pass with ID ${id} not found.`);
    }
    const passObj = pass.toObject ? pass.toObject() : pass;
    passObj.shortKey = await visitorPassTokenService.getShortKeyByPassId(pass._id, actualSession);
    return passObj;
  }

  /**
   * Get paginated active/pending passes in an organization with multi-filter support.
   * @param {string} orgId - The organization ID.
   * @param {Object|number} optionsOrSkip - Query options or skip.
   * @param {number} [limit=10] - Limit.
   * @param {string[]} [statuses] - Statuses to query.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<{ data: Object[], totalRecords: number }>}
   */
  async getActivePasses(orgId, optionsOrSkip = {}, limit = 10, statuses = ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'], session = null) {
    const opts =
      typeof optionsOrSkip === 'object' && !Array.isArray(optionsOrSkip)
        ? optionsOrSkip
        : { skip: optionsOrSkip, limit, statuses };

    // Passes never used before their validity ended would otherwise stay PENDING ("upcoming") forever.
    await visitorPassRepository.expireEndedPasses(orgId, new Date(), session);
    const result = await visitorPassRepository.findActivePassesByOrg(orgId, opts, session);
    if (result && result.data) {
      const mapped = [];
      for (const pass of result.data) {
        const passObj = pass.toObject ? pass.toObject() : pass;
        passObj.shortKey = await visitorPassTokenService.getShortKeyByPassId(passObj._id, session);
        mapped.push(passObj);
      }
      result.data = mapped;
    }
    return result;
  }

  /**
   * Update a pass status.
   * @param {string} id - The pass ID.
   * @param {string} status - The new status.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object|null>}
   */
  async updatePassStatus(id, status, orgId = null, session = null, metadata = {}) {
    let actualOrgId = orgId;
    let actualSession = session;
    let actualMetadata = metadata;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || orgId?.inTransaction)) {
      actualSession = orgId;
      actualOrgId = null;
      actualMetadata = session || {};
    }
    if (!actualOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const existing = await visitorPassRepository.findById(id, actualOrgId, actualSession);
    if (!existing || String(existing.orgId) !== String(actualOrgId)) {
      throw new HttpError(404, `Visitor pass with ID ${id} not found.`);
    }
    const historyItem = {
      fromStatus: existing.status,
      toStatus: status,
      ...(actualMetadata.actorId ? { actorId: actualMetadata.actorId } : {}),
      ...(actualMetadata.reason ? { reason: actualMetadata.reason } : {}),
      occurredAt: new Date(),
    };
    const updated = await visitorPassRepository.update(id, actualOrgId, {
      $set: { status },
      $push: { statusHistory: historyItem },
    }, actualSession);
    if (!updated) {
      throw new HttpError(404, `Visitor pass with ID ${id} not found.`);
    }
    visitorPassEvents.emit('pass_updated', updated);
    return updated;
  }
}

export default new VisitorPassService();

