import { GOVERNMENT_IDS, GOVERNMENT_ID_TYPES, maskGovernmentId, normalizeGovernmentId, type GovernmentIdType } from '../utils/governmentId';
import { mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';

const typed = (type: GovernmentIdType, raw: string) => GOVERNMENT_IDS[type].format(raw);
const ok = (type: GovernmentIdType, raw: string) => GOVERNMENT_IDS[type].valid(normalizeGovernmentId(raw));

describe('government IDs', () => {
  it('writes each number the way its card does', () => {
    expect(typed('Aadhaar Card', '123456789012999')).toBe('1234 5678 9012');
    expect(typed('PAN Card', 'abcde1234f99')).toBe('ABCDE1234F');
    expect(typed('PAN Card', 'ab1c')).toBe('ABC');
    expect(typed('Voter ID', 'abc-1234567')).toBe('ABC1234567');
    expect(typed('Driving License', 'ka-01 20110012345')).toBe('KA01 20110012345');
    expect(typed('Ration Card', 'wap 1234/5678')).toBe('WAP12345678');
  });

  it('can be deleted again one character at a time', () => {
    for (const type of GOVERNMENT_ID_TYPES) {
      let value = typed(type, GOVERNMENT_IDS[type].placeholder);
      while (value) {
        const shorter = typed(type, value.slice(0, -1));
        expect(shorter.length).toBeLessThan(value.length);
        value = shorter;
      }
    }
  });

  it('accepts its own example and refuses half of it', () => {
    for (const type of GOVERNMENT_ID_TYPES) {
      const { placeholder, maxLength } = GOVERNMENT_IDS[type];
      expect(ok(type, placeholder)).toBe(true);
      expect(placeholder.length).toBeLessThanOrEqual(maxLength);
      expect(ok(type, placeholder.slice(0, type === 'Other' ? 3 : 6))).toBe(false);
    }
  });

  it('never shows a resident the whole number', () => {
    expect(maskGovernmentId('ABCDE1234F')).toBe('•••• 234F');
    expect(maskGovernmentId('')).toBe('');
    const item = mapBackendWalkInToApprovalItem({
      _id: 'l1', walkIn: { passType: 'GUEST' }, snapshot: { visitorName: 'Ravi', idProofType: 'PAN Card', idProofNumber: 'ABCDE1234F' },
    });
    expect(item).toMatchObject({ idProofType: 'PAN Card', idProofMasked: '•••• 234F', purpose: '' });
    expect(JSON.stringify({ ...item, rawLog: undefined })).not.toContain('ABCDE1234F');
  });
});
