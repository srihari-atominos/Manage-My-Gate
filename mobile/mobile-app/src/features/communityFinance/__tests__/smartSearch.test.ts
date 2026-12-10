import { parseSmartSearch } from '../utils/smartSearch';

const NOW = new Date(2026, 11, 9); // 9 Dec 2026

describe('parseSmartSearch', () => {
  it('leaves plain words alone', () => {
    const r = parseSmartSearch('plumber', NOW);
    expect(r).toMatchObject({ text: 'plumber' });
    expect(r.minAmount).toBeUndefined();
    expect(r.startDate).toBeUndefined();
  });

  it('understands amount, month and words together', () => {
    const r = parseSmartSearch('plumber april above 5000', NOW);
    expect(r.text).toBe('plumber');
    expect(r.minAmount).toBe(5000);
    expect(r.startDate).toBe('2026-04-01');
    expect(r.endDate).toBe('2026-04-30');
    expect(r.chips).toEqual(['"plumber"', 'Above ₹5,000', 'April 2026']);
  });

  it('reads k, lakh and rupee-comma amounts and below/under', () => {
    expect(parseSmartSearch('over 5k', NOW).minAmount).toBe(5000);
    expect(parseSmartSearch('above 2.5 lakh', NOW).minAmount).toBe(250000);
    expect(parseSmartSearch('under ₹1,500', NOW).maxAmount).toBe(1500);
    expect(parseSmartSearch('> 300', NOW).minAmount).toBe(300);
  });

  it('uses the most recent past month when no year is given', () => {
    expect(parseSmartSearch('december', NOW).startDate).toBe('2026-12-01');
    expect(parseSmartSearch('dec', NOW).endDate).toBe('2026-12-31');
    expect(parseSmartSearch('march', NOW).startDate).toBe('2026-03-01');
    const future = parseSmartSearch('august', new Date(2026, 5, 1));
    expect(future.startDate).toBe('2025-08-01');
    expect(parseSmartSearch('feb 2024', NOW).endDate).toBe('2024-02-29');
  });

  it('picks money in or out', () => {
    expect(parseSmartSearch('expenses security', NOW)).toMatchObject({ type: 'expense', text: 'security' });
    expect(parseSmartSearch('collections', NOW).type).toBe('income');
  });

  it('does not treat a word like "mayor" as a month', () => {
    expect(parseSmartSearch('mayor', NOW).startDate).toBeUndefined();
  });
});
