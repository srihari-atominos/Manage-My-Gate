import { formatAadhaarInput, isValidAadhaar, stripIdProofPrefix } from '@/src/utils/aadhaar';

/** Stored in English, by the names the pass forms already use. */
export const GOVERNMENT_ID_TYPES = ['Aadhaar Card', 'PAN Card', 'Voter ID', 'Ration Card', 'Driving License', 'Other'] as const;
export type GovernmentIdType = (typeof GOVERNMENT_ID_TYPES)[number];

interface GovernmentId {
  /** What the list and the details screens call it. */
  name: string;
  label: string;
  placeholder: string;
  keyboard: 'number-pad' | 'default';
  maxLength: number;
  format: (raw: string) => string;
  /** Takes the number as it is stored: capitals, no spaces. */
  valid: (id: string) => boolean;
  problem: string;
}

const bare = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Keeps only what fits the card: "A" takes a letter, "9" a digit. */
const fit = (raw: string, shape: string) => {
  let out = '';
  for (const char of bare(raw)) {
    const slot = shape[out.length];
    if (!slot) break;
    if (slot === 'A' ? /[A-Z]/.test(char) : /\d/.test(char)) out += char;
  }
  return out;
};

/** The server checks the same shapes (backend `governmentId.utils.js`). */
export const GOVERNMENT_IDS: Record<GovernmentIdType, GovernmentId> = {
  'Aadhaar Card': {
    name: 'Aadhaar card',
    label: 'Aadhaar number',
    placeholder: '1234 5678 9012',
    keyboard: 'number-pad',
    maxLength: 14,
    format: formatAadhaarInput,
    valid: isValidAadhaar,
    problem: 'Aadhaar number must contain exactly 12 digits.',
  },
  'PAN Card': {
    name: 'PAN card',
    label: 'PAN number',
    placeholder: 'ABCDE1234F',
    keyboard: 'default',
    maxLength: 10,
    format: (raw) => fit(raw, 'AAAAA9999A'),
    valid: (id) => /^[A-Z]{5}\d{4}[A-Z]$/.test(id),
    problem: 'Enter all 10 characters of the PAN, like ABCDE1234F.',
  },
  'Voter ID': {
    name: 'Voter ID',
    label: 'Voter ID number',
    placeholder: 'ABC1234567',
    keyboard: 'default',
    maxLength: 10,
    format: (raw) => fit(raw, 'AAA9999999'),
    valid: (id) => /^[A-Z]{3}\d{7}$/.test(id),
    problem: 'Enter 3 letters and 7 digits, like ABC1234567.',
  },
  'Ration Card': {
    name: 'Ration card',
    label: 'Ration card number',
    // Every state numbers these differently.
    placeholder: '123456789012',
    keyboard: 'default',
    maxLength: 16,
    format: (raw) => bare(raw).slice(0, 16),
    valid: (id) => /^(?=.*\d)[A-Z0-9]{8,16}$/.test(id),
    problem: 'Enter the ration card number, 8 to 16 letters and digits.',
  },
  'Driving License': {
    name: 'Driving licence',
    label: 'Driving licence number',
    placeholder: 'KA01 20110012345',
    keyboard: 'default',
    maxLength: 17,
    format: (raw) => {
      const start = fit(raw, 'AA99');
      const id = start.length === 4 ? bare(raw).slice(0, 16) : start;
      return id.length > 4 ? `${id.slice(0, 4)} ${id.slice(4)}` : id;
    },
    valid: (id) => /^[A-Z]{2}\d{2}[A-Z0-9]{9,12}$/.test(id),
    problem: 'Enter the full licence number, like KA01 20110012345.',
  },
  // The guard writes what it is, and that name is stored instead of "Other".
  Other: {
    name: 'Other',
    label: 'ID number',
    placeholder: 'A1234567',
    keyboard: 'default',
    maxLength: 20,
    format: (raw) => bare(raw).slice(0, 20),
    valid: (id) => /^[A-Z0-9]{4,20}$/.test(id),
    problem: 'Enter the ID number, 4 to 20 letters and digits.',
  },
};

export const normalizeGovernmentId = (value?: string | null): string => bare(stripIdProofPrefix(value));

/** Enough to compare with the card in hand, and no more. */
export const maskGovernmentId = (value?: string | null): string => {
  const id = normalizeGovernmentId(value);
  return id.length > 4 ? `•••• ${id.slice(-4)}` : id && '••••';
};

/** The name to show for a stored type; numbers from older apps came without one. */
export const governmentIdName = (type?: string | null): string =>
  GOVERNMENT_IDS[type as GovernmentIdType]?.name || type || 'Government ID';
