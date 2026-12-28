/**
 * Shared Aadhaar Number utilities (Web Frontend).
 * Storage format: 12 raw digits ("123456789012").
 * Input display format: "1234 5678 9012".
 * Masked display format: "XXXX XXXX 9012".
 */

const AADHAAR_DIGITS_REGEX = /^\d{12}$/
const AADHAAR_LABEL_PREFIX_REGEX = /^(aadhaa?r\s*(card|no|number)?\s*[:\-]\s*)/i

export const stripIdProofPrefix = (value) =>
  String(value ?? '')
    .trim()
    .replace(AADHAAR_LABEL_PREFIX_REGEX, '')
    .trim()

export const normalizeAadhaar = (value) =>
  stripIdProofPrefix(value).replace(/[\s-]/g, '')

export const formatAadhaarInput = (value) => {
  const digits = stripIdProofPrefix(value).replace(/\D/g, '').slice(0, 12)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim()
}

export const isValidAadhaar = (value) =>
  AADHAAR_DIGITS_REGEX.test(normalizeAadhaar(value))

export const maskAadhaar = (value) => {
  const digits = normalizeAadhaar(value)
  if (!digits) return ''
  if (digits.length < 4) return 'XXXX'
  return `XXXX XXXX ${digits.slice(-4)}`
}

export const formatAadhaarDisplay = (value, { canViewFull = false } = {}) => {
  if (!value) return ''
  const digits = normalizeAadhaar(value)
  if (!AADHAAR_DIGITS_REGEX.test(digits)) {
    return stripIdProofPrefix(value)
  }
  return canViewFull ? formatAadhaarInput(digits) : maskAadhaar(digits)
}
