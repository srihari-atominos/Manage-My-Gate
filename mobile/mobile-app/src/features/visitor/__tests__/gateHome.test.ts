import { buildGateQueue, DECISION_VISIBLE_MS } from '../utils/gateQueue';
import { mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';
import { maskPhone } from '@/src/utils/maskPhone';

const NOW = new Date('2026-01-01T10:00:00Z').getTime();
const minutesAgo = (n: number) => new Date(NOW - n * 60_000).toISOString();

const item = (id: string, logStatus: string, over: Record<string, any> = {}) => ({
  ...mapBackendWalkInToApprovalItem({ _id: id, logStatus, snapshot: { visitorName: 'Ravi', phone: '9876543210' } }),
  requestTimestamp: minutesAgo(5),
  resolvedAt: logStatus === 'PENDING' ? undefined : minutesAgo(1),
  ...over,
});
const queue = (lists: any[][], cleared: string[] = []) => buildGateQueue(lists, undefined, new Set(cleared), NOW);

describe('gate queue', () => {
  it('shows answers first, then the longest wait', () => {
    const result = queue([
      [
        item('new', 'PENDING', { requestTimestamp: minutesAgo(1) }),
        item('old', 'PENDING', { requestTimestamp: minutesAgo(9) }),
        item('no', 'REJECTED'),
      ],
    ]);
    expect(result.map((entry) => [entry.group.primary.id, entry.decision])).toEqual([
      ['no', 'DENIED'],
      ['old', 'WAITING'],
      ['new', 'WAITING'],
    ]);
  });

  it('keeps who decided and when, even if a live update omits the name', () => {
    const [entry] = queue([
      [item('1', 'INSIDE', { resolvedByName: 'Priya' })],
      [item('1', 'INSIDE', { resolvedByName: undefined })],
    ]);
    expect(entry).toMatchObject({ decision: 'LET_IN', decidedBy: 'Priya', decidedAt: minutesAgo(1) });
  });

  it('never lets an old pending copy replace an answer', () => {
    expect(queue([[item('1', 'REJECTED')], [item('1', 'PENDING')]])[0].decision).toBe('DENIED');
  });

  it('does not tell the guard to let in someone who must stay at the gate', () => {
    expect(queue([[item('1', 'LEFT_AT_GATE')]])[0].decision).toBe('KEEP_AT_GATE');
  });

  it('drops answers that were cleared or are old, but never a waiting visitor', () => {
    const [answered] = queue([[item('1', 'INSIDE')]]);
    expect(queue([[item('1', 'INSIDE')]], [answered.key])).toEqual([]);
    const old = new Date(NOW - DECISION_VISIBLE_MS - 1).toISOString();
    expect(queue([[item('1', 'INSIDE', { resolvedAt: old })]])).toEqual([]);
    expect(queue([[item('1', 'PENDING', { requestTimestamp: old })]])).toHaveLength(1);
  });
});

it('masks all but the last three digits of a phone number', () => {
  expect(maskPhone('+91 98765 43210')).toBe('••••••210');
  expect(maskPhone(null)).toBe('');
});
