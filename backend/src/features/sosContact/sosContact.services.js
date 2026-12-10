import mongoose from 'mongoose';
import sosContactRepository from './sosContact.repository.js';
import villaService from '../villa/villa.services.js';
import userService from '../user/user.services.js';
import HttpError from '../../utils/httpError.utils.js';
import logger, { loggerStorage } from '../../utils/logger.utils.js';

const MAX_NEIGHBOR_VILLAS = 10;

export class SosContactService {
  /**
   * Get the authenticated user's configured SOS neighbor contacts.
   */
  async getContacts(orgId, userId) {
    if (!orgId || !userId) throw new HttpError(400, 'Organization ID and User ID are required.');
    const doc = await sosContactRepository.findByUser(orgId, userId);
    return doc || {
      orgId,
      userId,
      villaId: null,
      entries: [],
      primaryCallPreference: 'SECURITY',
      primaryNeighborUserId: null,
    };
  }

  /**
   * List community villas with their resident members for neighbor selection UI.
   */
  async listSelectableVillas(orgId, { page = 1, limit = 50, search = '' } = {}) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    const result = await villaService.getUnitsPaginated({
      orgId,
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 50, 100),
      search: String(search || '').trim(),
    });

    const rawVillas = result?.data || result?.villas || result?.items || [];
    const villas = rawVillas.map((v) => {
      const seen = new Set();
      const residents = [];
      const pushUser = (userObj, residencyType = 'Resident') => {
        const u = userObj && typeof userObj === 'object' ? userObj : null;
        const memberId = u?._id || userObj;
        if (!memberId) return;
        const key = String(memberId);
        if (seen.has(key)) return;
        seen.add(key);
        residents.push({
          userId: memberId,
          name: u?.name || u?.username || 'Resident',
          residencyType,
        });
      };

      for (const r of v.residents || []) {
        pushUser(r.userId, r.residencyType || 'Resident');
      }
      if (v.primaryResidentId) {
        pushUser(v.primaryResidentId, 'Primary Resident');
      }
      if (v.ownerId) {
        pushUser(v.ownerId, 'Owner');
      }

      return {
        _id: v._id,
        unitNumber: v.unitNumber,
        blockOrBuilding: v.blockOrBuilding || '',
        floor: v.floor || '',
        residents,
      };
    });

    return {
      data: villas,
      pagination: result?.pagination || {
        currentPage: Number(page) || 1,
        totalPages: 1,
        totalRecords: villas.length,
      },
    };
  }

  /**
   * Upsert the authenticated user's configured SOS neighbor contacts.
   */
  async upsertContacts(orgId, userId, entries = [], options = {}) {
    const correlationId = loggerStorage.getStore() || 'N/A';
    logger.info('Upserting SOS neighbor contacts', { orgId, userId, count: entries.length, correlationId });

    if (!orgId || !userId) throw new HttpError(400, 'Organization ID and User ID are required.');
    if (!Array.isArray(entries)) throw new HttpError(400, 'entries must be an array.');
    if (entries.length > MAX_NEIGHBOR_VILLAS) {
      throw new HttpError(400, `You can configure at most ${MAX_NEIGHBOR_VILLAS} neighbor villas.`);
    }

    // Deduplicate by targetVillaId and validate SELECTED_MEMBERS has memberIds
    const seenVillas = new Set();
    const sanitizedEntries = [];
    for (const entry of entries) {
      const villaIdStr = String(entry.targetVillaId);
      if (seenVillas.has(villaIdStr)) continue;
      seenVillas.add(villaIdStr);

      const mode = entry.selectionMode === 'SELECTED_MEMBERS' ? 'SELECTED_MEMBERS' : 'ALL_MEMBERS';
      const memberIds = mode === 'SELECTED_MEMBERS'
        ? [...new Set((entry.memberIds || []).map((id) => String(id)).filter(Boolean))]
        : [];

      if (mode === 'SELECTED_MEMBERS' && memberIds.length === 0) {
        throw new HttpError(400, 'Select at least one member when selectionMode is SELECTED_MEMBERS.');
      }

      sanitizedEntries.push({
        targetVillaId: entry.targetVillaId,
        selectionMode: mode,
        memberIds,
      });
    }

    // Validate all target villas belong to this organization
    if (sanitizedEntries.length > 0) {
      const villaIds = sanitizedEntries.map((e) => e.targetVillaId);
      const validVillas = await villaService.getUnitsByVillaIds(villaIds, orgId);
      const validSet = new Set((validVillas || []).map((v) => String(v._id)));
      const invalid = villaIds.find((id) => !validSet.has(String(id)));
      if (invalid) {
        throw new HttpError(404, `Target villa ${invalid} was not found in this community.`);
      }
    }

    // Resolve caller's primary villaId if available
    let ownVillaId = null;
    try {
      const ownVillas = await villaService.getUnitsByResidentUserIds([userId]);
      const matchingOrgVilla = (ownVillas || []).find((v) => String(v.orgId) === String(orgId));
      ownVillaId = matchingOrgVilla?._id || null;
    } catch {
      ownVillaId = null;
    }

    const callPrefs = {
      primaryCallPreference: options?.primaryCallPreference === 'NEIGHBOR' ? 'NEIGHBOR' : 'SECURITY',
      primaryNeighborUserId: options?.primaryNeighborUserId || null,
    };

    const session = await mongoose.startSession();
    let transactionStarted = false;
    try {
      session.startTransaction();
      transactionStarted = true;
      const updated = await sosContactRepository.upsertByUser(orgId, userId, ownVillaId, sanitizedEntries, callPrefs, session);
      await session.commitTransaction();
      return updated;
    } catch (error) {
      if (transactionStarted) {
        try {
          await session.abortTransaction();
        } catch {
          // Preserve original error
        }
      }
      if (/retryable writes|Transaction numbers are only allowed|does not support transactions/i.test(error?.message || '')) {
        return await sosContactRepository.upsertByUser(orgId, userId, ownVillaId, sanitizedEntries, callPrefs);
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get the resident's configured first-call preference.
   */
  async getPrimaryCallPreference(orgId, userId, session = null) {
    const configDoc = await sosContactRepository.findByUser(orgId, userId, session);
    const primaryNeighborId = configDoc?.primaryNeighborUserId?._id || configDoc?.primaryNeighborUserId || null;
    return {
      primaryCallPreference: configDoc?.primaryCallPreference === 'NEIGHBOR' ? 'NEIGHBOR' : 'SECURITY',
      primaryNeighborUserId: primaryNeighborId ? String(primaryNeighborId) : null,
    };
  }

  /**
   * Resolve all neighbor user objects ({ _id, name, phone }) configured by a resident.
   */
  async getResolvedNeighborUsers(orgId, userId, session = null) {
    const configDoc = await sosContactRepository.findByUser(orgId, userId, session);
    if (!configDoc || !Array.isArray(configDoc.entries) || configDoc.entries.length === 0) {
      return [];
    }

    const allModeVillaIds = [];
    const userIdSet = new Set();

    for (const entry of configDoc.entries) {
      if (entry.selectionMode === 'ALL_MEMBERS') {
        const villaObj = entry.targetVillaId;
        if (villaObj && Array.isArray(villaObj.residents)) {
          for (const r of villaObj.residents) {
            const rId = r.userId?._id || r.userId;
            if (rId && String(rId) !== String(userId)) {
              userIdSet.add(String(rId));
            }
          }
        } else if (entry.targetVillaId) {
          allModeVillaIds.push(entry.targetVillaId);
        }
      } else if (entry.selectionMode === 'SELECTED_MEMBERS') {
        for (const m of entry.memberIds || []) {
          const mId = m?._id || m;
          if (mId && String(mId) !== String(userId)) {
            userIdSet.add(String(mId));
          }
        }
      }
    }

    if (allModeVillaIds.length > 0) {
      const villas = await villaService.getUnitsByVillaIds(allModeVillaIds, orgId, session);
      for (const v of villas || []) {
        for (const r of v.residents || []) {
          const rId = r.userId?._id || r.userId;
          if (rId && String(rId) !== String(userId)) {
            userIdSet.add(String(rId));
          }
        }
      }
    }

    if (userIdSet.size === 0) return [];

    const users = await Promise.all(
      [...userIdSet].map(async (id) => {
        try {
          const u = await userService.getUserById(id, session);
          return u ? { _id: u._id, name: u.name || 'Neighbor', phone: u.phone || '' } : null;
        } catch {
          return null;
        }
      })
    );

    return users.filter(Boolean);
  }
}

export default new SosContactService();
