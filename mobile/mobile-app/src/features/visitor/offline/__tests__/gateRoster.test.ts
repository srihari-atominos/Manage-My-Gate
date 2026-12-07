jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: null,
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

import { findInRoster, isRosterUsable, offlineEntryFailure, ROSTER_MAX_AGE_MS, type RosterPass } from '../gateRoster';

const now = new Date('2026-12-07T10:00:00');
const pass = (over: Partial<RosterPass> = {}): RosterPass => ({
  passId: 'p1',
  codes: ['AB12CD'],
  status: 'ACTIVE',
  validity: { startDate: '2026-12-07T00:00:00', endDate: '2026-12-07T23:59:00' },
  usageLimit: { maxUses: 1, currentUses: 0 },
  ...over,
});

describe('offline gate checks', () => {
  it('admits a valid pass', () => expect(offlineEntryFailure(pass(), now)).toBeNull());
  it('refuses revoked, used, out-of-date and out-of-hours passes', () => {
    expect(offlineEntryFailure(pass({ status: 'REVOKED' }), now)).toMatch(/revoked/);
    expect(offlineEntryFailure(pass({ usageLimit: { maxUses: 1, currentUses: 1 } }), now)).toMatch(/used/);
    expect(offlineEntryFailure(pass({ validity: { startDate: '2026-12-08T00:00:00', endDate: '2026-12-09T00:00:00' } }), now)).toMatch(/date/);
    expect(
      offlineEntryFailure(pass({ validity: { startDate: '2026-12-07T00:00:00', endDate: '2026-12-07T23:59:00', timeWindowStart: '18:00', timeWindowEnd: '22:00' } }), now)
    ).toMatch(/time/);
  });
  it('accepts an overnight time window', () => {
    const p = pass({ validity: { startDate: '2026-12-06T00:00:00', endDate: '2026-12-08T00:00:00', timeWindowStart: '22:00', timeWindowEnd: '06:00' } });
    expect(offlineEntryFailure(p, new Date('2026-12-07T05:00:00'))).toBeNull();
    expect(offlineEntryFailure(p, now)).toMatch(/time/);
  });
  it('finds a pass by code (any case) or id', () => {
    const roster = { orgId: 'o', generatedAt: '', savedAt: Date.now(), passes: [pass()] };
    expect(findInRoster(roster, { code: 'ab12cd' })?.passId).toBe('p1');
    expect(findInRoster(roster, { passId: 'p1' })?.passId).toBe('p1');
    expect(findInRoster(roster, { code: 'ZZZ' })).toBeNull();
  });
  it('refuses a list older than 12 hours', () => {
    const roster = { orgId: 'o', generatedAt: '', savedAt: Date.now() - ROSTER_MAX_AGE_MS - 1, passes: [] };
    expect(isRosterUsable(roster)).toBe(false);
    expect(isRosterUsable({ ...roster, savedAt: Date.now() })).toBe(true);
  });
});
