import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Normalizes an incoming raw phone string to canonical E.164 format.
 * @param {string} rawPhone - The input phone number string.
 * @param {string} [defaultCountry='IN'] - Fallback country code if rawPhone lacks country prefix.
 * @returns {string|null} Canonical E.164 formatted string (e.g. "+919876543210") or fallback format.
 */
export function normalizePhone(rawPhone, defaultCountry = 'IN') {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  const trimmed = rawPhone.trim();
  if (!trimmed) return null;

  // Development Fallback for local testing numbers (e.g., 9999999999, 999999999, 9876543210, 1234567890)
  if (process.env.NODE_ENV !== 'production') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits === '999999999' || digits === '9999999999') {
      return '+919999999999';
    }
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      return `+91${last10}`;
    }
  }

  try {
    const phoneNumber = parsePhoneNumberFromString(trimmed, defaultCountry);
    const compactInternational = trimmed.replace(/[\s().-]/g, '');
    const hasRepeatedNationalDigits = /^(?:\+?\d{1,3})?(\d)\1{6,}$/.test(compactInternational);
    const isExplicitPossibleInternational = trimmed.startsWith('+')
      && /^\+[\d\s().-]+$/.test(trimmed)
      && phoneNumber?.isPossible()
      && !hasRepeatedNationalDigits;
    if (phoneNumber && (phoneNumber.isValid() || isExplicitPossibleInternational)) {
      return phoneNumber.format('E.164');
    }
  } catch (err) {
    // If parsing fails, fall back below
  }

  return null;
}

/**
 * All stored spellings a phone may have: E.164, E.164 without its + (blacklist entries saved by
 * earlier releases), and the legacy bare national digits (visitor records before E.164). Used for exact-match lookups such as blacklist.
 * @param {string} rawPhone
 * @param {string} [defaultCountry='IN']
 * @returns {string[]}
 */
export function phoneVariants(rawPhone, defaultCountry = 'IN') {
  if (!rawPhone || typeof rawPhone !== 'string' || !rawPhone.trim()) return [];
  const variants = new Set([rawPhone.trim()]);
  const e164 = normalizePhone(rawPhone, defaultCountry);
  if (e164) {
    variants.add(e164);
    variants.add(e164.slice(1));
    const parsed = parsePhoneNumberFromString(e164);
    if (parsed?.nationalNumber) variants.add(String(parsed.nationalNumber));
  }
  return [...variants];
}

/**
 * express-validator helpers for optional visitor-style phone fields:
 * accept any valid number (bare numbers read as `defaultCountry`) and store E.164.
 */
export const isNormalizablePhone = (value) => Boolean(normalizePhone(value));
export const toE164OrSelf = (value) => (value ? normalizePhone(value) || value : value);

/**
 * Safely masks a phone number for logging output.
 * E.g., "+919876543210" -> "+91*****3210"
 * @param {string} phone
 * @returns {string}
 */
export function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return '';
  const trimmed = phone.trim();
  if (trimmed.length <= 4) return '****';
  
  const visibleTail = 4;
  if (trimmed.startsWith('+')) {
    const countryPrefix = trimmed.slice(0, 3);
    const middleLength = trimmed.length - countryPrefix.length - visibleTail;
    if (middleLength <= 0) return countryPrefix + '****';
    return countryPrefix + '*'.repeat(middleLength) + trimmed.slice(-visibleTail);
  }

  const maskedLength = trimmed.length - visibleTail;
  return '*'.repeat(maskedLength) + trimmed.slice(-visibleTail);
}

/**
 * Safely masks an email address for logging output.
 * E.g., "john.doe@example.com" -> "j***e@example.com"
 * @param {string} email
 * @returns {string}
 */
export function maskEmail(email) {
  if (!email || typeof email !== 'string' || !email.includes('@')) return '****';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0]}*@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export default {
  phoneVariants,
  normalizePhone,
  maskPhone,
  maskEmail,
};
