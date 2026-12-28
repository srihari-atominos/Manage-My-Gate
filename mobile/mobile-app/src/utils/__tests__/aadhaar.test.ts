import {
  formatAadhaarDisplay,
  formatAadhaarInput,
  isValidAadhaar,
  maskAadhaar,
  normalizeAadhaar,
  stripIdProofPrefix,
} from '../aadhaar';

describe('aadhaar utilities', () => {
  it('strips legacy label prefix, spaces, and hyphens when normalizing', () => {
    expect(normalizeAadhaar('Aadhaar Card: 1234 5678 9012')).toBe('123456789012');
    expect(normalizeAadhaar('1234-5678-9012')).toBe('123456789012');
    expect(stripIdProofPrefix('Aadhaar: 1234 5678 9012')).toBe('1234 5678 9012');
  });

  it('formats live input as XXXX XXXX XXXX up to 12 digits', () => {
    expect(formatAadhaarInput('1234567890123456')).toBe('1234 5678 9012');
    expect(formatAadhaarInput('12ab3456')).toBe('1234 56');
  });

  it('validates exactly 12 numeric digits', () => {
    expect(isValidAadhaar('1234 5678 9012')).toBe(true);
    expect(isValidAadhaar('123456789012')).toBe(true);
    expect(isValidAadhaar('12345678901')).toBe(false);
    expect(isValidAadhaar('12345678901a')).toBe(false);
    expect(isValidAadhaar('')).toBe(false);
  });

  it('masks by default and reveals full only when canViewFull is true', () => {
    expect(maskAadhaar('123456789012')).toBe('XXXX XXXX 9012');
    expect(formatAadhaarDisplay('123456789012', { canViewFull: false })).toBe('XXXX XXXX 9012');
    expect(formatAadhaarDisplay('123456789012', { canViewFull: true })).toBe('1234 5678 9012');
    expect(formatAadhaarDisplay('ABCDE1234F', { canViewFull: false })).toBe('ABCDE1234F');
  });
});
