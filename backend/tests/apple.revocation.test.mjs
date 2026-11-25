import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
process.env.APPLE_TEAM_ID = 'TEAM123456';
process.env.APPLE_KEY_ID = 'KEY1234567';
process.env.APPLE_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\n');

const calls = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url, body: new URLSearchParams(opts.body) });
  return { ok: true, text: async () => (url.endsWith('/token') ? JSON.stringify({ refresh_token: 'RT-1' }) : '') };
};

const { isAppleRevocationConfigured, exchangeAuthorizationCode, revokeRefreshToken } = await import(
  '../src/features/userIdentity/providerAdapters/apple.revocation.js'
);

test('Apple revocation (Guideline 5.1.1(v))', async (t) => {
  await t.test('is configured when team, key id and private key are present', () => {
    assert.equal(isAppleRevocationConfigured(), true);
  });

  await t.test('exchanges the authorization code for a refresh token with a valid ES256 client secret', async () => {
    assert.equal(await exchangeAuthorizationCode('code-1'), 'RT-1');
    const { url, body } = calls.at(-1);
    assert.equal(url, 'https://appleid.apple.com/auth/token');
    assert.equal(body.get('grant_type'), 'authorization_code');
    const decoded = jwt.decode(body.get('client_secret'), { complete: true });
    assert.equal(decoded.header.alg, 'ES256');
    assert.equal(decoded.header.kid, 'KEY1234567');
    assert.equal(decoded.payload.iss, 'TEAM123456');
    assert.equal(decoded.payload.aud, 'https://appleid.apple.com');
  });

  await t.test('revokes the refresh token', async () => {
    assert.equal(await revokeRefreshToken('RT-1'), true);
    const { url, body } = calls.at(-1);
    assert.equal(url, 'https://appleid.apple.com/auth/revoke');
    assert.equal(body.get('token'), 'RT-1');
  });

  await t.test('never throws when Apple fails (must not block account deletion)', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => 'boom' });
    assert.equal(await revokeRefreshToken('RT-1'), false);
    assert.equal(await exchangeAuthorizationCode('code-1'), null);
  });
});
