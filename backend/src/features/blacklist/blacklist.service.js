import { restoreLocalFromBlob } from '../../services/blobStorage.service.js';
import { deleteBlobForLocalPath } from '../../services/blobStorage.service.js';
import blacklistRepository from './blacklist.repository.js';
import blacklistEvents from './blacklist.events.js';
import notificationService from '../notification/notification.service.js';
import Role from '../role/role.model.js';
import OrgMembership from '../orgMembership/orgMembership.model.js';
import HttpError from '../../utils/httpError.utils.js';
import fs from 'fs';
import faceServiceClient from '../staffFaceProfile/faceService.client.js';
import { encryptEmbedding, decryptEmbedding } from '../staffFaceProfile/staffFaceProfile.crypto.js';
import { readSimilaritySetting } from '../../utils/faceThreshold.utils.js';
import logger from '../../utils/logger.utils.js';
import { normalizePhone as toE164 } from '../../utils/phone.utils.js';
import { stripIdProofPrefix } from '../../utils/aadhaar.utils.js';
import path from 'path';
import { fileURLToPath } from 'url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');
const uploadedVisitorPhotoPath = (photoUrl) => path.join(projectRoot, 'uploads', 'visitors', path.basename(photoUrl));

const normalizeName = (value) => String(value || '').trim().replace(/\s+/g, ' ');
const normalizePhone = (value) => String(value || '').replace(/\D/g, '');
const normalizeIdProof = (value) => stripIdProofPrefix(value).replace(/[\s-]/g, '').toUpperCase();

export class BlacklistService {
  /**
   * Block a profile by saving it to the blacklist.
   * @param {Object} data - Profile input fields.
   * @param {import('mongoose').ClientSession} [session] - Optional session.
   * @returns {Promise<Object>} Created rule log document.
   */
  async createBlacklistEntry(data, session = null) {
    const normalizedData = {
      ...data,
      name: normalizeName(data.name),
      // E.164 with its leading +, the form visitors' numbers are stored and matched in.
      phone: toE164(data.phone) || normalizePhone(data.phone) || undefined,
      idProofNumber: normalizeIdProof(data.idProofNumber) || undefined,
      plate: data.plate ? String(data.plate).trim().toUpperCase() : undefined,
    };

    if (normalizedData.photoUrl) {
      normalizedData.photoUrl = String(normalizedData.photoUrl).trim();
      // The path is validated by the route, but the upload must also really exist on disk.
      if (!(await restoreLocalFromBlob(uploadedVisitorPhotoPath(normalizedData.photoUrl)))) {
        throw new HttpError(400, 'The uploaded photo could not be found. Please upload it again.');
      }
    } else {
      delete normalizedData.photoUrl;
    }

    // Check if matching block record already exists
    const existing = await blacklistRepository.findMatch(normalizedData.orgId, {
      name: normalizedData.name,
      phone: normalizedData.phone,
      idProofNumber: normalizedData.idProofNumber,
      plate: normalizedData.plate
    });

    if (existing) {
      throw new HttpError(400, 'A matching blacklisted name, phone number, government ID, or vehicle plate already exists.');
    }

    // Best effort: a photo with a detectable face lets guards be warned about look-alikes later.
    if (normalizedData.photoUrl) {
      try {
        const buffer = fs.readFileSync(uploadedVisitorPhotoPath(normalizedData.photoUrl));
        const embed = await faceServiceClient.extractEmbedding(buffer, path.basename(normalizedData.photoUrl));
        normalizedData.faceEmbedding = encryptEmbedding(embed.embedding);
      } catch (err) {
        logger.warn(`[Blacklist] Face embedding skipped for new entry: ${err?.message}`);
      }
    }

    const record = await blacklistRepository.create(normalizedData, session);
    blacklistEvents.emit('profile_blocked', record);
    return record;
  }

  /**
   * Remove a profile block from the database.
   * @param {string} id - The blacklist record ID.
   * @param {import('mongoose').ClientSession} [session] - Optional session.
   * @returns {Promise<Object>} Banned profile metadata.
   */
  async removeBlacklistEntry(id, orgId, session = null) {
    const deleted = await blacklistRepository.deleteById(id, orgId, session);
    if (!deleted) {
      throw new HttpError(404, `Blacklist rule with ID ${id} was not found.`);
    }

    // The photo is personal data kept only for identifying a blocked person, so it goes with the block.
    if (deleted.photoUrl) {
      const stillUsed = await blacklistRepository.isPhotoReferenced(deleted.photoUrl);
      if (!stillUsed) {
        fs.promises.unlink(uploadedVisitorPhotoPath(deleted.photoUrl)).catch(() => {});
        void deleteBlobForLocalPath(uploadedVisitorPhotoPath(deleted.photoUrl));
      }
    }

    blacklistEvents.emit('profile_unblocked', deleted);
    return deleted;
  }

  /**
   * Check if a visitor query matches any active block rule.
   * @param {string} orgId - Organization ID.
   * @param {Object} query - visitor details (name, phone, government ID, plate).
   * @returns {Promise<Object|null>} Matching blacklist entry or null.
   */
  async checkMatch(orgId, query) {
    return await blacklistRepository.findMatch(orgId, query);
  }

  /**
   * Tell the Community Admins that a blacklisted visitor was refused.
   * Fire-and-forget: it never throws, so an alert problem cannot change the refusal itself.
   * Repeats for the same entry and source within an hour produce a single alert.
   */
  async notifyBlockedAttempt(orgId, { entry, visitorName, hostId, source }) {
    try {
      const roles = await Role.find({ orgId, name: 'Community Admin' }).select('_id').lean();
      if (!roles.length) return;
      const roleIds = roles.map((role) => role._id);
      const memberships = await OrgMembership.find({
        orgId,
        status: 'Active',
        $or: [{ roleId: { $in: roleIds } }, { roleIds: { $in: roleIds } }],
      })
        .select('userId')
        .lean();
      const recipients = [...new Set(memberships.map((membership) => String(membership.userId)))];
      const hour = Math.floor(Date.now() / 3_600_000);

      const results = await Promise.allSettled(
        recipients.map((recipientId) =>
          notificationService.createNotification({
            recipientId,
            orgId,
            title: 'Blacklisted Visitor Blocked',
            body: `${visitorName || entry.name || 'A visitor'} was blocked during ${source}. Reason on file: ${entry.reason || 'not given'}.`,
            actionUrl: '#/visitor-management',
            type: 'WARNING',
            dedupKey: `blacklist-blocked:${entry._id}:${source}:${recipientId}:${hour}`,
            metadata: {
              type: 'BLACKLIST_BLOCKED',
              blacklistId: String(entry._id),
              hostId: hostId ? String(hostId) : null,
              source,
            },
          })
        )
      );
      for (const result of results) {
        if (result.status === 'rejected') {
          logger.error(`[Blacklist] Blocked-visitor alert failed: ${result.reason?.message}`);
        }
      }
    } catch (err) {
      logger.error(`[Blacklist] Blocked-visitor alert failed: ${err?.message}`);
    }
  }

  /**
   * Throws 422 PHONE_REQUIRED when the visitor's name equals a blacklisted name but no phone was given,
   * so the client asks for the phone number. With a phone, checkMatch decides: same phone = blocked,
   * different phone = a different person, allowed.
   */
  async assertPhoneProvidedIfNameListed(orgId, { name, phone }) {
    if (normalizePhone(phone)) return;
    if (await blacklistRepository.hasNameMatch(orgId, name)) {
      throw new HttpError(422, 'This name matches a restricted visitor. Please enter the visitor phone number to continue.', {
        code: 'PHONE_REQUIRED_FOR_NAME_MATCH',
      });
    }
  }

  /**
   * Guard WARNING (never a block): the best blacklisted look-alike for a scanned face, or null.
   * Uses a strict threshold because a wrong match must only ever cost the guard a second look.
   */
  async findFaceWarning(orgId, probeEmbedding) {
    try {
      if (!orgId || !Array.isArray(probeEmbedding)) return null;
      const entries = await blacklistRepository.findWithFaceEmbeddings(orgId);
      const threshold = readSimilaritySetting(['BLACKLIST_FACE_WARN_THRESHOLD'], 0.45);
      let best = null;
      for (const entry of entries) {
        const vec = decryptEmbedding(entry.faceEmbedding);
        if (!vec || vec.length !== probeEmbedding.length) continue;
        let score = 0;
        for (let i = 0; i < vec.length; i += 1) score += vec[i] * probeEmbedding[i];
        if (score >= threshold && (!best || score > best.score)) best = { entry, score };
      }
      if (!best) return null;
      return {
        blacklistId: String(best.entry._id),
        name: best.entry.name,
        reason: best.entry.reason,
        photoUrl: best.entry.photoUrl || null,
        confidence: Number(best.score.toFixed(4)),
      };
    } catch (err) {
      logger.warn(`[Blacklist] Face warning lookup failed: ${err?.message}`);
      return null;
    }
  }

  /**
   * Retrieve paginated block records.
   * @param {string} orgId - Organization ID.
   * @param {number} skip - Offset.
   * @param {number} limit - Size.
   * @returns {Promise<{ data: Object[], totalRecords: number }>}
   */
  async getBlacklistByOrg(orgId, skip = 0, limit = 10) {
    return await blacklistRepository.findByOrgPaginated(orgId, skip, limit);
  }

  async isPhotoReferenced(photoUrl) {
    return await blacklistRepository.isPhotoReferenced(photoUrl);
  }
}

export default new BlacklistService();
