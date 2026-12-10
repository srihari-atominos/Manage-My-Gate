import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  signVisitorFaceToken,
  verifyVisitorFaceToken,
} from '../src/utils/visitorFaceToken.utils.js';
import { encryptEmbedding } from '../src/features/staffFaceProfile/staffFaceProfile.crypto.js';
import faceServiceClient from '../src/features/staffFaceProfile/faceService.client.js';
import visitorFaceProfileService from '../src/features/visitorFaceProfile/visitorFaceProfile.service.js';
import visitorFaceProfileRepository from '../src/features/visitorFaceProfile/visitorFaceProfile.repository.js';
import visitorPassService from '../src/features/visitorPass/visitorPass.service.js';

const FAKE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x00]);
const fakeFile = { buffer: FAKE_JPEG, originalname: 'visitor.jpg', mimetype: 'image/jpeg' };

function makeUnitVec(dim, index) {
  const vec = new Array(dim).fill(0);
  vec[index] = 1.0;
  return vec;
}

describe('visitorFaceToken.utils', () => {
  const orgId = new mongoose.Types.ObjectId().toString();
  const passId = new mongoose.Types.ObjectId().toString();
  const guardId = new mongoose.Types.ObjectId().toString();

  it('signs and verifies a VFACE token bound to orgId, passId, and guardId', () => {
    const now = 1_700_000_000_000;
    const token = signVisitorFaceToken({ orgId, passId, guardId, ttlSeconds: 120, nowMs: now });
    assert.ok(token.startsWith('VFACE:'));

    const parsed = verifyVisitorFaceToken(token, { orgId, passId, guardId, nowMs: now + 10_000 });
    assert.equal(parsed.passId, passId);

    assert.throws(
      () => verifyVisitorFaceToken(token, { orgId, passId: 'other-pass', guardId, nowMs: now + 10_000 }),
      /does not match this visitor pass/i
    );
    assert.throws(
      () => verifyVisitorFaceToken(token, { orgId, passId, guardId: 'other-guard', nowMs: now + 10_000 }),
      /different guard/i
    );
  });
});

describe('visitorFaceProfileService (1-to-1 pass verification & TTL)', () => {
  it('verifies 1-to-1 strictly against the specified passId and sets TTL expiresAt on enrollment', async () => {
    const orgId = new mongoose.Types.ObjectId().toString();
    const passId = new mongoose.Types.ObjectId().toString();
    const guardId = new mongoose.Types.ObjectId().toString();
    const residentId = new mongoose.Types.ObjectId().toString();

    const origVerifyEntry = visitorPassService.verifyPassForEntry;
    const origGetPass = visitorPassService.getPassById;
    const origFindByPass = visitorFaceProfileRepository.findByPassId;
    const origUpsert = visitorFaceProfileRepository.upsertProfile;
    const origExtract = faceServiceClient.extractEmbedding;
    const origStartSession = mongoose.startSession;

    const endDate = new Date('2026-12-01T18:00:00.000Z');
    const vec0 = makeUnitVec(128, 0);
    const vec5 = makeUnitVec(128, 5);

    try {
      mongoose.startSession = async () => ({
        startTransaction: () => {},
        commitTransaction: async () => {},
        abortTransaction: async () => {},
        endSession: async () => {},
      });
      visitorPassService.getPassById = async () => ({
        _id: passId,
        orgId,
        createdById: residentId,
        status: 'ACTIVE',
        passType: 'GUEST',
        validity: { endDate },
        visitorDetails: { name: 'Ramesh Guest', phone: '+919876543210' },
      });
      visitorPassService.verifyPassForEntry = async () => ({
        _id: passId,
        orgId,
        status: 'ACTIVE',
        passType: 'GUEST',
        validity: { endDate },
        visitorDetails: { name: 'Ramesh Guest', phone: '+919876543210' },
      });
      faceServiceClient.extractEmbedding = async () => ({
        embedding: vec0,
        detScore: 0.96,
        blurVariance: 80,
        modelVersion: 'sface-2021dec-v1',
      });

      // 1. Enrollment sets TTL expiresAt = endDate + 24h
      visitorFaceProfileRepository.findByPassId = async () => null;
      visitorFaceProfileRepository.upsertProfile = async (_o, _p, data) => data;

      const enrollRes = await visitorFaceProfileService.enrollPassFace({
        orgId,
        passId,
        file: fakeFile,
        consentPolicyVersion: 'v1.0-2026',
        actorId: residentId,
      });
      assert.equal(enrollRes.enrolled, true);
      assert.equal(enrollRes.sampleCount, 1);
      assert.equal(
        new Date(enrollRes.expiresAt).getTime(),
        endDate.getTime() + 24 * 60 * 60 * 1000
      );

      // 2. 1-to-1 verification match succeeds
      visitorFaceProfileRepository.findByPassId = async () => ({
        status: 'Active',
        encryptedEmbeddings: [encryptEmbedding(vec0)],
      });
      const matchRes = await visitorFaceProfileService.verifyPassFace({
        orgId,
        passId,
        file: fakeFile,
        guardId,
      });
      assert.equal(matchRes.matched, true);
      assert.ok(matchRes.faceVerificationToken.startsWith('VFACE:'));

      // 3. Different person's face for same pass returns FACE_MISMATCH
      faceServiceClient.extractEmbedding = async () => ({ embedding: vec5 });
      const mismatchRes = await visitorFaceProfileService.verifyPassFace({
        orgId,
        passId,
        file: fakeFile,
        guardId,
      });
      assert.equal(mismatchRes.matched, false);
      assert.equal(mismatchRes.reason, 'FACE_MISMATCH');

      // 4. Pass with no enrolled face returns NO_FACE_ENROLLED_FOR_PASS
      visitorFaceProfileRepository.findByPassId = async () => null;
      const noFaceRes = await visitorFaceProfileService.verifyPassFace({
        orgId,
        passId,
        file: fakeFile,
        guardId,
      });
      assert.equal(noFaceRes.enrolled, false);
      assert.equal(noFaceRes.reason, 'NO_FACE_ENROLLED_FOR_PASS');

      // 5. Populated createdById ({ _id, name }) still authorizes pass creator
      visitorFaceProfileService._assertCanManagePassFace(
        { createdById: { _id: residentId, name: 'Resident' } },
        residentId,
        [],
        false
      );
    } finally {
      visitorPassService.verifyPassForEntry = origVerifyEntry;
      visitorPassService.getPassById = origGetPass;
      visitorFaceProfileRepository.findByPassId = origFindByPass;
      visitorFaceProfileRepository.upsertProfile = origUpsert;
      faceServiceClient.extractEmbedding = origExtract;
      mongoose.startSession = origStartSession;
    }
  });
});
