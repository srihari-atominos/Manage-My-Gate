import { fetchSecurityLogs } from '../services/securityLogApi';
import { fetchAllSecurityLogs, securityLogsCsv } from '../utils/securityLogsCsv';

jest.mock('../services/securityLogApi', () => ({ fetchSecurityLogs: jest.fn() }));
const fetchPage = fetchSecurityLogs as jest.Mock;
const log = (id: number, extra = {}) => ({ _id: String(id), residentName: `R${id}`, ...extra }) as any;

describe('amenity security logs export', () => {
  beforeEach(() => fetchPage.mockReset());

  it('reads every page, keeps the search on screen and drops repeated rows', async () => {
    const first = Array.from({ length: 200 }, (_, i) => log(i));
    fetchPage.mockResolvedValueOnce({ logs: first }).mockResolvedValueOnce({ logs: [log(199), log(200)] });
    const all = await fetchAllSecurityLogs({ search: 'pool', scanType: '', page: 3, limit: 20 } as any);
    expect(all).toHaveLength(201);
    expect(fetchPage.mock.calls.map(([params]) => params)).toEqual([
      { search: 'pool', page: 1, limit: 200 },
      { search: 'pool', page: 2, limit: 200 },
    ]);
  });

  it('writes a heading row and one row per log, with formulas made harmless', () => {
    const lines = securityLogsCsv([log(1, { residentName: '=SUM(A1)', amenityName: 'Pool, north' })]).trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('Booking reference');
    expect(lines[1]).toContain('"Pool, north"');
    expect(lines[1]).not.toMatch(/(^|,)"?=SUM/);
  });
});
