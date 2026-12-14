import { countPendingWalkIns, mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';

describe('pending walk-in count', () => {
  const list = (statuses: string[]) =>
    statuses.map((logStatus, i) => mapBackendWalkInToApprovalItem({ _id: String(i), logStatus }));

  it('ignores walk-ins the host has already answered', () => {
    expect(countPendingWalkIns(list(['INSIDE', 'COMPLETED', 'REJECTED', 'LEFT_AT_GATE', 'INSIDE']))).toBe(0);
  });

  it('counts only requests still waiting', () => {
    expect(countPendingWalkIns(list(['PENDING', 'INSIDE', 'PENDING']))).toBe(2);
    expect(countPendingWalkIns(undefined)).toBe(0);
  });
});
