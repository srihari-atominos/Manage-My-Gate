import { addDays, addMonths, periodKey, periodRange } from '../utils/calendar';
import { shareStaffIdCard, staffIdCardFrom } from '../utils/staffIdCard';
import { fetchAllVisitorLogs, visitorLogsCsv } from '../utils/visitorLogsCsv';

const mockHistory = jest.fn();
jest.mock('../services/visitorService', () => ({ __esModule: true, default: { getHistoryLogs: (...args: any[]) => mockHistory(...args) } }));

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe('periods', () => {
  it('covers whole days, months and years on this phone', () => {
    const date = new Date(2026, 11, 31, 15, 30);
    expect(periodRange({ unit: 'DAY', date })).toEqual({ from: day(2026, 12, 31), to: day(2027, 1, 1) });
    expect(periodRange({ unit: 'MONTH', date })).toEqual({ from: day(2026, 12, 1), to: day(2027, 1, 1) });
    expect(periodRange({ unit: 'YEAR', date })).toEqual({ from: day(2026, 1, 1), to: day(2027, 1, 1) });
    expect((['DAY', 'MONTH', 'YEAR'] as const).map((unit) => periodKey({ unit, date }))).toEqual(['2026-12-31', '2026-12', '2026']);
  });

  it('keeps a month inside a shorter month', () => {
    expect(addMonths(day(2027, 1, 31), 1)).toEqual(day(2027, 2, 28));
    expect(addDays(addMonths(day(2026, 12, 29), 1), -1)).toEqual(day(2027, 1, 28));
  });
});

describe('CSV export', () => {
  it('reads every page once and drops days an older server sends anyway', async () => {
    const at = new Date(2026, 11, 29, 10).toISOString();
    const page = Array.from({ length: 200 }, (_, i) => ({ _id: `a${i}`, createdAt: at }));
    mockHistory
      .mockResolvedValueOnce({ data: { data: { data: page, totalRecords: 202 } } })
      .mockResolvedValueOnce({ data: { data: { data: [page[199], { _id: 'b', createdAt: at }, { _id: 'old', createdAt: '2026-12-01T00:00:00Z' }], totalRecords: 202 } } });
    const logs = await fetchAllVisitorLogs('org1', { unit: 'DAY', date: day(2026, 12, 29) });
    expect(logs).toHaveLength(201);
    expect(mockHistory.mock.calls[1][1]).toMatchObject({ page: 2, from: day(2026, 12, 29).toISOString(), to: day(2026, 12, 30).toISOString() });
  });

  it('keeps commas, quotes and formulas as text, and never holds an Aadhaar number', () => {
    const csv = visitorLogsCsv([
      {
        _id: '1',
        logStatus: 'INSIDE',
        createdAt: new Date(2026, 11, 29, 9, 5).toISOString(),
        snapshot: { visitorName: '=HYPERLINK("x"), Ravi', phone: '+919876543210', idProofNumber: '123412341234' } as any,
        walkIn: { passType: 'SERVICE', visitDate: '2026-12-29', agencyName: 'लक्ष्मी' },
        villa: { unitNumber: '101', blockOrBuilding: 'A' },
      },
    ]);
    const [head, row, ...rest] = csv.split('\r\n');
    expect(rest).toEqual([]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(head).toContain('"Visitor name","Phone","Pass type"');
    expect(row).toContain(`"'=HYPERLINK(""x""), Ravi","+919876543210","Service / Maid staff","101 A"`);
    expect(row).toContain('"लक्ष्मी"');
    expect(row).toContain('"Inside","2026-12-29 09:05"');
    expect(csv).not.toContain('123412341234');
  });
});

describe('staff ID card', () => {
  const pass = {
    _id: '64b0000000000000000000e1', status: 'ACTIVE', shortKey: '482913',
    visitorDetails: { name: 'Lakshmi', phone: '+919876543210' },
    serviceDetails: { category: 'Maid' },
    targetDestinations: [{ villaLabel: 'Villa 101 (A)' }],
    validity: { endDate: '2027-01-28T18:29:59.999Z' },
  };
  const now = new Date('2026-12-29T06:00:00Z');

  it('carries the villa, name, phone and a code the gate scanner reads', () => {
    const card = staffIdCardFrom(pass, now)!;
    expect(card).toMatchObject({ villa: 'Villa 101 (A)', phone: '+919876543210', work: 'Maid', code: '482913' });
    expect(card.qr).toBe('MMG:SERVICE:482913:64b0000000000000000000e1');
    expect(card).not.toHaveProperty('community');
  });

  it('makes the same card for a guest, marked as a guest', () => {
    const card = staffIdCardFrom({ ...pass, passType: 'GUEST', purpose: 'Family visit', serviceDetails: undefined }, now)!;
    expect(card).toMatchObject({ guest: true, work: 'Family visit' });
    expect(card.qr).toBe('MMG:GUEST:482913:64b0000000000000000000e1');
  });

  it('shares nothing when the card could not be drawn', async () => {
    expect(await shareStaffIdCard('', 'Share ID card')).toBe(false);
  });

  it('is not made for a pass that no longer opens the gate', () => {
    expect(staffIdCardFrom({ ...pass, status: 'REVOKED' }, now)).toBeNull();
    expect(staffIdCardFrom(pass, new Date('2027-02-01'))).toBeNull();
    expect(staffIdCardFrom({ ...pass, shortKey: null }, now)).toBeNull();
  });
});
