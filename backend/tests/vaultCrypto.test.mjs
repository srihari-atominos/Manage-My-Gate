import test from 'node:test';
import assert from 'node:assert/strict';

process.env.VAULT_ENCRYPTION_KEY = 'v'.repeat(40);
process.env.ENCRYPTION_KEY = 'e'.repeat(40);
const { encryptGCM, decryptGCM } = await import('../src/features/integrationHub/utils/crypto.util.js');

test('per-community key round-trips', () => {
  const enc = encryptGCM('123456789012', 'orgA');
  assert.equal(decryptGCM(enc.encryptedValue, enc.iv, enc.authTag, 'orgA'), '123456789012');
});

test('another community cannot decrypt', () => {
  const enc = encryptGCM('123456789012', 'orgA');
  assert.throws(() => decryptGCM(enc.encryptedValue, enc.iv, enc.authTag, 'orgB'));
});

test('legacy (no org) data still decrypts with the master key', () => {
  const enc = encryptGCM('secret');
  assert.equal(decryptGCM(enc.encryptedValue, enc.iv, enc.authTag), 'secret');
  assert.throws(() => decryptGCM(enc.encryptedValue, enc.iv, enc.authTag, 'orgA'));
});

test('no fallback to the general ENCRYPTION_KEY', async () => {
  delete process.env.VAULT_ENCRYPTION_KEY;
  const mod = await import('../src/features/integrationHub/utils/crypto.util.js?nofallback');
  // config was already loaded with the vault key; with neither source set the util must refuse.
  const cfg = (await import('../src/config/config.js')).default;
  const saved = cfg.vaultEncryptionKey;
  cfg.vaultEncryptionKey = undefined;
  assert.throws(() => mod.encryptGCM('x'), /VAULT_ENCRYPTION_KEY/);
  cfg.vaultEncryptionKey = saved;
});
