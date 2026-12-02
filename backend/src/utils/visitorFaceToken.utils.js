import crypto from 'crypto';
import HttpError from './httpError.utils.js';

const SIGNATURE_HEX_LENGTH = 16;
const DEFAULT_TTL_SECONDS = 120;

export function getActiveVisitorFaceTokenSecret() {
  let secret = process.env.FACE_TOKEN_SECRET || process.env.QR_HMAC_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new HttpError(
      500,
      'Cryptographic configuration error: FACE_TOKEN_SECRET or QR_HMAC_SECRET must be configured in production.'
    );
  }
  secret = secret || process.env.JWT_SECRET || 'dev-face-token-secret';
  if (process.env.NODE_ENV === 'production' && (secret === 'dev-face-token-secret' || secret.length < 32)) {
    throw new HttpError(500, 'Visitor face token secret does not meet security requirements.');
  }
  return secret;
}

function hmac16(secret, message) {
  return crypto.createHmac('sha256', secret).update(message).digest('hex').slice(0, SIGNATURE_HEX_LENGTH);
}

/**
 * Short-lived HMAC-signed token proving 1-to-1 face verification for a specific VisitorPass.
 * Format: VFACE:{orgId}:{passId}:{guardId}:{nonce}:{expiresAtMs}:{sig16}
 */
export function signVisitorFaceToken({
  orgId,
  passId,
  guardId,
  ttlSeconds = Number(process.env.FACE_TOKEN_TTL_SECONDS || DEFAULT_TTL_SECONDS),
  nowMs = Date.now(),
  secret = getActiveVisitorFaceTokenSecret(),
}) {
  if (!orgId || !passId || !guardId) {
    throw new HttpError(400, 'orgId, passId, and guardId are required to issue a visitor face token.');
  }
  const nonce = crypto.randomBytes(8).toString('hex');
  const expiresAtMs = nowMs + Math.max(10, ttlSeconds) * 1000;
  const payload = `VFACE:${String(orgId)}:${String(passId)}:${String(guardId)}:${nonce}:${expiresAtMs}`;
  return `${payload}:${hmac16(secret, payload)}`;
}

export function parseVisitorFaceToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const trimmed = rawToken.trim();
  if (!trimmed.startsWith('VFACE:')) return null;

  const parts = trimmed.split(':');
  if (parts.length !== 7) {
    throw new HttpError(401, 'Malformed visitor face verification token.');
  }
  const [, orgId, passId, guardId, nonce, expiresAtStr, signature] = parts;
  const expiresAtMs = Number(expiresAtStr);
  if (!orgId || !passId || !guardId || !nonce || !Number.isFinite(expiresAtMs) || !/^[0-9a-fA-F]{16}$/.test(signature)) {
    throw new HttpError(401, 'Malformed visitor face verification token.');
  }
  return {
    orgId,
    passId,
    guardId,
    nonce,
    expiresAtMs,
    signature,
    signedBase: `VFACE:${orgId}:${passId}:${guardId}:${nonce}:${expiresAtStr}`,
  };
}

export function verifyVisitorFaceToken(rawToken, { orgId, passId, guardId, nowMs = Date.now() } = {}) {
  const parsed = parseVisitorFaceToken(rawToken);
  if (!parsed) {
    throw new HttpError(401, 'Invalid visitor face verification token.');
  }
  if (orgId && String(parsed.orgId) !== String(orgId)) {
    throw new HttpError(403, 'Visitor face token does not belong to this organization.');
  }
  if (passId && String(parsed.passId) !== String(passId)) {
    throw new HttpError(403, 'Visitor face token does not match this visitor pass.');
  }
  if (guardId && String(parsed.guardId) !== String(guardId)) {
    throw new HttpError(403, 'Visitor face token was issued to a different guard.');
  }
  if (nowMs > parsed.expiresAtMs) {
    throw new HttpError(401, 'Visitor face verification token expired. Please scan again.');
  }

  const secrets = [getActiveVisitorFaceTokenSecret()];
  if (process.env.FACE_TOKEN_SECRET_PREVIOUS) secrets.push(process.env.FACE_TOKEN_SECRET_PREVIOUS);

  const provided = Buffer.from(parsed.signature, 'hex');
  const valid = secrets.some((secret) => {
    const expected = Buffer.from(hmac16(secret, parsed.signedBase), 'hex');
    return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
  });
  if (!valid) {
    throw new HttpError(401, 'Invalid or tampered visitor face verification token.');
  }
  return parsed;
}
