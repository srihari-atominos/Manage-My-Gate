import { passWording } from '../utils/passWording';
import { latestLogs, summariseEntries } from '../utils/todayEntries';

jest.mock('@/src/features/persona/useUiPersona', () => ({ useUiPersona: () => 'guard' }));

const since = new Date('2026-01-02T00:00:00Z');
const log = (logStatus: string, checkInTime: string | null, visitorName = 'Ravi') => ({
  logStatus,
  checkInTime,
  snapshot: { visitorName },
  villa: { unitNumber: '12' },
});

describe("today's entries", () => {
  it('counts everyone let in today, including those who have left, and names the latest', () => {
    const result = summariseEntries(
      [
        log('COMPLETED', '2026-01-02T08:00:00Z', 'Asha'),
        log('INSIDE', '2026-01-02T09:30:00Z', 'Kiran'),
        log('INSIDE', '2026-01-01T23:00:00Z', 'Yesterday'),
      ],
      since
    );
    expect(result).toEqual({ count: 2, last: { name: 'Kiran', villa: '12', at: '2026-01-02T09:30:00Z' } });
  });

  it('counts a walk-in once when both lists have it', () => {
    const fromHistory = { ...log('INSIDE', '2026-01-02T09:00:00Z'), _id: 'a' };
    const fromWalkIns = { ...fromHistory, villa: undefined, villaId: { unitNumber: '12' } };
    expect(summariseEntries([fromHistory, fromWalkIns], since).count).toBe(1);
    expect(summariseEntries([fromWalkIns], since).last?.villa).toBe('12');
  });

  it('leaves out anyone not let in', () => {
    const logs = [
      log('PENDING', null),
      log('REJECTED', null),
      log('LEFT_AT_GATE', '2026-01-02T09:00:00Z'),
    ];
    expect(summariseEntries(logs, since)).toEqual({ count: 0, last: null });
  });
});

it('lists the newest logs whatever their outcome, each once', () => {
  const pending = { _id: 'p', logStatus: 'PENDING', createdAt: '2026-01-02T10:00:00Z' };
  const inside = { ...log('INSIDE', '2026-01-02T09:00:00Z'), _id: 'i' };
  const old = { ...log('COMPLETED', '2026-01-01T09:00:00Z'), _id: 'o' };
  expect(latestLogs([old, inside, pending, inside], 2).map((l) => l._id)).toEqual(['p', 'i']);
});

describe('pass wording', () => {
  it('says delete to guards only', () => {
    expect(passWording('guard', 'Revoke Visitor Pass?')).toBe('Delete Visitor Pass?');
    expect(passWording('guard', 'Pass has been revoked.')).toBe('Pass has been deleted.');
    expect(passWording('guard', 'REVOKED')).toBe('DELETED');
    expect(passWording('default', 'Revoke Visitor Pass?')).toBe('Revoke Visitor Pass?');
  });
});
