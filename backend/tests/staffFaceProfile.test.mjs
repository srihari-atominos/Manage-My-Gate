import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  signFaceVerificationToken,
  verifyFaceVerificationToken,
} from '../src/utils/staffFaceToken.utils.js';
import {
  encryptEmbedding,
  decryptEmbedding,
} from '../src/features/staffFaceProfile/staffFaceProfile.crypto.js';
import staffFaceProfileService from '../src/features/staffFaceProfile/staffFaceProfile.service.js';
import faceServiceClient from '../src/features/staffFaceProfile/faceService.client.js';
import staffFaceProfileRepository from '../src/features/staffFaceProfile/staffFaceProfile.repository.js';
import technicianService from '../src/features/technician/technician.service.js';
import staffAttendanceService from '../src/features/staffAttendance/staffAttendance.service.js';
import staffAttendanceRepository from '../src/features/staffAttendance/staffAttendance.repository.js';

const FAKE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x00]);
const fakeFile = { buffer: FAKE_JPEG, originalname: 'gate.jpg', mimetype: 'image/jpeg' };

function makeUnitVec(dim, index, value = 1.0) {
  const vec = new Array(dim).fill(0);
  vec[index] = value;
  const norm = Math.hypot(...vec) || 1;
  return vec.map((v) => v / norm);
}

describe('staffFaceToken.utils', () => {
  const orgId = new mongoose.Types.ObjectId().toString();
  const techId = new mongoose.Types.ObjectId().toString();
  const guardId = new mongoose.Types.ObjectId().toString();

  it('signs and verifies a valid FACE token bound to orgId and guardId', () => {
    const now = 1_700_000_000_000;
    const token = signFaceVerificationToken({ orgId, technicianId: techId, guardId, ttlSeconds: 120, nowMs: now });
    assert.ok(token.startsWith('FACE:'));

    const parsed = verifyFaceVerificationToken(token, { orgId, guardId, nowMs: now + 30_000 });
    assert.equal(parsed.technicianId, techId);
    assert.equal(parsed.orgId, orgId);
    assert.equal(parsed.guardId, guardId);
  });

  it('rejects expired, cross-org, cross-guard, and tampered FACE tokens', () => {
    const now = 1_700_000_000_000;
    const token = signFaceVerificationToken({ orgId, technicianId: techId, guardId, ttlSeconds: 60, nowMs: now });

    assert.throws(() => verifyFaceVerificationToken(token, { orgId, guardId, nowMs: now + 61_000 }), /expired/i);
    assert.throws(() => verifyFaceVerificationToken(token, { orgId: 'other-org', guardId, nowMs: now + 1000 }), /organization/i);
    assert.throws(() => verifyFaceVerificationToken(token, { orgId, guardId: 'other-guard', nowMs: now + 1000 }), /different guard/i);

    const tampered = `${token.slice(0, -4)}0000`;
    assert.throws(() => verifyFaceVerificationToken(tampered, { orgId, guardId, nowMs: now + 1000 }), /signature/i);
  });
});

describe('staffFaceProfile.crypto (AES-256-GCM)', () => {
  it('encrypts and decrypts a 128-d float32 vector accurately and rejects tampered ciphertext', () => {
    const vec = Array.from({ length: 128 }, (_, i) => (i % 5) * 0.1 - 0.2);
    const encrypted = encryptEmbedding(vec);

    assert.ok(encrypted.iv);
    assert.ok(encrypted.authTag);
    assert.ok(encrypted.cipherText);

    const decrypted = decryptEmbedding(encrypted);
    assert.equal(decrypted.length, 128);
    for (let i = 0; i < 128; i += 1) {
      assert.ok(Math.abs(decrypted[i] - vec[i]) < 1e-6);
    }

    const tampered = { ...encrypted, authTag: '00'.repeat(16) };
    assert.throws(() => decryptEmbedding(tampered));
  });
});

describe('staffFaceProfileService.identifyFace', () => {
  it('enforces tenant isolation, threshold matching, ambiguity margin, and graceful 503 fallback', async () => {
    const orgId = new mongoose.Types.ObjectId().toString();
    const guardId = new mongoose.Types.ObjectId().toString();
    const tech1Id = new mongoose.Types.ObjectId().toString();
    const tech2Id = new mongoose.Types.ObjectId().toString();

    const probeVec = makeUnitVec(128, 0, 1.0);
    const closeVec = Array.from({ length: 128 }, (_, i) => (i === 0 ? 0.99 : i === 1 ? 0.14 : 0));
    const closeNorm = Math.hypot(...closeVec);
    const closeUnit = closeVec.map((v) => v / closeNorm);

    const origExtract = faceServiceClient.extractEmbedding;
    const origFindActive = staffFaceProfileRepository.findActiveByOrg;
    const origGetTech = technicianService.getTechnicianById;
    const origUnits = staffAttendanceService.resolveAssociatedUnits;
    const origOpen = staffAttendanceService.getOpenSessionForTechnician;

    try {
      // 1. Clean match
      faceServiceClient.extractEmbedding = async () => ({ embedding: probeVec, modelVersion: 'sface-2021dec-v1' });
      staffFaceProfileRepository.findActiveByOrg = async (requestedOrgId) => {
        assert.equal(String(requestedOrgId), orgId);
        return [
          { technicianId: tech1Id, encryptedEmbeddings: [encryptEmbedding(probeVec)] },
          { technicianId: tech2Id, encryptedEmbeddings: [encryptEmbedding(makeUnitVec(128, 5, 1.0))] },
        ];
      };
      technicianService.getTechnicianById = async (id) => ({
        _id: id,
        name: id === tech1Id ? 'Sunita Maid' : 'Other Staff',
        phone: '+919999999999',
        department: 'Housekeeping',
        type: 'Community Staff',
        staffCategory: 'UNIT',
        staffCode: 'STF-01',
        status: 'Active',
        isDeleted: false,
      });
      staffAttendanceService.resolveAssociatedUnits = async () => [{ unitNumber: 'A-101' }];
      staffAttendanceService.getOpenSessionForTechnician = async () => null;

      const matchRes = await staffFaceProfileService.identifyFace({ orgId, file: fakeFile, guardId });
      assert.equal(matchRes.matched, true);
      assert.equal(matchRes.ambiguous, false);
      assert.equal(matchRes.openSession, null);
      assert.equal(String(matchRes.technician._id), tech1Id);
      assert.ok(matchRes.faceVerificationToken.startsWith('FACE:'));

      // 2. Ambiguous match (top1 and top2 too close)
      staffFaceProfileRepository.findActiveByOrg = async () => [
        { technicianId: tech1Id, encryptedEmbeddings: [encryptEmbedding(probeVec)] },
        { technicianId: tech2Id, encryptedEmbeddings: [encryptEmbedding(closeUnit)] },
      ];
      const ambRes = await staffFaceProfileService.identifyFace({ orgId, file: fakeFile, guardId });
      assert.equal(ambRes.matched, false);
      assert.equal(ambRes.ambiguous, true);
      assert.equal(ambRes.reason, 'AMBIGUOUS_MATCH');
      assert.equal(ambRes.candidates.length, 2);

      // 3. Below threshold (unknown person)
      staffFaceProfileRepository.findActiveByOrg = async () => [
        { technicianId: tech2Id, encryptedEmbeddings: [encryptEmbedding(makeUnitVec(128, 9, 1.0))] },
      ];
      const noMatch = await staffFaceProfileService.identifyFace({ orgId, file: fakeFile, guardId });
      assert.equal(noMatch.matched, false);
      assert.equal(noMatch.reason, 'NO_MATCH_ABOVE_THRESHOLD');
    } finally {
      faceServiceClient.extractEmbedding = origExtract;
      staffFaceProfileRepository.findActiveByOrg = origFindActive;
      technicianService.getTechnicianById = origGetTech;
      staffAttendanceService.resolveAssociatedUnits = origUnits;
      staffAttendanceService.getOpenSessionForTechnician = origOpen;
    }
  });
});

describe('Phase 5: StaffAttendanceService FACE token integration', () => {
  it('verifies FACE token in recordGateScan for ENTRY and EXIT and rejects cross-guard tokens', async () => {
    const orgId = new mongoose.Types.ObjectId().toString();
    const techId = new mongoose.Types.ObjectId().toString();
    const guardId = new mongoose.Types.ObjectId().toString();
    const otherGuardId = new mongoose.Types.ObjectId().toString();

    const origGetTech = technicianService.getTechnicianById;
    const origFindActive = staffAttendanceRepository.findActiveSession;
    const origFindIdem = staffAttendanceRepository.findByIdempotencyKey;
    const origCreate = staffAttendanceRepository.createSession;
    const origClose = staffAttendanceRepository.closeSession;
    const origUnits = staffAttendanceService.resolveAssociatedUnits;

    let activeSession = null;
    try {
      technicianService.getTechnicianById = async () => ({
        _id: techId,
        name: 'Sunita Maid',
        staffCode: 'STF-01',
        status: 'Active',
        isDeleted: false,
      });
      staffAttendanceRepository.findByIdempotencyKey = async () => null;
      staffAttendanceRepository.findActiveSession = async () => activeSession;
      staffAttendanceRepository.createSession = async (data) => {
        activeSession = { _id: new mongoose.Types.ObjectId(), ...data };
        return activeSession;
      };
      staffAttendanceRepository.closeSession = async (_id, _orgId, update) => {
        activeSession = { ...activeSession, ...update, status: 'Closed' };
        return activeSession;
      };
      staffAttendanceService.resolveAssociatedUnits = async () => [{ unitNumber: 'A-101' }];

      const entryToken = signFaceVerificationToken({ orgId, technicianId: techId, guardId });
      const entryRes = await staffAttendanceService.recordGateScan({
        scannedPayload: entryToken,
        gateId: 'Main Gate',
        guardId,
        orgId,
        idempotencyKey: 'idem-face-1',
        action: 'ENTRY',
        notes: 'Verified via Face Scan',
      });
      assert.equal(entryRes.action, 'ENTRY');
      assert.equal(entryRes.session.status, 'Open');

      const exitToken = signFaceVerificationToken({ orgId, technicianId: techId, guardId });
      const exitRes = await staffAttendanceService.recordGateScan({
        scannedPayload: exitToken,
        gateId: 'Main Gate',
        guardId,
        orgId,
        idempotencyKey: 'idem-face-2',
        action: 'EXIT',
        notes: 'Verified via Face Scan',
      });
      assert.equal(exitRes.action, 'EXIT');
      assert.equal(exitRes.session.status, 'Closed');

      // Cross-guard token must be rejected with 403
      await assert.rejects(
        () =>
          staffAttendanceService.recordGateScan({
            scannedPayload: signFaceVerificationToken({ orgId, technicianId: techId, guardId }),
            gateId: 'Main Gate',
            guardId: otherGuardId,
            orgId,
            idempotencyKey: 'idem-face-3',
            action: 'ENTRY',
          }),
        (err) => err.statusCode === 403
      );

      // Inactive staff enrollment must be rejected with 400
      technicianService.getTechnicianById = async () => ({
        _id: techId,
        name: 'Inactive Staff',
        status: 'Inactive',
        isDeleted: false,
      });
      await assert.rejects(
        () =>
          staffFaceProfileService.enrollFace({
            orgId,
            technicianId: techId,
            file: fakeFile,
            consentPolicyVersion: 'v1.0-2026',
            actorId: guardId,
          }),
        (err) => err.statusCode === 400
      );

      // Reject 4th face sample when 3 samples are already enrolled
      const origStartSession = mongoose.startSession;
      const origFindByTech = staffFaceProfileRepository.findByTechnicianId;
      const origEmbedClient = faceServiceClient.extractEmbedding;
      mongoose.startSession = async () => ({
        startTransaction: () => {},
        commitTransaction: async () => {},
        abortTransaction: async () => {},
        endSession: async () => {},
      });
      technicianService.getTechnicianById = async () => ({
        _id: techId,
        name: 'Sunita Maid',
        status: 'Active',
        isDeleted: false,
      });
      faceServiceClient.extractEmbedding = async () => ({
        embedding: makeUnitVec(128, 0, 1.0),
        detScore: 0.95,
        blurVariance: 80,
        modelVersion: 'sface-2021dec-v1',
      });
      staffFaceProfileRepository.findByTechnicianId = async () => ({
        encryptedEmbeddings: [{}, {}, {}],
      });
      try {
        await assert.rejects(
          () =>
            staffFaceProfileService.enrollFace({
              orgId,
              technicianId: techId,
              file: fakeFile,
              consentPolicyVersion: 'v1.0-2026',
              actorId: guardId,
            }),
          (err) => err.statusCode === 400 && /Maximum of 3/i.test(err.message)
        );

        // Reject mismatched 2nd face sample (different person)
        staffFaceProfileRepository.findByTechnicianId = async () => ({
          encryptedEmbeddings: [encryptEmbedding(makeUnitVec(128, 9, 1.0))],
        });
        await assert.rejects(
          () =>
            staffFaceProfileService.enrollFace({
              orgId,
              technicianId: techId,
              file: fakeFile,
              consentPolicyVersion: 'v1.0-2026',
              actorId: guardId,
            }),
          (err) => err.statusCode === 400 && /does not match existing/i.test(err.message)
        );
      } finally {
        mongoose.startSession = origStartSession;
        staffFaceProfileRepository.findByTechnicianId = origFindByTech;
        faceServiceClient.extractEmbedding = origEmbedClient;
      }

      // Unreachable face-service must return 503 FACE_SERVICE_UNAVAILABLE for QR fallback
      const origFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        throw new Error('ECONNREFUSED');
      };
      try {
        await assert.rejects(
          () => faceServiceClient.extractEmbedding(FAKE_JPEG, 'gate.jpg', 'req-503'),
          (err) => err.statusCode === 503 && err.code === 'FACE_SERVICE_UNAVAILABLE'
        );
      } finally {
        globalThis.fetch = origFetch;
      }
    } finally {
      technicianService.getTechnicianById = origGetTech;
      staffAttendanceRepository.findActiveSession = origFindActive;
      staffAttendanceRepository.findByIdempotencyKey = origFindIdem;
      staffAttendanceRepository.createSession = origCreate;
      staffAttendanceRepository.closeSession = origClose;
      staffAttendanceService.resolveAssociatedUnits = origUnits;
    }
  });
});
