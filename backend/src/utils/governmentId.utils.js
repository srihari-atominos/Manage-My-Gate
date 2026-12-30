import { isAadhaarType, isValidAadhaar, stripIdProofPrefix } from './aadhaar.utils.js';

/** The government IDs a gate accepts, by the name the apps send. The mobile app checks the same shapes while typing. */
const GOVERNMENT_IDS = [
  { is: (type) => Boolean(type) && isAadhaarType(type), valid: isValidAadhaar, message: 'Aadhaar number must contain exactly 12 digits' },
  { is: (type) => /^pan\b/i.test(type), valid: (id) => /^[A-Z]{5}\d{4}[A-Z]$/.test(id), message: 'PAN must look like ABCDE1234F' },
  { is: (type) => /voter/i.test(type), valid: (id) => /^[A-Z]{3}\d{7}$/.test(id), message: 'Voter ID must look like ABC1234567' },
  {
    is: (type) => /ration/i.test(type),
    valid: (id) => /^(?=.*\d)[A-Z0-9]{8,16}$/.test(id),
    message: 'Ration card number must be 8 to 16 letters and digits',
  },
  {
    is: (type) => /driving/i.test(type),
    valid: (id) => /^[A-Z]{2}\d{2}[A-Z0-9]{9,12}$/.test(id),
    message: 'Driving licence number must look like KA01 20110012345',
  },
];

const knownId = (type) => GOVERNMENT_IDS.find((id) => id.is(String(type ?? '').trim()));

/** Without spaces and hyphens, in capitals: how a number is stored and compared with the blacklist. */
export const normalizeGovernmentId = (value) => stripIdProofPrefix(value).replace(/[\s-]/g, '').toUpperCase();

/** What is wrong with the number for this kind of ID, or null. A kind the gate does not know is not checked. */
export const governmentIdProblem = (type, value) => {
  const known = knownId(type);
  return known && !known.valid(normalizeGovernmentId(value)) ? known.message : null;
};

/** Enough for a resident to compare with the card, and no more. */
export const maskGovernmentId = (value) => {
  const id = normalizeGovernmentId(value);
  return id.length > 4 ? `•••• ${id.slice(-4)}` : id && '••••';
};
