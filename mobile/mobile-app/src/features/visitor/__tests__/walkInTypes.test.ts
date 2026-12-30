import { typedLastDay } from '../components/guard/PassDurationField';
import { EMPTY_WALK_IN, OTHER, checkWalkIn, walkInFrom, walkInRows, type WalkInValues } from '../utils/walkInTypes';

const pick = (text: string, other = '') => ({ pick: text, other });
const card = { uri: 'file:///c.jpg', name: 'c.jpg', type: 'image/jpeg' };
const person = { name: 'Ravi', phone: '9876543210' };
const form = (change: Partial<WalkInValues>): WalkInValues => ({ ...EMPTY_WALK_IN, ...change });
const today = '2026-12-29';

describe('a typed duration', () => {
  const day = new Date(2026, 11, 29);
  it('counts today, and stops at one year', () => {
    expect(typedLastDay(day, '45', 'DAYS')).toEqual(new Date(2027, 1, 11));
    expect(typedLastDay(day, '2', 'WEEKS')).toEqual(new Date(2027, 0, 11));
    expect(typedLastDay(day, '12', 'MONTHS')).toEqual(new Date(2027, 11, 28));
    for (const count of ['', '0', '13']) expect(typedLastDay(day, count, 'MONTHS')).toBeNull();
    expect(typedLastDay(day, '366', 'DAYS')).toBeNull();
  });
});

describe('walk-in pass types', () => {
  it('asks each pass type for its own details', () => {
    const missing = (type: WalkInValues['type']) => Object.keys(checkWalkIn(form({ type }))).sort();
    expect(missing('GUEST')).toEqual(['name', 'travel']);
    expect(missing('GROUP')).toEqual(['name', 'people', 'travel']);
    expect(missing('CAB')).toEqual(['company', 'name', 'plate']);
    expect(missing('DELIVERY')).toEqual(['dropOff', 'partner']);
    expect(missing('SERVICE')).toEqual(['lastDay', 'name', 'service']);
  });

  it('takes both sides of the Aadhaar card, one side, or none', () => {
    const staff = form({ ...person, type: 'SERVICE', service: pick('Maid'), lastDay: '2027-01-28' });
    expect(checkWalkIn(staff, today)).toEqual({});
    expect(walkInFrom(staff, today).cards).toBeUndefined();
    expect(walkInFrom({ ...staff, cardBack: card }, today).cards).toEqual({ front: null, back: card });
  });

  it('gives staff a pass until the end of the last day', () => {
    const staff = form({ ...person, type: 'SERVICE', service: pick('Maid'), cardFront: card, cardBack: card, lastDay: '2027-01-28' });
    expect(checkWalkIn(staff, today)).toEqual({});
    expect(checkWalkIn(staff, '2027-01-29')).toEqual({ lastDay: 'lastDay' });
    expect(walkInFrom(staff, today).walkIn.validUntil).toBe(new Date(2027, 0, 28, 23, 59, 59, 999).toISOString());
    expect(walkInRows(walkInFrom(staff, today).walkIn, 'en-IN').at(-1)).toMatchObject({ label: 'Pass works until', value: '28 January 2027' });
  });

  it('gives a guest or group who comes and goes a pass of several months', () => {
    const guest = form({ ...person, travel: 'WALK', entryMode: 'MULTIPLE', guestLastDay: '2027-06-28' });
    expect(walkInFrom(guest, today).walkIn).toEqual({
      passType: 'GUEST', visitDate: today, entryMode: 'MULTIPLE', validUntil: new Date(2027, 5, 28, 23, 59, 59, 999).toISOString(),
    });
    expect(walkInFrom({ ...guest, type: 'GROUP', people: '5' }, today).walkIn).toMatchObject({
      passType: 'GROUP', peopleCount: 5, entryMode: 'MULTIPLE', validUntil: new Date(2027, 5, 28, 23, 59, 59, 999).toISOString(),
    });
    // The form stayed open until after the chosen day.
    expect(walkInFrom(guest, '2027-06-30').walkIn.validUntil).toBe(new Date(2027, 5, 30, 23, 59, 59, 999).toISOString());
    expect(walkInFrom({ ...guest, entryMode: 'SINGLE' }, today).walkIn).toEqual({ passType: 'GUEST', visitDate: today });
  });

  it('needs the words behind every "Other"', () => {
    const values = form({ ...person, type: 'CAB', company: pick(OTHER), plate: 'KA01AB1234' });
    expect(checkWalkIn(values)).toEqual({ company: 'write' });
    const written = { ...values, company: pick(OTHER, ' City Cabs ') };
    expect(checkWalkIn(written)).toEqual({});
    expect(walkInFrom(written, today)).toMatchObject({
      vehicleType: 'Vehicle', vehicleNumber: 'KA01AB1234', walkIn: { passType: 'CAB', provider: 'City Cabs' },
    });
  });

  it('needs a vehicle number only from who came in one', () => {
    expect(checkWalkIn(form({ ...person, travel: 'VEHICLE' }))).toEqual({ plate: 'plate' });
    expect(checkWalkIn(form({ ...person, travel: 'WALK' }))).toEqual({});
    // Typed first, then changed to walking.
    expect(walkInFrom(form({ ...person, travel: 'WALK', plate: 'KA01' }), today)).toMatchObject({
      vehicleType: 'By walk', vehicleNumber: undefined, purpose: undefined,
    });
  });

  it('takes any visitor without a phone number, but not a wrong one', () => {
    const guest = form({ name: 'Ravi', travel: 'WALK' });
    expect(checkWalkIn(guest)).toEqual({});
    expect(walkInFrom(guest, today).phone).toBeUndefined();
    expect(checkWalkIn({ ...guest, phone: '12' })).toEqual({ phone: 'phone' });
  });

  it('takes any other ID by the name the guard writes', () => {
    const guest = form({ ...person, travel: 'WALK', idType: 'Other' });
    expect(checkWalkIn(guest)).toEqual({});
    expect(checkWalkIn({ ...guest, idNumber: 'A1234567' })).toEqual({ idName: 'write' });
    expect(checkWalkIn({ ...guest, idName: 'Passport' })).toEqual({ idNumber: 'Other' });
    const full = { ...guest, idName: ' Passport ', idNumber: 'A1234567' };
    expect(checkWalkIn(full)).toEqual({});
    expect(walkInFrom(full, today)).toMatchObject({ idProofType: 'Passport', idProofNumber: 'A1234567' });
  });

  it('checks a government ID only when its number was typed', () => {
    const guest = form({ ...person, travel: 'WALK', idType: 'PAN Card' });
    expect(checkWalkIn(guest)).toEqual({});
    expect(walkInFrom(guest, today)).toMatchObject({ idProofType: undefined, idProofNumber: undefined });
    expect(checkWalkIn({ ...guest, idNumber: 'ABCDE12' })).toEqual({ idNumber: 'PAN Card' });
    expect(walkInFrom({ ...guest, idType: 'Driving License', idNumber: 'KA01 20110012345' }, today)).toMatchObject({
      idProofType: 'Driving License', idProofNumber: 'KA0120110012345',
    });
  });

  it('sends a delivery without a name or number', () => {
    const values = form({ type: 'DELIVERY', partner: pick('Zepto'), dropOff: 'LEAVE_AT_GATE' });
    expect(checkWalkIn(values)).toEqual({});
    expect(walkInFrom(values, today)).toMatchObject({
      visitorName: 'Zepto delivery',
      phone: undefined,
      purpose: 'Delivery',
      walkIn: { passType: 'DELIVERY', visitDate: today, provider: 'Zepto', dropOff: 'LEAVE_AT_GATE' },
    });
    expect(checkWalkIn({ ...values, phone: '12' })).toEqual({ phone: 'phone' });
  });

  it('leaves behind answers given under another pass type', () => {
    const filled = form({
      ...person, people: '8', travel: 'VEHICLE', plate: 'KA01', idType: 'Aadhaar Card', idNumber: '1234 5678 9012',
      company: pick('Uber'), service: pick('Maid'), cardFront: card, cardBack: card,
    });
    const service = walkInFrom({ ...filled, type: 'SERVICE' }, today);
    expect(service).toMatchObject({ purpose: 'Maid', vehicleType: undefined, vehicleNumber: undefined, idProofNumber: '123456789012' });
    expect(service.walkIn).toEqual({ passType: 'SERVICE', visitDate: today, serviceCategory: 'Maid' });
    expect(service.cards).toEqual({ front: card, back: card });
    const guest = walkInFrom({ ...filled, type: 'GUEST' }, today);
    expect(guest.walkIn).toEqual({ passType: 'GUEST', visitDate: today });
    expect(guest.cards).toBeUndefined();
    expect(walkInFrom({ ...filled, type: 'CAB' }, today).idProofNumber).toBeUndefined();
  });

  it('lists the details for the resident, never the card images', () => {
    const rows = walkInRows({ passType: 'SERVICE', visitDate: today, serviceCategory: 'Maid', agencyName: 'Helpers', aadhaarFrontId: 'f1' });
    expect(rows.map((row) => row.value)).toEqual(['Maid', 'Helpers']);
    expect(walkInRows(undefined)).toEqual([]);
  });
});
