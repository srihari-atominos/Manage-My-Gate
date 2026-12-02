import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { withSingleUseFaceNonce } from '../src/utils/faceNonce.utils.js';
import { readSimilaritySetting } from '../src/utils/faceThreshold.utils.js';
import { signFaceVerificationToken } from '../src/utils/staffFaceToken.utils.js';
import { encryptEmbedding } from '../src/features/staffFaceProfile/staffFaceProfile.crypto.js';
import staffFaceProfileService from '../src/features/staffFaceProfile/staffFaceProfile.service.js';
import staffFaceProfileRepository from '../src/features/staffFaceProfile/staffFaceProfile.repository.js';
import technicianService from '../src/features/technician/technician.service.js';
import staffAttendanceService from '../src/features/staffAttendance/staffAttendance.service.js';
import staffAttendanceRepository from '../src/features/staffAttendance/staffAttendance.repository.js';
import visitorPassEvents from '../src/features/visitorPass/visitorPass.events.js';
import visitorFaceProfileRepository from '../src/features/visitorFaceProfile/visitorFaceProfile.repository.js';
import visitorPassService from '../src/features/visitorPass/visitorPass.service.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';
import visitorFaceProfileService from '../src/features/visitorFaceProfile/visitorFaceProfile.service.js';
import faceServiceClient from '../src/features/staffFaceProfile/faceService.client.js';
import '../src/features/visitorFaceProfile/visitorFaceProfile.listeners.js';

const newId = () => new mongoose.Types.ObjectId().toString();

// Assert against the built-in defaults, whatever a developer's .env sets.
for (const name of ['FACE_MATCH_THRESHOLD', 'VISITOR_FACE_GATE_THRESHOLD', 'FACE_AMBIGUITY_MARGIN', 'FACE_ENROLL_DUPLICATE_THRESHOLD']) {
  process.env[name] = '';
}

/** Temporarily replaces methods on shared singletons for one test. */
async function withStubs(stubs, run) {
  const originals = stubs.map(([target, name]) => [target, name, target[name]]);
  for (const [target, name, value] of stubs) target[name] = value;
  try {
    await run();
  } finally {
    for (const [target, name, value] of originals) target[name] = value;
  }
}

describe('face token single use (without Redis)', () => {
  const claim = () => ({ key: `test:${newId()}`, expiresAtMs: Date.now() + 60_000, usedMessage: 'already used' });

  it('rejects a second use of the same token', async () => {
    const options = claim();
    await withSingleUseFaceNonce(options, async () => 'ok');
    await assert.rejects(() => withSingleUseFaceNonce(options, async () => 'ok'), /already used/);
  });

  it('hands the token back when the operation fails', async () => {
    const options = claim();
    await assert.rejects(() => withSingleUseFaceNonce(options, async () => { throw new Error('db down'); }), /db down/);
    assert.equal(await withSingleUseFaceNonce(options, async () => 'retried'), 'retried');
  });
});

describe('face similarity settings', () => {
  it('ignores values that would let any face match', () => {
    const name = 'FACE_TEST_THRESHOLD';
    try {
      for (const bad of ['0,40', 'abc', '0', '-1', '40']) {
        process.env[name] = bad;
        assert.equal(readSimilaritySetting([name], 0.4), 0.4, `value ${bad}`);
      }
      process.env[name] = '0.52';
      assert.equal(readSimilaritySetting([name], 0.4), 0.52);
    } finally {
      delete process.env[name];
    }
  });
});

describe('FACE attendance scan', () => {
  it('respects the staff pass validity window and blocks replay', async () => {
    const orgId = newId();
    const techId = newId();
    const guardId = newId();
    const technician = { _id: techId, name: 'Staff', status: 'Active', isDeleted: false };
    const scan = (scannedPayload) =>
      staffAttendanceService.recordGateScan({ scannedPayload, orgId, guardId, action: 'ENTRY' });
    const token = () => signFaceVerificationToken({ orgId, technicianId: techId, guardId });

    await withStubs(
      [
        [technicianService, 'getTechnicianById', async () => technician],
        [staffAttendanceRepository, 'findActiveSession', async () => null],
        [staffAttendanceRepository, 'createSession', async (data) => ({ _id: newId(), ...data })],
        [staffAttendanceService, 'resolveAssociatedUnits', async () => []],
        [staffAttendanceService, '_notify', async () => {}],
      ],
      async () => {
        technician.qrValidUntil = new Date(Date.now() - 1000);
        const expiredPassToken = token();
        await assert.rejects(() => scan(expiredPassToken), (err) => err.statusCode === 403);

        // Renewed pass: the same token still works once because the failed attempt didn't burn it.
        technician.qrValidUntil = null;
        assert.equal((await scan(expiredPassToken)).action, 'ENTRY');
        await assert.rejects(() => scan(expiredPassToken), /already been used/);
      }
    );
  });
});

describe('staff face gallery', () => {
  it('skips an unreadable profile instead of failing the whole community', async () => {
    const vector = Array.from({ length: 128 }, (_, i) => (i === 0 ? 1 : 0));
    const good = encryptEmbedding(vector);
    const corrupt = { ...good, authTag: '00'.repeat(16) };

    await withStubs(
      [[staffFaceProfileRepository, 'findActiveByOrg', async () => [
        { technicianId: 'broken', encryptedEmbeddings: [corrupt] },
        { technicianId: 'fine', encryptedEmbeddings: [good] },
      ]]],
      async () => {
        const gallery = await staffFaceProfileService.getOrgEmbeddings(newId());
        assert.deepEqual(gallery.map((entry) => entry.technicianId), ['fine']);
      }
    );

    await withStubs(
      [[staffFaceProfileRepository, 'findActiveByOrg', async () => [
        { technicianId: 'broken', encryptedEmbeddings: [corrupt] },
      ]]],
      async () => {
        await assert.rejects(() => staffFaceProfileService.getOrgEmbeddings(newId()));
      }
    );
  });
});

describe('visitor face cleanup', () => {
  it('deletes face data on revoke and expiry, but not for a pass still in use', async () => {
    const deleted = [];
    await withStubs(
      [[visitorFaceProfileRepository, 'deleteByPassId', async (_orgId, passId) => { deleted.push(passId); }]],
      async () => {
        const orgId = newId();
        visitorPassEvents.listeners('pass_revoked').at(-1)({ _id: 'revoked', orgId, status: 'REVOKED' });
        const onUpdate = visitorPassEvents.listeners('pass_updated').at(-1);
        onUpdate({ _id: 'expired', orgId, status: 'EXPIRED' });
        onUpdate({ _id: 'active', orgId, status: 'ACTIVE' });
        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(deleted, ['revoked', 'expired']);
      }
    );
  });
});

describe('unified gate face scan', () => {
  const vec = (a, b = 0) => {
    const v = new Array(128).fill(0);
    v[0] = a;
    v[1] = b;
    v[2] = Math.sqrt(Math.max(0, 1 - a * a - b * b));
    return v;
  };
  // Cosine similarity to the probe equals the vector's first component.
  const probe = vec(1);
  const profile = (passId, similarity) => ({
    visitorPassId: passId,
    encryptedEmbeddings: [encryptEmbedding(vec(similarity))],
  });
  const orgId = newId();
  const guardId = newId();

  async function identify({ profiles, passes, refused = {}, openLogs = {} }) {
    let result;
    await withStubs(
      [
        [visitorFaceProfileRepository, 'findActiveByOrg', async () => profiles],
        [visitorPassService, 'getPassById', async (id) => ({ _id: id, passType: 'GUEST', ...passes[id] })],
        [visitorPassService, 'verifyPassForEntry', async (id) => {
          if (refused[id]) throw Object.assign(new Error(refused[id].message), { statusCode: refused[id].status });
        }],
        [visitorLogService, 'findActiveLogForPass', async (_org, id) => openLogs[id] || null],
      ],
      async () => {
        result = await visitorFaceProfileService.identifyActiveVisitorByEmbedding({
          orgId, probeEmbedding: probe, guardId,
        });
      }
    );
    return result;
  }
  const person = (name, phone) => ({ visitorDetails: { name, phone } });

  it('does not use the looser 1:1 threshold when searching every pass', async () => {
    const result = await identify({ profiles: [profile('a', 0.36)], passes: { a: person('Asha', '9000000001') } });
    assert.equal(result.matched, false);
  });

  it('reports two different people with close scores as ambiguous', async () => {
    const result = await identify({
      profiles: [profile('a', 0.72), profile('b', 0.7)],
      passes: { a: person('Asha', '9000000001'), b: person('Bina', '9000000002') },
    });
    assert.equal(result.ambiguous, true);
    assert.equal(result.faceVerificationToken, undefined);
  });

  it('never falls back to another person when the best match cannot be admitted', async () => {
    const result = await identify({
      profiles: [profile('a', 0.85), profile('b', 0.45)],
      passes: { a: person('Asha', '9000000001'), b: person('Bina', '9000000002') },
      refused: { a: { status: 403, message: 'Visitor is blacklisted: test' } },
    });
    assert.equal(result.reason, 'PASS_NOT_USABLE');
    assert.match(result.message, /blacklisted/);
    assert.equal(result.faceVerificationToken, undefined);
  });

  it('uses the same visitor\'s other pass when the first has ended', async () => {
    const result = await identify({
      profiles: [profile('old', 0.8), profile('new', 0.79)],
      passes: { old: person('Asha', '9000000001'), new: person('Asha', '9000000001') },
      refused: { old: { status: 400, message: 'ended' } },
    });
    assert.equal(result.matched, true);
    assert.equal(result.passSummary._id, 'new');
  });

  it('offers check-out when the visitor is already inside', async () => {
    const result = await identify({
      profiles: [profile('a', 0.8)],
      passes: { a: person('Asha', '9000000001') },
      openLogs: { a: { _id: 'log-1' } },
    });
    assert.equal(result.action, 'EXIT');
    assert.equal(result.activeLogId, 'log-1');
  });

  it('treats a near-tie between a visitor and a staff member as ambiguous', async () => {
    await withStubs(
      [
        [faceServiceClient, 'extractEmbedding', async () => ({ embedding: probe })],
        [visitorFaceProfileService, 'identifyActiveVisitorByEmbedding', async () => ({ matched: true, kind: 'VISITOR', confidence: 0.61 })],
        [staffFaceProfileService, 'identifyByEmbedding', async () => ({ matched: true, confidence: 0.6 })],
      ],
      async () => {
        const result = await visitorFaceProfileService.gateIdentifyFace({
          orgId, guardId, file: { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]) },
        });
        assert.equal(result.matched, false);
        assert.equal(result.ambiguous, true);
      }
    );
  });
});

describe('staff face enrollment', () => {
  it('rejects a face that is already enrolled for another staff member', async () => {
    const vector = Array.from({ length: 128 }, (_, i) => (i === 0 ? 1 : 0));
    await withStubs(
      [[staffFaceProfileService, 'getOrgEmbeddings', async () => [{ technicianId: 'other', vectors: [vector] }]]],
      async () => {
        await assert.rejects(
          () => staffFaceProfileService._assertFaceNotUsedByOtherStaff(newId(), 'me', vector),
          (err) => err.statusCode === 409
        );
        await staffFaceProfileService._assertFaceNotUsedByOtherStaff(newId(), 'other', vector);
      }
    );
  });
});
