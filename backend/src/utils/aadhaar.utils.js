import crypto from 'crypto';
import config from '../config/config.js';

/**
 * Shared Aadhaar Number helpers (Backend).
 * Normalized storage format: 12 raw digits (e.g. "123456789012").
 * Display format: "1234 5678 9012" (full, admins only) or "XXXX XXXX 9012" (masked).
 */

const AADHAAR_DIGITS_REGEX = /^\d{12}$/;
const AADHAAR_LABEL_PREFIX_REGEX = /^(aadhaa?r\s*(card|no|number)?\s*[:\-]\s*)/i;

/**
 * Strip optional "Aadhaar Card:" label prefix, spaces, and hyphens.
 * Returns normalized string (12 digits when valid Aadhaar, otherwise cleaned input).
 */
export const stripIdProofPrefix = (value) =>
  String(value ?? '')
    .trim()
    .replace(AADHAAR_LABEL_PREFIX_REGEX, '')
    .trim();

export const normalizeAadhaar = (value) => {
  const cleaned = stripIdProofPrefix(value).replace(/[\s-]/g, '');
  return cleaned;
};

export const isValidAadhaar = (value) => AADHAAR_DIGITS_REGEX.test(normalizeAadhaar(value));

export const formatAadhaar = (value) => {
  const digits = normalizeAadhaar(value);
  if (!digits) return '';
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
};

export const maskAadhaar = (value) => {
  const digits = normalizeAadhaar(value);
  if (!digits) return '';
  if (digits.length < 4) return 'XXXX';
  return `XXXX XXXX ${digits.slice(-4)}`;
};

export const getAadhaarDisplay = (value, { canViewFull = false } = {}) => {
  if (!value) return '';
  if (!isValidAadhaar(value)) return String(value).trim();
  return canViewFull ? formatAadhaar(value) : maskAadhaar(value);
};

export const isAadhaarType = (idProofType) =>
  !idProofType || /aadhaa?r/i.test(String(idProofType));

const getAadhaarSecret = () => {
  const raw = config.vaultEncryptionKey || config.encryptionKey || config.jwt?.secret || 'dev-aadhaar-fallback-key';
  return crypto.createHash('sha256').update(String(raw)).digest();
};

/**
 * Deterministic keyed HMAC-SHA256 hash of a normalized 12-digit Aadhaar number for duplicate checks.
 */
export const hashAadhaar = (value) => {
  const digits = normalizeAadhaar(value);
  if (!digits) return '';
  return crypto.createHmac('sha256', getAadhaarSecret()).update(digits).digest('hex');
};

/**
 * Encrypts a normalized Aadhaar number with AES-256-GCM.
 */
export const encryptAadhaar = (value) => {
  const digits = normalizeAadhaar(value);
  if (!digits) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAadhaarSecret(), iv);
  const enc = Buffer.concat([cipher.update(digits, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
};

/**
 * Decrypts an AES-256-GCM encrypted Aadhaar string back to 12 digits.
 */
export const decryptAadhaar = (payload) => {
  if (!payload || typeof payload !== 'string') return '';
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getAadhaarSecret(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
};

export default {
  stripIdProofPrefix,
  normalizeAadhaar,
  isValidAadhaar,
  formatAadhaar,
  maskAadhaar,
  getAadhaarDisplay,
  isAadhaarType,
  hashAadhaar,
  encryptAadhaar,
  decryptAadhaar,
};
