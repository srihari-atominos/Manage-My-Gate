import { groupWalkInsByBatch, groupActiveVisitorsByBatch } from '../utils/groupWalkInsByBatch';
import { mapBackendWalkInToApprovalItem } from '../utils/mapBackendWalkInToApprovalItem';

describe('groupWalkInsByBatch', () => {
  const mkItem = (id: string, logStatus: string, batchId?: string, unitNumber?: string) =>
    mapBackendWalkInToApprovalItem({
      _id: id,
      batchId,
      logStatus,
      villaId: unitNumber ? { _id: `v-${unitNumber}`, unitNumber, blockOrBuilding: 'A' } : undefined,
      snapshot: { visitorName: 'Delivery Rider', phone: '+919876543210' },
      resolvedById: logStatus === 'INSIDE' ? { _id: 'u1', name: 'Priya' } : undefined,
    });

  it('maps batchId, villaLabel, and resolvedByName', () => {
    const mapped = mkItem('1', 'INSIDE', 'b1', '101');
    expect(mapped.batchId).toBe('b1');
    expect(mapped.villaLabel).toBe('Villa 101 (A)');
    expect(mapped.resolvedByName).toBe('Priya');
  });

  it('marks batch cleared under ANY_ONE_VILLA as soon as 1 villa approves', () => {
    const groups = groupWalkInsByBatch(
      [mkItem('1', 'INSIDE', 'b1', '101'), mkItem('2', 'PENDING', 'b1', '102')],
      'ANY_ONE_VILLA'
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].totalCount).toBe(2);
    expect(groups[0].approvedCount).toBe(1);
    expect(groups[0].isClearedForEntry).toBe(true);
    expect(groups[0].overallStatus).toBe('APPROVED');
  });

  it('keeps batch pending under ALL_VILLAS until every villa approves', () => {
    const partial = groupWalkInsByBatch(
      [mkItem('1', 'INSIDE', 'b1', '101'), mkItem('2', 'PENDING', 'b1', '102')],
      'ALL_VILLAS'
    );
    expect(partial[0].isClearedForEntry).toBe(false);
    expect(partial[0].overallStatus).toBe('PENDING');

    const rejected = groupWalkInsByBatch(
      [mkItem('1', 'INSIDE', 'b1', '101'), mkItem('2', 'REJECTED', 'b1', '102')],
      'ALL_VILLAS'
    );
    expect(rejected[0].isClearedForEntry).toBe(false);
    expect(rejected[0].overallStatus).toBe('REJECTED');

    const allApproved = groupWalkInsByBatch(
      [mkItem('1', 'INSIDE', 'b1', '101'), mkItem('2', 'INSIDE', 'b1', '102')],
      'ALL_VILLAS'
    );
    expect(allApproved[0].isClearedForEntry).toBe(true);
    expect(allApproved[0].overallStatus).toBe('APPROVED');
  });

  it('groups active visitors by batchId and keeps standalone logs separate', () => {
    const groups = groupActiveVisitorsByBatch([
      { _id: '1', batchId: 'b1' },
      { _id: '2', batchId: 'b1' },
      { _id: '3' },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].logs).toHaveLength(2);
    expect(groups[1].logs).toHaveLength(1);
  });
});

describe('villa on a walk-in', () => {
  const villa = { _id: 'v1', unitNumber: 'A-101', blockOrBuilding: 'Block A' };
  it.each([
    ['the board', { villaId: villa }],
    ['the history list', { villa }],
    ['the history list, with a bare id', { villaId: 'v1', villa }],
  ])('is read from %s', (_name, fields) => {
    const item = mapBackendWalkInToApprovalItem({ _id: 'l1', logStatus: 'INSIDE', purpose: 'Driver', ...fields } as any);
    expect(item).toMatchObject({ villaId: 'v1', villaLabel: 'Villa A-101 (Block A)' });
  });
});
