import mongoose from 'mongoose';
import staffFaceProfileRepository from './staffFaceProfile.repository.js';
import staffFaceProfileEvents from './staffFaceProfile.events.js';
import faceServiceClient from './faceService.client.js';
import { encryptEmbedding, decryptEmbedding } from './staffFaceProfile.crypto.js';
import technicianService from '../technician/technician.service.js';
import staffAttendanceService from '../staffAttendance/staffAttendance.service.js';
import { assertValidPhoto } from '../../utils/staffPhoto.utils.js';
import { buildStaffPhotoUrl } from '../../utils/staffPhoto.utils.js';
import { signFaceVerificationToken } from '../../utils/staffFaceToken.utils.js';
import { readSimilaritySetting } from '../../utils/faceThreshold.utils.js';
import { messageBroker } from '../../utils/messageBroker.util.js';
import HttpError from '../../utils/httpError.utils.js';
import logger from '../../utils/logger.utils.js';

const MAX_SAMPLES_PER_STAFF = 3;
const CACHE_TTL_SECONDS = 300;
const MODEL_VERSION = 'sface-2021dec-v1';

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return -1;
  let dot = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
  }
  return dot;
}

class StaffFaceProfileService {
  cacheKey(orgId) {
    return `face:org:${String(orgId)}:${MODEL_VERSION}:enc`;
  }

  async invalidateOrgCache(orgId) {
    try {
      if (messageBroker?.useRedis && messageBroker?.publisher?.status === 'ready') {
        await messageBroker.publisher.del(this.cacheKey(orgId));
      }
    } catch (err) {
      logger.warn(`[StaffFaceProfile] Redis cache invalidation failed for org ${orgId}: ${err.message}`);
    }
  }

  async getOrgEmbeddings(orgId) {
    return this._decryptProfiles(orgId, await this._getOrgEncryptedProfiles(orgId));
  }

  /**
   * Redis only ever holds the encrypted records: biometric vectors are never cached in plaintext.
   */
  async _getOrgEncryptedProfiles(orgId) {
    const key = this.cacheKey(orgId);
    if (messageBroker?.useRedis && messageBroker?.publisher?.status === 'ready') {
      try {
        const cached = await messageBroker.publisher.get(key);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (err) {
        logger.warn(`[StaffFaceProfile] Redis cache read failed for org ${orgId}: ${err.message}`);
      }
    }

    const docs = await staffFaceProfileRepository.findActiveByOrg(orgId, MODEL_VERSION);
    const profiles = docs.map((doc) => ({
      technicianId: String(doc.technicianId),
      encryptedEmbeddings: (doc.encryptedEmbeddings || []).map(({ iv, authTag, cipherText, keyVersion }) => ({
        iv,
        authTag,
        cipherText,
        keyVersion,
      })),
    }));

    if (messageBroker?.useRedis && messageBroker?.publisher?.status === 'ready') {
      try {
        await messageBroker.publisher.set(key, JSON.stringify(profiles), 'EX', CACHE_TTL_SECONDS);
      } catch (err) {
        logger.warn(`[StaffFaceProfile] Redis cache write failed for org ${orgId}: ${err.message}`);
      }
    }
    return profiles;
  }

  /**
   * One unreadable profile must not disable face scan for the whole community. If none can be read
   * (e.g. wrong encryption key) the error surfaces instead of looking like "nobody is enrolled".
   */
  _decryptProfiles(orgId, profiles) {
    const readable = [];
    let lastError = null;
    for (const profile of profiles) {
      try {
        readable.push({
          technicianId: profile.technicianId,
          vectors: profile.encryptedEmbeddings.map((enc) => decryptEmbedding(enc)),
        });
      } catch (err) {
        lastError = err;
        logger.error(
          `[StaffFaceProfile] Unreadable face profile for technician ${profile.technicianId} in org ${orgId}: ${err.message}`
        );
      }
    }
    if (lastError && readable.length === 0) throw lastError;
    return readable;
  }

  /**
   * The same face under two staff records makes gate scans ambiguous or credits the wrong person.
   * The default is deliberately high so that relatives who look alike can still both enroll.
   */
  async _assertFaceNotUsedByOtherStaff(orgId, technicianId, embedding) {
    const duplicateThreshold = readSimilaritySetting(['FACE_ENROLL_DUPLICATE_THRESHOLD'], 0.6);
    const gallery = await this.getOrgEmbeddings(orgId);
    const duplicate = gallery.some(
      (entry) =>
        String(entry.technicianId) !== String(technicianId) &&
        entry.vectors.some((vec) => cosineSimilarity(embedding, vec) >= duplicateThreshold)
    );
    if (duplicate) {
      throw new HttpError(
        409,
        'This face is already enrolled for another staff member. Remove the face data from that record first.'
      );
    }
  }

  async enrollFace({
    orgId,
    technicianId,
    file,
    consentPolicyVersion,
    consentMethod = 'ADMIN_ASSISTED_IN_APP',
    actorId,
    requestId = '',
  }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    assertValidPhoto(file);

    const technician = await technicianService.getTechnicianById(technicianId, orgId);
    if (!technician || technician.isDeleted) {
      throw new HttpError(404, 'Staff member not found in this community.');
    }
    if (technician.status !== 'Active') {
      throw new HttpError(400, 'Only active staff members can be enrolled for face recognition.');
    }

    const embedResult = await faceServiceClient.extractEmbedding(file.buffer, file.originalname, requestId);
    const encrypted = {
      ...encryptEmbedding(embedResult.embedding),
      detScore: embedResult.detScore || 0,
      blurVariance: embedResult.blurVariance || 0,
      addedAt: new Date(),
    };

    const session = await mongoose.startSession();
    let savedProfile;
    try {
      session.startTransaction();
      const existing = await staffFaceProfileRepository.findByTechnicianId(orgId, technicianId, session);
      if (existing?.encryptedEmbeddings && existing.encryptedEmbeddings.length >= MAX_SAMPLES_PER_STAFF) {
        throw new HttpError(
          400,
          `Maximum of ${MAX_SAMPLES_PER_STAFF} face samples already enrolled. Remove existing face data before adding new samples.`
        );
      }

      if (existing?.encryptedEmbeddings && existing.encryptedEmbeddings.length > 0) {
        const consistencyThreshold = readSimilaritySetting(['FACE_ENROLL_CONSISTENCY_THRESHOLD'], 0.3);
        const existingVecs = existing.encryptedEmbeddings.map((enc) => decryptEmbedding(enc));
        let maxSim = -1;
        for (const vec of existingVecs) {
          const sim = cosineSimilarity(embedResult.embedding, vec);
          if (sim > maxSim) maxSim = sim;
        }
        if (maxSim < consistencyThreshold) {
          throw new HttpError(
            400,
            'New face photo does not match existing enrolled samples for this staff member.'
          );
        }
      }
      await this._assertFaceNotUsedByOtherStaff(orgId, technicianId, embedResult.embedding);

      const nextEmbeddings = existing?.encryptedEmbeddings ? [...existing.encryptedEmbeddings, encrypted] : [encrypted];

      savedProfile = await staffFaceProfileRepository.upsertProfile(
        orgId,
        technicianId,
        {
          orgId,
          technicianId,
          encryptedEmbeddings: nextEmbeddings,
          modelVersion: embedResult.modelVersion || MODEL_VERSION,
          status: 'Active',
          consent: {
            given: true,
            timestamp: new Date(),
            policyVersion: String(consentPolicyVersion).trim(),
            method: consentMethod,
            recordedBy: actorId,
          },
          enrolledBy: actorId,
          enrolledAt: new Date(),
          revokedAt: null,
          revokedBy: null,
        },
        session
      );
      await session.commitTransaction();
    } catch (err) {
      await session.abortTransaction().catch(() => {});
      throw err;
    } finally {
      await session.endSession();
    }

    await this.invalidateOrgCache(orgId);
    staffFaceProfileEvents.emit('face_enrolled', {
      orgId: String(orgId),
      technicianId: String(technicianId),
      sampleCount: savedProfile.encryptedEmbeddings.length,
      actorId: String(actorId),
    });

    return {
      technicianId: String(technicianId),
      enrolled: true,
      sampleCount: savedProfile.encryptedEmbeddings.length,
      maxSamples: MAX_SAMPLES_PER_STAFF,
      modelVersion: savedProfile.modelVersion,
      enrolledAt: savedProfile.enrolledAt,
    };
  }

  /**
   * Matches a live gate photo against active staff embeddings in the same organization.
   * Returns a short-lived signed FACE token on reliable match; NEVER writes attendance directly.
   */
  async identifyFace({ orgId, file, guardId, requestId = '' }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    assertValidPhoto(file);

    const probe = await faceServiceClient.extractEmbedding(file.buffer, file.originalname, requestId, { liveness: true }); // live gate photo: reject photos and screens
    return this.identifyByEmbedding({ orgId, probeEmbedding: probe.embedding, guardId });
  }

  async identifyByEmbedding({ orgId, probeEmbedding, guardId }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    const candidates = await this.getOrgEmbeddings(orgId);

    if (!candidates || candidates.length === 0) {
      return { matched: false, ambiguous: false, reason: 'NO_ENROLLED_PROFILES' };
    }

    const threshold = readSimilaritySetting(['FACE_MATCH_THRESHOLD'], 0.4);
    const ambiguityMargin = readSimilaritySetting(['FACE_AMBIGUITY_MARGIN'], 0.06, { min: 0 });

    const scored = candidates
      .map((entry) => {
        if (!entry.vectors || entry.vectors.length === 0) {
          return { technicianId: entry.technicianId, score: -1 };
        }
        let best = -1;
        let sum = 0;
        for (const vec of entry.vectors) {
          const sim = cosineSimilarity(probeEmbedding, vec);
          if (sim > best) best = sim;
          sum += sim;
        }
        const avg = sum / entry.vectors.length;
        const blended = entry.vectors.length > 1 ? 0.7 * best + 0.3 * avg : best;
        return { technicianId: entry.technicianId, score: blended };
      })
      .sort((a, b) => b.score - a.score);

    const top1 = scored[0];
    const top2 = scored[1];

    if (!top1 || top1.score < threshold) {
      return {
        matched: false,
        ambiguous: false,
        bestScore: top1 ? Number(top1.score.toFixed(4)) : 0,
        reason: 'NO_MATCH_ABOVE_THRESHOLD',
      };
    }

    if (top2 && top1.score - top2.score < ambiguityMargin) {
      const [tech1, tech2] = await Promise.all([
        technicianService.getTechnicianById(top1.technicianId, orgId).catch(() => null),
        technicianService.getTechnicianById(top2.technicianId, orgId).catch(() => null),
      ]);
      return {
        matched: false,
        ambiguous: true,
        reason: 'AMBIGUOUS_MATCH',
        candidates: [
          tech1 ? { ...this._formatTechSummary(tech1), confidence: Number(top1.score.toFixed(4)) } : null,
          tech2 ? { ...this._formatTechSummary(tech2), confidence: Number(top2.score.toFixed(4)) } : null,
        ].filter(Boolean),
      };
    }

    const technician = await technicianService.getTechnicianById(top1.technicianId, orgId).catch((err) => {
      if (err?.statusCode === 404) return null;
      throw err;
    });
    if (!technician || technician.isDeleted || technician.status !== 'Active') {
      return { matched: false, ambiguous: false, reason: 'STAFF_INACTIVE_OR_DELETED' };
    }

    const [associatedUnits, openSession] = await Promise.all([
      staffAttendanceService.resolveAssociatedUnits(technician._id, orgId),
      staffAttendanceService.getOpenSessionForTechnician(orgId, technician._id),
    ]);
    const faceVerificationToken = signFaceVerificationToken({
      orgId,
      technicianId: technician._id,
      guardId,
    });

    return {
      matched: true,
      ambiguous: false,
      confidence: Number(top1.score.toFixed(4)),
      technician: this._formatTechSummary(technician),
      associatedUnits,
      openSession,
      faceVerificationToken,
    };
  }

  async getEnrollmentStatus(orgId, technicianId) {
    await technicianService.getTechnicianById(technicianId, orgId);
    const profile = await staffFaceProfileRepository.findByTechnicianId(orgId, technicianId);
    if (!profile || profile.status !== 'Active') {
      return {
        technicianId: String(technicianId),
        enrolled: false,
        sampleCount: 0,
        maxSamples: MAX_SAMPLES_PER_STAFF,
      };
    }
    return {
      technicianId: String(technicianId),
      enrolled: true,
      sampleCount: profile.encryptedEmbeddings?.length || 0,
      maxSamples: MAX_SAMPLES_PER_STAFF,
      modelVersion: profile.modelVersion,
      enrolledAt: profile.enrolledAt,
      consentTimestamp: profile.consent?.timestamp || null,
      consentPolicyVersion: profile.consent?.policyVersion || null,
    };
  }

  async deleteFaceProfile(orgId, technicianId, actorId) {
    const session = await mongoose.startSession();
    let deleted;
    try {
      session.startTransaction();
      deleted = await staffFaceProfileRepository.deleteByTechnicianId(orgId, technicianId, session);
      await session.commitTransaction();
    } catch (err) {
      await session.abortTransaction().catch(() => {});
      throw err;
    } finally {
      await session.endSession();
    }

    await this.invalidateOrgCache(orgId);
    if (deleted) {
      staffFaceProfileEvents.emit('face_revoked', {
        orgId: String(orgId),
        technicianId: String(technicianId),
        actorId: String(actorId),
      });
    }
    return { technicianId: String(technicianId), revoked: Boolean(deleted) };
  }

  _formatTechSummary(technician) {
    return {
      _id: technician._id,
      name: technician.name,
      phone: technician.phone,
      department: technician.department,
      designation: technician.designation || '',
      type: technician.type,
      staffCategory: technician.staffCategory,
      staffCode: technician.staffCode || '',
      status: technician.status,
      photoUrl: buildStaffPhotoUrl(technician),
    };
  }
}

export default new StaffFaceProfileService();
