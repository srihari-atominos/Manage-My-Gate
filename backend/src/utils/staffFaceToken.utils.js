import crypto from 'crypto';
import HttpError from './httpError.utils.js';

const SIGNATURE_HEX_LENGTH = 16;
const DEFAULT_TTL_SECONDS = 120;

/**
 * Returns the active HMAC secret for short-lived face verification tokens.
 */
export function getActiveFaceTokenSecret() {
  let secret = process.env.FACE_TOKEN_SECRET || process.env.QR_HMAC_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new HttpError(
      500,
      'Cryptographic configuration error: FACE_TOKEN_SECRET or QR_HMAC_SECRET must be configured in production.'
    );
  }
  secret = secret || process.env.JWT_SECRET || 'dev-face-token-secret';
  if (process.env.NODE_ENV === 'production' && (secret === 'dev-face-token-secret' || secret.length < 32)) {
    throw new HttpError(500, 'Face token cryptographic secret does not meet security requirements.');
  }
  return secret;
}

function hmac16(secret, message) {
  return crypto.createHmac('sha256', secret).update(message).digest('hex').slice(0, SIGNATURE_HEX_LENGTH);
}

/**
 * Issues a short-lived, org-bound and guard-bound HMAC-signed token proving server-side face identification.
 * Format: FACE:{orgId}:{technicianId}:{guardId}:{nonce}:{expiresAtMs}:{sig16}
 */
export function signFaceVerificationToken({
  orgId,
  technicianId,
  guardId,
  ttlSeconds = Number(process.env.FACE_TOKEN_TTL_SECONDS || DEFAULT_TTL_SECONDS),
  nowMs = Date.now(),
  secret = getActiveFaceTokenSecret(),
}) {
  if (!orgId || !technicianId || !guardId) {
    throw new HttpError(400, 'orgId, technicianId, and guardId are required to issue a face verification token.');
  }
  const nonce = crypto.randomBytes(8).toString('hex');
  const expiresAtMs = nowMs + Math.max(10, ttlSeconds) * 1000;
  const payload = `FACE:${String(orgId)}:${String(technicianId)}:${String(guardId)}:${nonce}:${expiresAtMs}`;
  const sig = hmac16(secret, payload);
  return `${payload}:${sig}`;
}

/**
 * Parses a FACE verification token string without verifying its signature.
 */
export function parseFaceVerificationToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const trimmed = rawToken.trim();
  if (!trimmed.startsWith('FACE:')) return null;

  const parts = trimmed.split(':');
  if (parts.length !== 7) {
    throw new HttpError(401, 'Malformed face verification token.');
  }
  const [, orgId, technicianId, guardId, nonce, expiresAtStr, signature] = parts;
  const expiresAtMs = Number(expiresAtStr);
  if (!orgId || !technicianId || !guardId || !nonce || !Number.isFinite(expiresAtMs) || !/^[0-9a-fA-F]{16}$/.test(signature)) {
    throw new HttpError(401, 'Malformed face verification token.');
  }

  return {
    orgId,
    technicianId,
    guardId,
    nonce,
    expiresAtMs,
    signature,
    signedBase: `FACE:${orgId}:${technicianId}:${guardId}:${nonce}:${expiresAtStr}`,
  };
}

/**
 * Verifies a FACE verification token in constant time, enforcing orgId, guardId, and expiry.
 */
export function verifyFaceVerificationToken(rawToken, { orgId, guardId, nowMs = Date.now() } = {}) {
  const parsed = parseFaceVerificationToken(rawToken);
  if (!parsed) {
    throw new HttpError(401, 'Invalid face verification token.');
  }

  if (orgId && String(parsed.orgId) !== String(orgId)) {
    throw new HttpError(403, 'Face verification token does not belong to this organization.');
  }
  if (guardId && String(parsed.guardId) !== String(guardId)) {
    throw new HttpError(403, 'Face verification token was issued to a different guard.');
  }
  if (nowMs > parsed.expiresAtMs) {
    throw new HttpError(401, 'Face verification token has expired. Please scan the staff face again.');
  }

  const secrets = [getActiveFaceTokenSecret()];
  if (process.env.FACE_TOKEN_SECRET_PREVIOUS) secrets.push(process.env.FACE_TOKEN_SECRET_PREVIOUS);
  if (process.env.QR_HMAC_SECRET_PREVIOUS) secrets.push(process.env.QR_HMAC_SECRET_PREVIOUS);

  const provided = Buffer.from(parsed.signature, 'hex');
  const valid = secrets.some((secret) => {
    const expected = Buffer.from(hmac16(secret, parsed.signedBase), 'hex');
    return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
  });

  if (!valid) {
    throw new HttpError(401, 'Invalid or tampered face verification token signature.');
  }

  return parsed;
}
