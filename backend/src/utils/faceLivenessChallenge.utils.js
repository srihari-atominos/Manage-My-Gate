import crypto from 'crypto';
import HttpError from './httpError.utils.js';
import { getActiveVisitorFaceTokenSecret } from './visitorFaceToken.utils.js';

/**
 * Head-turn liveness challenge for gate face scans.
 *
 * After a live-looking frame matches someone, the gate does not accept it yet: it asks the person
 * to turn their head slightly to one side (chosen at random). The next frame must show the same
 * person, turned that way, and pass the anti-spoofing check again. A held-up photo cannot follow
 * the instruction, and a pre-recorded video does not know which side will be asked for.
 *
 * The challenge is a short-lived HMAC token, so no server-side storage is needed:
 * FCHAL:{orgId}:{guardId}:{kind}:{targetId}:{direction}:{baseYaw}:{nonce}:{expiresAtMs}:{sig}
 */

const PREFIX = 'FCHAL';
const DEFAULT_TTL_SECONDS = 25;

export const livenessConfig = () => ({
  ttlSeconds: Number(process.env.FACE_CHALLENGE_TTL_SECONDS || DEFAULT_TTL_SECONDS),
  // How far the head must turn, as nose offset over eye distance (about 10-15 degrees).
  minTurn: Number(process.env.FACE_CHALLENGE_MIN_TURN || 0.12),
  // Head-turn step can be switched off for troubleshooting; anti-spoofing still runs.
  enabled: String(process.env.FACE_CHALLENGE_ENABLED || 'true').toLowerCase() !== 'false',
});

function sign(secret, base) {
  return crypto.createHmac('sha256', secret).update(base).digest('hex').slice(0, 24);
}

/** direction is from the person's point of view: LEFT means they turn to their own left. */
export function issueLivenessChallenge({ orgId, guardId, kind, targetId, baseYaw, nowMs = Date.now() }) {
  const { ttlSeconds } = livenessConfig();
  const direction = crypto.randomInt(0, 2) === 0 ? 'LEFT' : 'RIGHT';
  const nonce = crypto.randomBytes(6).toString('hex');
  const expiresAtMs = nowMs + ttlSeconds * 1000;
  const yaw = Number(baseYaw || 0).toFixed(4);
  const base = [PREFIX, orgId, guardId, kind, targetId, direction, yaw, nonce, expiresAtMs].map(String).join(':');
  return {
    token: `${base}:${sign(getActiveVisitorFaceTokenSecret(), base)}`,
    direction,
    expiresInSec: ttlSeconds,
  };
}

export function verifyLivenessChallenge(rawToken, { orgId, guardId, nowMs = Date.now() }) {
  const parts = String(rawToken || '').trim().split(':');
  if (parts.length !== 10 || parts[0] !== PREFIX) {
    throw new HttpError(400, 'Invalid face check. Please scan again.');
  }
  const [, tOrg, tGuard, kind, targetId, direction, yawStr, , expStr, signature] = parts;
  const base = parts.slice(0, 9).join(':');
  const expected = Buffer.from(sign(getActiveVisitorFaceTokenSecret(), base), 'hex');
  const provided = Buffer.from(signature, 'hex');
  if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
    throw new HttpError(400, 'Invalid face check. Please scan again.');
  }
  if (String(tOrg) !== String(orgId) || String(tGuard) !== String(guardId)) {
    throw new HttpError(403, 'This face check belongs to a different gate session.');
  }
  if (nowMs > Number(expStr)) {
    const err = new HttpError(410, 'The face check timed out. Please scan again.');
    err.code = 'FACE_CHALLENGE_EXPIRED';
    throw err;
  }
  return { kind, targetId, direction, baseYaw: Number(yawStr) };
}

/**
 * Did the head turn the requested way? Photos are unmirrored, so when a person turns to their own
 * left the nose moves toward the right of the image and yaw increases.
 */
export function headTurnSatisfied({ direction, baseYaw, yaw }) {
  const { minTurn } = livenessConfig();
  const delta = Number(yaw) - Number(baseYaw);
  return direction === 'LEFT' ? delta >= minTurn : delta <= -minTurn;
}
