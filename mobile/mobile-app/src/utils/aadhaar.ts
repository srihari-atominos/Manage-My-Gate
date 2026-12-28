/**
 * Shared Aadhaar Number utilities (Mobile).
 * Storage format: 12 raw digits ("123456789012").
 * Input display format: "1234 5678 9012".
 * Masked display format: "XXXX XXXX 9012".
 */

const AADHAAR_DIGITS_REGEX = /^\d{12}$/;
const AADHAAR_LABEL_PREFIX_REGEX = /^(aadhaa?r\s*(card|no|number)?\s*[:\-]\s*)/i;

export const stripIdProofPrefix = (value?: string | null): string =>
  String(value ?? '')
    .trim()
    .replace(AADHAAR_LABEL_PREFIX_REGEX, '')
    .trim();

export const normalizeAadhaar = (value?: string | null): string =>
  stripIdProofPrefix(value).replace(/[\s-]/g, '');

export const formatAadhaarInput = (value?: string | null): string => {
  const digits = stripIdProofPrefix(value).replace(/\D/g, '').slice(0, 12);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
};

export const isValidAadhaar = (value?: string | null): boolean =>
  AADHAAR_DIGITS_REGEX.test(normalizeAadhaar(value));

export const maskAadhaar = (value?: string | null): string => {
  const digits = normalizeAadhaar(value);
  if (!digits) return '';
  if (digits.length < 4) return 'XXXX';
  return `XXXX XXXX ${digits.slice(-4)}`;
};

export const formatAadhaarDisplay = (
  value?: string | null,
  options: { canViewFull?: boolean } = {}
): string => {
  if (!value) return '';
  const digits = normalizeAadhaar(value);
  if (!AADHAAR_DIGITS_REGEX.test(digits)) {
    return stripIdProofPrefix(value);
  }
  return options.canViewFull ? formatAadhaarInput(digits) : maskAadhaar(digits);
};
