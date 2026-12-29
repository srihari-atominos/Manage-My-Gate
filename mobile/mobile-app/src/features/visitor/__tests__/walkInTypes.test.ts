import { EMPTY_WALK_IN, OTHER, checkWalkIn, walkInFrom, walkInRows, withType, type WalkInValues } from '../utils/walkInTypes';

const pick = (text: string, other = '') => ({ pick: text, other });
const card = { uri: 'file:///c.jpg', name: 'c.jpg', type: 'image/jpeg' };
const person = { name: 'Ravi', phone: '9876543210' };
const form = (change: Partial<WalkInValues>): WalkInValues => ({ ...EMPTY_WALK_IN, ...change });
const today = '2026-12-29';

describe('walk-in pass types', () => {
  it('asks each pass type for its own details', () => {
    const missing = (type: WalkInValues['type']) => Object.keys(checkWalkIn(form({ type }))).sort();
    expect(missing('GUEST')).toEqual(['name', 'phone', 'purpose', 'vehicle']);
    expect(missing('GROUP')).toEqual(['name', 'people', 'phone', 'purpose', 'vehicle']);
    expect(missing('CAB')).toEqual(['company', 'name', 'phone', 'vehicle']);
    expect(missing('DELIVERY')).toEqual(['dropOff', 'partner']);
    expect(missing('SERVICE')).toEqual(['lastDay', 'name', 'phone', 'service']);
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

  it('gives only a guest who comes and goes a pass of several days', () => {
    const guest = form({ ...person, purpose: pick('Guest visit'), vehicle: pick('By walk'), entryMode: 'MULTIPLE', days: 3 });
    expect(walkInFrom(guest, today).walkIn).toEqual({
      passType: 'GUEST', visitDate: today, entryMode: 'MULTIPLE', validUntil: new Date(2026, 11, 31, 23, 59, 59, 999).toISOString(),
    });
    expect(walkInFrom({ ...guest, entryMode: 'SINGLE' }, today).walkIn).toEqual({ passType: 'GUEST', visitDate: today });
  });

  it('needs the words behind every "Other"', () => {
    const values = form({ ...person, type: 'CAB', company: pick(OTHER), vehicle: pick(OTHER) });
    expect(checkWalkIn(values)).toEqual({ company: 'write', vehicle: 'write' });
    const written = { ...values, company: pick(OTHER, ' City Cabs '), vehicle: pick(OTHER, 'Van') };
    expect(checkWalkIn(written)).toEqual({});
    expect(walkInFrom(written, today)).toMatchObject({ vehicleType: 'Van', walkIn: { passType: 'CAB', provider: 'City Cabs' } });
  });

  it('needs a number plate only where there is one', () => {
    const guest = form({ ...person, purpose: pick('Guest visit') });
    expect(checkWalkIn({ ...guest, vehicle: pick('Car') })).toEqual({ plate: 'plate' });
    expect(checkWalkIn({ ...guest, vehicle: pick('By walk') })).toEqual({});
    expect(checkWalkIn({ ...guest, vehicle: pick(OTHER, 'Bicycle') })).toEqual({});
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
      ...person, people: '8', vehicle: pick('Car'), plate: 'KA01', purpose: pick('Guest visit'), aadhaar: '1234 5678 9012',
      company: pick('Uber'), service: pick('Maid'), cardFront: card, cardBack: card,
    });
    const service = walkInFrom({ ...filled, type: 'SERVICE' }, today);
    expect(service).toMatchObject({ purpose: 'Maid', vehicleType: undefined, vehicleNumber: undefined, idProofNumber: undefined });
    expect(service.walkIn).toEqual({ passType: 'SERVICE', visitDate: today, serviceCategory: 'Maid' });
    expect(service.cards).toEqual({ front: card, back: card });
    const guest = walkInFrom({ ...filled, type: 'GUEST' }, today);
    expect(guest.walkIn).toEqual({ passType: 'GUEST', visitDate: today });
    expect(guest.cards).toBeUndefined();
    expect(withType(form({ vehicle: pick('By walk') }), 'CAB').vehicle.pick).toBeNull();
  });

  it('lists the details for the resident, never the card images', () => {
    const rows = walkInRows({ passType: 'SERVICE', visitDate: today, serviceCategory: 'Maid', agencyName: 'Helpers', aadhaarFrontId: 'f1' });
    expect(rows.map((row) => row.value)).toEqual(['Maid', 'Helpers']);
    expect(walkInRows(undefined)).toEqual([]);
  });
});
