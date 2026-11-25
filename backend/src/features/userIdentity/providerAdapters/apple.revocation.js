import jwt from 'jsonwebtoken';
import config from '../../../config/config.js';
import logger from '../../../utils/logger.utils.js';

/**
 * Sign in with Apple token lifecycle.
 *
 * App Store Review Guideline 5.1.1(v): apps that support Sign in with Apple must revoke the user's
 * Apple tokens when the account is deleted. Apple only issues a refresh token in exchange for the
 * short-lived `authorizationCode` returned at sign-in, so the code is exchanged at login and the
 * refresh token is kept on the user's Apple identity until the account is deleted.
 *
 * Everything here is best-effort and a no-op until APPLE_TEAM_ID, APPLE_KEY_ID and
 * APPLE_PRIVATE_KEY (the .p8 contents) are configured; it never blocks sign-in or deletion.
 */
const APPLE_AUTH_BASE = 'https://appleid.apple.com/auth';

export function isAppleRevocationConfigured() {
  const { appleTeamId, appleKeyId, applePrivateKey } = config.sso || {};
  return Boolean(appleTeamId && appleKeyId && applePrivateKey);
}

function buildClientSecret() {
  const { appleTeamId, appleKeyId, applePrivateKey, appleNativeClientId } = config.sso;
  return jwt.sign({}, applePrivateKey, {
    algorithm: 'ES256',
    expiresIn: '10m',
    audience: 'https://appleid.apple.com',
    issuer: appleTeamId,
    subject: appleNativeClientId,
    keyid: appleKeyId,
  });
}

async function postForm(endpoint, params) {
  const response = await fetch(`${APPLE_AUTH_BASE}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(10000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Apple ${endpoint} failed with ${response.status}: ${text.slice(0, 200)}`);
  }
  return text ? JSON.parse(text) : {};
}

/** Exchanges a sign-in authorization code for a refresh token. Returns null when unavailable. */
export async function exchangeAuthorizationCode(authorizationCode) {
  if (!authorizationCode || !isAppleRevocationConfigured()) return null;
  try {
    const result = await postForm('token', {
      client_id: config.sso.appleNativeClientId,
      client_secret: buildClientSecret(),
      code: authorizationCode,
      grant_type: 'authorization_code',
    });
    return result.refresh_token || null;
  } catch (error) {
    logger.warn(`Apple authorization code exchange failed: ${error.message}`);
    return null;
  }
}

/** Revokes a refresh token with Apple. Returns true when revoked. */
export async function revokeRefreshToken(refreshToken) {
  if (!refreshToken || !isAppleRevocationConfigured()) return false;
  try {
    await postForm('revoke', {
      client_id: config.sso.appleNativeClientId,
      client_secret: buildClientSecret(),
      token: refreshToken,
      token_type_hint: 'refresh_token',
    });
    return true;
  } catch (error) {
    logger.warn(`Apple token revocation failed: ${error.message}`);
    return false;
  }
}
