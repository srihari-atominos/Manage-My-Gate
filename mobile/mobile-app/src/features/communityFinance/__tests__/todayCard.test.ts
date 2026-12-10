import { buildTodayLines } from '../components/TodayCard';
import { type TodaySummary } from '../types';

const base: TodaySummary = {
  month: 'December 2026',
  collectedThisMonth: 42000,
  overdueHomes: 18,
  overdueAmount: 90000,
  dueSoonHomes: 0,
  dueSoonAmount: 0,
  paymentsToVerify: 0,
  unpaidBillsCount: 3,
  unpaidBillsAmount: 15000,
  unresolvedExceptions: 0,
};
const go = { overdue: jest.fn(), bills: jest.fn(), verify: jest.fn() };

describe('buildTodayLines', () => {
  it('writes plain-language headlines with colour tones', () => {
    const lines = buildTodayLines(base, go);
    expect(lines[0].headline).toContain('collected in December 2026');
    const overdue = lines.find((l) => l.key === 'overdue')!;
    expect(overdue.tone).toBe('bad');
    expect(overdue.headline).toMatch(/18 homes haven't paid/);
    expect(overdue.onPress).toBe(go.overdue);
    expect(lines.find((l) => l.key === 'bills')!.tone).toBe('watch');
  });

  it('shows a green all-clear and hides empty rows', () => {
    const lines = buildTodayLines({ ...base, overdueHomes: 0, overdueAmount: 0, unpaidBillsCount: 0, unpaidBillsAmount: 0 }, go);
    expect(lines.find((l) => l.key === 'overdue')).toMatchObject({ tone: 'good', headline: 'No overdue homes' });
    expect(lines.map((l) => l.key)).toEqual(['collected', 'overdue']);
  });

  it('uses singular wording for one home', () => {
    const one = buildTodayLines({ ...base, overdueHomes: 1 }, go).find((l) => l.key === 'overdue')!;
    expect(one.headline).toMatch(/1 home hasn't paid/);
  });
});
