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

export default {
  stripIdProofPrefix,
  normalizeAadhaar,
  isValidAadhaar,
  formatAadhaar,
  maskAadhaar,
  getAadhaarDisplay,
  isAadhaarType,
};
