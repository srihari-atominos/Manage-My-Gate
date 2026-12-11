import mongoose from 'mongoose';
import visitorFaceProfileRepository from './visitorFaceProfile.repository.js';
import visitorFaceProfileEvents from './visitorFaceProfile.events.js';
import faceServiceClient from '../staffFaceProfile/faceService.client.js';
import staffFaceProfileService from '../staffFaceProfile/staffFaceProfile.service.js';
import { encryptEmbedding, decryptEmbedding } from '../staffFaceProfile/staffFaceProfile.crypto.js';
import blacklistService from '../blacklist/blacklist.service.js';
import visitorPassService from '../visitorPass/visitorPass.service.js';
import visitorLogService from '../visitorLog/visitorLog.service.js';
import { assertValidPhoto } from '../../utils/staffPhoto.utils.js';
import { signVisitorFaceToken } from '../../utils/visitorFaceToken.utils.js';
import { readSimilaritySetting } from '../../utils/faceThreshold.utils.js';
import {
  issueLivenessChallenge,
  verifyLivenessChallenge,
  headTurnSatisfied,
  livenessConfig,
} from '../../utils/faceLivenessChallenge.utils.js';
import HttpError from '../../utils/httpError.utils.js';
import logger from '../../utils/logger.utils.js';

const MAX_SAMPLES_PER_PASS = 2;
const MODEL_VERSION = 'sface-2021dec-v1';
const TTL_BUFFER_MS = 24 * 60 * 60 * 1000;

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return -1;
  let dot = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
  }
  return dot;
}

/** Blends the best and average similarity across a profile's samples. */
function scoreSamples(probe, vectors) {
  let best = -1;
  let sum = 0;
  for (const vec of vectors) {
    const sim = cosineSimilarity(probe, vec);
    if (sim > best) best = sim;
    sum += sim;
  }
  return vectors.length > 1 ? 0.7 * best + (0.3 * sum) / vectors.length : best;
}

/** Passes belong to the same person only when both name and phone agree; without a phone, never assume it. */
function visitorIdentity(pass) {
  const name = String(pass?.visitorDetails?.name || '').trim().toLowerCase();
  const phone = String(pass?.visitorDetails?.phone || '').replace(/\D/g, '');
  return name && phone ? `${name}|${phone}` : `pass:${pass?._id}`;
}

function toPassSummary(pass) {
  return {
    _id: pass._id,
    code: pass.shortKey || pass.code || String(pass._id).slice(-6).toUpperCase(),
    visitorName: pass.visitorDetails?.name || 'Guest',
    phone: pass.visitorDetails?.phone || '',
    passType: pass.passType,
    validUntil: pass.validity?.endDate || null,
  };
}

const ambiguityMargin = () => readSimilaritySetting(['FACE_AMBIGUITY_MARGIN'], 0.06, { min: 0 });

class VisitorFaceProfileService {
  _computeExpiresAt(pass) {
    const end = pass?.validity?.endDate ? new Date(pass.validity.endDate) : new Date(Date.now() + TTL_BUFFER_MS);
    return new Date(end.getTime() + TTL_BUFFER_MS);
  }

  _assertCanManagePassFace(pass, actorId, actorPermissions = [], isAdmin = false) {
    if (isAdmin) return;
    const passCreatorId = pass?.createdById?._id || pass?.createdById;
    if (passCreatorId && String(passCreatorId) === String(actorId)) return;
    const perms = Array.isArray(actorPermissions) ? actorPermissions : [];
    if (perms.includes('visitor:manage') || perms.includes('visitor:guard')) return;
    throw new HttpError(403, 'You do not have permission to manage face data for this visitor pass.');
  }

  async validateFacePhoto({ file, requestId = '' }) {
    assertValidPhoto(file);
    const embedResult = await faceServiceClient.extractEmbedding(file.buffer, file.originalname, requestId);
    return {
      valid: true,
      detScore: embedResult.detScore || 0,
      blurVariance: embedResult.blurVariance || 0,
    };
  }

  async enrollPassFace({
    orgId,
    passId,
    file,
    consentPolicyVersion,
    actorId,
    actorPermissions = [],
    isAdmin = false,
    requestId = '',
  }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    assertValidPhoto(file);

    const pass = await visitorPassService.getPassById(passId, orgId);
    if (!pass) throw new HttpError(404, 'Visitor pass not found.');

    this._assertCanManagePassFace(pass, actorId, actorPermissions, isAdmin);

    if (!['ACTIVE', 'PENDING'].includes(pass.status)) {
      throw new HttpError(400, `Cannot enroll face for a ${pass.status.toLowerCase()} visitor pass.`);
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
      const existing = await visitorFaceProfileRepository.findByPassId(orgId, passId, session);
      if (existing?.encryptedEmbeddings && existing.encryptedEmbeddings.length >= MAX_SAMPLES_PER_PASS) {
        throw new HttpError(
          400,
          `Maximum of ${MAX_SAMPLES_PER_PASS} face samples already enrolled for this pass. Remove existing face data first.`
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
          throw new HttpError(400, 'New face photo does not match existing enrolled face for this pass.');
        }
      }

      const nextEmbeddings = existing?.encryptedEmbeddings ? [...existing.encryptedEmbeddings, encrypted] : [encrypted];
      const expiresAt = this._computeExpiresAt(pass);

      savedProfile = await visitorFaceProfileRepository.upsertProfile(
        orgId,
        passId,
        {
          orgId,
          visitorPassId: passId,
          encryptedEmbeddings: nextEmbeddings,
          modelVersion: embedResult.modelVersion || MODEL_VERSION,
          status: 'Active',
          consent: {
            given: true,
            timestamp: new Date(),
            policyVersion: String(consentPolicyVersion).trim(),
            recordedBy: actorId,
          },
          enrolledBy: actorId,
          enrolledAt: new Date(),
          expiresAt,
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

    visitorFaceProfileEvents.emit('visitor_face_enrolled', {
      orgId: String(orgId),
      passId: String(passId),
      sampleCount: savedProfile.encryptedEmbeddings.length,
    });

    return {
      passId: String(passId),
      enrolled: true,
      sampleCount: savedProfile.encryptedEmbeddings.length,
      maxSamples: MAX_SAMPLES_PER_PASS,
      expiresAt: savedProfile.expiresAt,
    };
  }

  /**
   * Strictly 1-to-1 face verification against the single specified VisitorPass.
   * Never searches across other passes in the community.
   */
  async verifyPassFace({ orgId, passId, file, guardId, requestId = '' }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    assertValidPhoto(file);

    const pass = await visitorPassService.verifyPassForEntry(passId, orgId);
    const profile = await visitorFaceProfileRepository.findByPassId(orgId, passId);

    if (!profile || profile.status !== 'Active' || !profile.encryptedEmbeddings?.length) {
      return {
        passId: String(passId),
        enrolled: false,
        matched: false,
        reason: 'NO_FACE_ENROLLED_FOR_PASS',
      };
    }

    const probe = await faceServiceClient.extractEmbedding(file.buffer, file.originalname, requestId, { liveness: true }); // live gate photo: reject photos and screens
    const vectors = profile.encryptedEmbeddings.map((enc) => decryptEmbedding(enc));
    const blacklistWarning = await blacklistService.findFaceWarning(orgId, probe.embedding);

    const score = scoreSamples(probe.embedding, vectors);
    const threshold = readSimilaritySetting(['VISITOR_FACE_MATCH_THRESHOLD', 'FACE_MATCH_THRESHOLD'], 0.33);
    const matched = score >= threshold;
    logger.info(
      `[VisitorFaceVerify] passId=${passId} samples=${vectors.length} score=${score.toFixed(4)} threshold=${threshold} matched=${matched}`,
      { requestId }
    );
    if (!matched) {
      return {
        passId: String(passId),
        enrolled: true,
        matched: false,
        confidence: Number(score.toFixed(4)),
        reason: 'FACE_MISMATCH',
        blacklistWarning,
      };
    }

    const faceVerificationToken = signVisitorFaceToken({
      orgId,
      passId,
      guardId,
    });

    return {
      passId: String(passId),
      enrolled: true,
      matched: true,
      confidence: Number(score.toFixed(4)),
      passSummary: {
        _id: pass._id,
        visitorName: pass.visitorDetails?.name || 'Guest',
        phone: pass.visitorDetails?.phone || '',
        passType: pass.passType,
        validUntil: pass.validity?.endDate || null,
      },
      faceVerificationToken,
    };
  }

  async identifyActiveVisitorByEmbedding({ orgId, probeEmbedding, guardId, requestId = '' }) {
    const profiles = await visitorFaceProfileRepository.findActiveByOrg(orgId);
    if (!profiles || profiles.length === 0) {
      return { matched: false, kind: 'VISITOR', reason: 'NO_ACTIVE_VISITOR_FACES' };
    }

    // Searching every pass (1:N) gives many more chances of a false match than checking one pass,
    // so it must not reuse the looser 1:1 threshold.
    const threshold = readSimilaritySetting(['VISITOR_FACE_GATE_THRESHOLD', 'FACE_MATCH_THRESHOLD'], 0.4);
    const scored = this._scoreVisitorProfiles(orgId, profiles, probeEmbedding)
      .filter((entry) => entry.score >= threshold)
      .sort((a, b) => b.score - a.score);

    const candidates = [];
    for (const entry of scored) {
      try {
        const pass = await visitorPassService.getPassById(entry.passId, orgId);
        candidates.push({ ...entry, pass, identity: visitorIdentity(pass) });
      } catch (err) {
        if (err?.statusCode !== 404) throw err;
      }
    }

    const [top] = candidates;
    if (!top) return { matched: false, kind: 'VISITOR', reason: 'NO_VALID_VISITOR_MATCH' };

    const confidence = Number(top.score.toFixed(4));
    const margin = ambiguityMargin();
    if (candidates.some((c) => c.identity !== top.identity && top.score - c.score < margin)) {
      return { matched: false, ambiguous: true, kind: 'VISITOR', reason: 'AMBIGUOUS_MATCH', confidence };
    }

    // Only this person's passes may be used. Falling back to the next-best face could admit a stranger.
    const ownPasses = candidates.filter((c) => c.identity === top.identity);

    // Someone already inside is checking out, even if that pass can no longer admit them.
    for (const candidate of ownPasses) {
      const openLog = await visitorLogService.findActiveLogForPass(orgId, candidate.passId);
      if (openLog) {
        logger.info(
          `[GateFaceIdentify] visitor EXIT match passId=${candidate.passId} logId=${openLog._id} score=${candidate.score.toFixed(4)}`,
          { requestId }
        );
        return {
          matched: true,
          kind: 'VISITOR',
          action: 'EXIT',
          activeLogId: String(openLog._id),
          confidence: Number(candidate.score.toFixed(4)),
          passSummary: toPassSummary(candidate.pass),
        };
      }
    }

    let refusal = null;
    for (const candidate of ownPasses) {
      try {
        await visitorPassService.verifyPassForEntry(candidate.passId, orgId);
      } catch (err) {
        // 400/403: expired, outside its window, used up or blacklisted. Anything else is a real failure.
        if (err?.statusCode !== 400 && err?.statusCode !== 403) throw err;
        if (!refusal || err.statusCode === 403) refusal = err;
        if (err.statusCode === 403) break; // a blacklisted visitor must not get in on another pass
        continue;
      }
      logger.info(
        `[GateFaceIdentify] visitor ENTRY match passId=${candidate.passId} score=${candidate.score.toFixed(4)}`,
        { requestId }
      );
      return {
        matched: true,
        kind: 'VISITOR',
        action: 'ENTRY',
        activeLogId: null,
        confidence: Number(candidate.score.toFixed(4)),
        passSummary: toPassSummary(candidate.pass),
        faceVerificationToken: signVisitorFaceToken({ orgId, passId: candidate.passId, guardId }),
      };
    }

    return {
      matched: false,
      kind: 'VISITOR',
      reason: 'PASS_NOT_USABLE',
      confidence,
      message: `${top.pass.visitorDetails?.name || 'Guest'}: ${refusal.message}`,
    };
  }

  /** Scores each profile, skipping unreadable ones unless none can be read at all. */
  _scoreVisitorProfiles(orgId, profiles, probeEmbedding) {
    const scored = [];
    let lastError = null;
    let readable = 0;
    for (const profile of profiles) {
      if (!profile.encryptedEmbeddings?.length) continue;
      try {
        const vectors = profile.encryptedEmbeddings.map((enc) => decryptEmbedding(enc));
        readable += 1;
        scored.push({ passId: String(profile.visitorPassId), score: scoreSamples(probeEmbedding, vectors) });
      } catch (err) {
        lastError = err;
        logger.error(
          `[GateFaceIdentify] Unreadable face profile for pass ${profile.visitorPassId} in org ${orgId}: ${err.message}`
        );
      }
    }
    if (lastError && readable === 0) throw lastError;
    return scored;
  }

  /**
   * Unified Gate Face Scan: extracts one embedding and matches against both
   * active Visitor Passes and active Staff profiles in parallel.
   */
  /**
   * Gate face scan with two liveness layers:
   * 1. Every frame goes through the face service's anti-spoofing model (rejects photos and screens).
   * 2. The first match is not returned. The person is asked to turn their head to a random side, and
   *    only a later frame that shows the turn and still matches the same person releases the result.
   */
  async gateIdentifyFace({ orgId, file, guardId, requestId = '', challengeToken = '' }) {
    if (!orgId) throw new HttpError(400, 'Organization ID is required.');
    assertValidPhoto(file);

    const probe = await faceServiceClient.extractEmbedding(file.buffer, file.originalname, requestId, {
      liveness: true,
    });
    if (!probe?.liveness?.checked) {
      logger.warn('[GateFace] Anti-spoofing model not loaded; gate scan ran without the photo check', { requestId });
    }

    const result = await this._identifyProbe({ orgId, probe, guardId, requestId });
    if (!result.matched || !livenessConfig().enabled) return result;

    const kind = result.kind === 'STAFF' ? 'STAFF' : 'VISITOR';
    const targetId = String(kind === 'STAFF' ? result.technician?._id : result.passSummary?._id);

    if (!challengeToken) {
      const challenge = issueLivenessChallenge({ orgId, guardId, kind, targetId, baseYaw: probe.yaw });
      return {
        matched: false,
        ambiguous: false,
        reason: 'LIVENESS_CHALLENGE',
        challenge,
        blacklistWarning: result.blacklistWarning,
      };
    }

    const pending = verifyLivenessChallenge(challengeToken, { orgId, guardId });
    if (pending.kind !== kind || pending.targetId !== targetId) {
      // A different face showed up mid-check: start over.
      return { matched: false, ambiguous: false, reason: 'LIVENESS_RETRY', blacklistWarning: result.blacklistWarning };
    }
    if (!headTurnSatisfied({ direction: pending.direction, baseYaw: pending.baseYaw, yaw: probe.yaw })) {
      return {
        matched: false,
        ambiguous: false,
        reason: 'TURN_MORE',
        challenge: { token: String(challengeToken), direction: pending.direction },
        blacklistWarning: result.blacklistWarning,
      };
    }
    return { ...result, livenessPassed: true };
  }

  async _identifyProbe({ orgId, probe, guardId, requestId }) {
    const blacklistWarning = await blacklistService.findFaceWarning(orgId, probe.embedding);
    const withWarning = (res) => ({ ...res, blacklistWarning });
    const [visitorRes, staffRes] = await Promise.all([
      this.identifyActiveVisitorByEmbedding({
        orgId,
        probeEmbedding: probe.embedding,
        guardId,
        requestId,
      }),
      staffFaceProfileService.identifyByEmbedding({
        orgId,
        probeEmbedding: probe.embedding,
        guardId,
      }),
    ]);

    // How strongly each side recognised the face, whether or not it can be acted on.
    const visitorScore = typeof visitorRes.confidence === 'number' ? visitorRes.confidence : null;
    const staffScore = staffRes.matched
      ? staffRes.confidence
      : staffRes.ambiguous
        ? staffRes.candidates?.[0]?.confidence ?? null
        : null;

    // A near-tie between a visitor and a staff member is not an identification.
    if (visitorScore !== null && staffScore !== null && Math.abs(visitorScore - staffScore) < ambiguityMargin()) {
      return withWarning({ matched: false, ambiguous: true, reason: 'AMBIGUOUS_MATCH', candidates: staffRes.candidates || [] });
    }
    if (visitorScore !== null && (staffScore === null || visitorScore > staffScore)) return withWarning(visitorRes);
    if (staffScore !== null) return withWarning({ ...staffRes, kind: 'STAFF' });

    return withWarning({ matched: false, ambiguous: false, reason: 'NO_MATCH', candidates: [] });
  }

  async getPassFaceStatus(orgId, passId, actorId, actorPermissions = [], isAdmin = false) {
    const pass = await visitorPassService.getPassById(passId, orgId);
    if (!pass) throw new HttpError(404, 'Visitor pass not found.');
    this._assertCanManagePassFace(pass, actorId, actorPermissions, isAdmin);

    const profile = await visitorFaceProfileRepository.findByPassId(orgId, passId);
    if (!profile || profile.status !== 'Active') {
      return {
        passId: String(passId),
        enrolled: false,
        sampleCount: 0,
        maxSamples: MAX_SAMPLES_PER_PASS,
      };
    }
    return {
      passId: String(passId),
      enrolled: true,
      sampleCount: profile.encryptedEmbeddings?.length || 0,
      maxSamples: MAX_SAMPLES_PER_PASS,
      expiresAt: profile.expiresAt,
      enrolledAt: profile.enrolledAt,
    };
  }

  async deletePassFace(orgId, passId, actorId, actorPermissions = [], isAdmin = false) {
    const pass = await visitorPassService.getPassById(passId, orgId);
    if (pass) {
      this._assertCanManagePassFace(pass, actorId, actorPermissions, isAdmin);
    }

    const session = await mongoose.startSession();
    let deleted;
    try {
      session.startTransaction();
      deleted = await visitorFaceProfileRepository.deleteByPassId(orgId, passId, session);
      await session.commitTransaction();
    } catch (err) {
      await session.abortTransaction().catch(() => {});
      throw err;
    } finally {
      await session.endSession();
    }

    if (deleted) {
      visitorFaceProfileEvents.emit('visitor_face_revoked', {
        orgId: String(orgId),
        passId: String(passId),
      });
    }
    return { passId: String(passId), revoked: Boolean(deleted) };
  }
}

export default new VisitorFaceProfileService();
