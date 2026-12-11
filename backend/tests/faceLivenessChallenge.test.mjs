import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.VISITOR_FACE_TOKEN_SECRET = process.env.VISITOR_FACE_TOKEN_SECRET || 'test-secret-for-face-challenge-1234567890';

const {
  issueLivenessChallenge,
  verifyLivenessChallenge,
  headTurnSatisfied,
} = await import('../src/utils/faceLivenessChallenge.utils.js');

const ctx = { orgId: 'org1', guardId: 'guard1' };

test('issued challenge verifies and carries target and direction', () => {
  const c = issueLivenessChallenge({ ...ctx, kind: 'VISITOR', targetId: 'pass9', baseYaw: 0.02 });
  assert.ok(['LEFT', 'RIGHT'].includes(c.direction));
  const v = verifyLivenessChallenge(c.token, ctx);
  assert.equal(v.kind, 'VISITOR');
  assert.equal(v.targetId, 'pass9');
  assert.equal(v.direction, c.direction);
  assert.equal(v.baseYaw, 0.02);
});

test('tampered token is rejected', () => {
  const c = issueLivenessChallenge({ ...ctx, kind: 'STAFF', targetId: 't1', baseYaw: 0 });
  const swapped = c.token.replace(':STAFF:', ':VISITOR:');
  assert.throws(() => verifyLivenessChallenge(swapped, ctx), (e) => e.statusCode === 400);
});

test('token from another guard is rejected', () => {
  const c = issueLivenessChallenge({ ...ctx, kind: 'STAFF', targetId: 't1', baseYaw: 0 });
  assert.throws(() => verifyLivenessChallenge(c.token, { ...ctx, guardId: 'guard2' }), (e) => e.statusCode === 403);
});

test('expired token is rejected', () => {
  const c = issueLivenessChallenge({ ...ctx, kind: 'STAFF', targetId: 't1', baseYaw: 0, nowMs: Date.now() - 60_000 });
  assert.throws(() => verifyLivenessChallenge(c.token, ctx), (e) => e.code === 'FACE_CHALLENGE_EXPIRED');
});

test('head turn must go the requested way by enough', () => {
  assert.equal(headTurnSatisfied({ direction: 'LEFT', baseYaw: 0, yaw: 0.2 }), true);
  assert.equal(headTurnSatisfied({ direction: 'LEFT', baseYaw: 0, yaw: 0.05 }), false);
  assert.equal(headTurnSatisfied({ direction: 'LEFT', baseYaw: 0, yaw: -0.3 }), false);
  assert.equal(headTurnSatisfied({ direction: 'RIGHT', baseYaw: 0.05, yaw: -0.1 }), true);
  assert.equal(headTurnSatisfied({ direction: 'RIGHT', baseYaw: 0, yaw: 0.3 }), false);
});
