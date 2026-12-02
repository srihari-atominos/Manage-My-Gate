import crypto from 'crypto';
import HttpError from '../../utils/httpError.utils.js';

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const CURRENT_KEY_VERSION = Number(process.env.FACE_ENCRYPTION_KEY_VERSION || 1);

function deriveKey32(rawSecret) {
  return crypto.createHash('sha256').update(String(rawSecret), 'utf8').digest();
}

function getEncryptionKeys() {
  const primary =
    process.env.FACE_ENCRYPTION_KEY ||
    process.env.VAULT_ENCRYPTION_KEY ||
    process.env.ENCRYPTION_KEY;

  if (!primary && process.env.NODE_ENV === 'production') {
    throw new HttpError(
      500,
      'Cryptographic configuration error: FACE_ENCRYPTION_KEY or ENCRYPTION_KEY is required in production.'
    );
  }

  const keys = new Map();
  keys.set(CURRENT_KEY_VERSION, deriveKey32(primary || 'dev-face-encryption-key'));

  if (process.env.FACE_ENCRYPTION_KEY_PREVIOUS) {
    const prevVersion = Number(process.env.FACE_ENCRYPTION_KEY_PREVIOUS_VERSION || Math.max(0, CURRENT_KEY_VERSION - 1));
    keys.set(prevVersion, deriveKey32(process.env.FACE_ENCRYPTION_KEY_PREVIOUS));
  }
  return keys;
}

/**
 * Encrypts a 128-d float32 embedding vector using AES-256-GCM.
 */
export function encryptEmbedding(embedding) {
  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new HttpError(400, 'Embedding vector must be a non-empty array.');
  }
  const keys = getEncryptionKeys();
  const key = keys.get(CURRENT_KEY_VERSION);
  const floatBuf = Buffer.from(Float32Array.from(embedding).buffer);

  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(floatBuf), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    cipherText: encrypted.toString('base64'),
    keyVersion: CURRENT_KEY_VERSION,
  };
}

/**
 * Decrypts an AES-256-GCM encrypted embedding object back into a float array.
 */
export function decryptEmbedding(record) {
  if (!record || !record.iv || !record.authTag || !record.cipherText) {
    throw new HttpError(500, 'Corrupted encrypted face embedding record.');
  }
  const keys = getEncryptionKeys();
  const version = Number(record.keyVersion || 1);
  const key = keys.get(version) || keys.get(CURRENT_KEY_VERSION);
  if (!key) {
    throw new HttpError(500, `Missing decryption key for embedding keyVersion ${version}.`);
  }

  const decipher = crypto.createDecipheriv(ALGO, key, Buffer.from(record.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(record.authTag, 'hex'));
  const plainBuf = Buffer.concat([
    decipher.update(Buffer.from(record.cipherText, 'base64')),
    decipher.final(),
  ]);

  const floatCount = Math.floor(plainBuf.byteLength / 4);
  const floats = new Float32Array(plainBuf.buffer, plainBuf.byteOffset, floatCount);
  return Array.from(floats);
}
