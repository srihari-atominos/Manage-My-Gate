import type { WalkInApprovalItem } from '../mocks/visitorMocks';
import type { ActiveVisitorLog } from '../store/visitorPassSlice';

export type MultiVillaApprovalMode = 'ANY_ONE_VILLA' | 'ALL_VILLAS';

export interface WalkInBatchGroup {
  groupKey: string;
  batchId?: string;
  primary: WalkInApprovalItem;
  items: WalkInApprovalItem[];
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  totalCount: number;
  isClearedForEntry: boolean;
  overallStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export const groupWalkInsByBatch = (
  items: WalkInApprovalItem[],
  approvalMode: MultiVillaApprovalMode = 'ANY_ONE_VILLA'
): WalkInBatchGroup[] => {
  const buckets = new Map<string, WalkInApprovalItem[]>();
  const order: string[] = [];

  for (const item of items) {
    if (!item?.id) continue;
    const key = item.batchId ? `batch:${item.batchId}` : `single:${item.id}`;
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    buckets.get(key)!.push(item);
  }

  return order.map((groupKey) => {
    const groupItems = buckets.get(groupKey) || [];
    const approvedCount = groupItems.filter((i) => i.status === 'APPROVED').length;
    const rejectedCount = groupItems.filter((i) => i.status === 'REJECTED').length;
    const pendingCount = groupItems.filter((i) => i.status === 'PENDING').length;
    const totalCount = groupItems.length;

    const isClearedForEntry =
      approvalMode === 'ALL_VILLAS'
        ? totalCount > 0 && approvedCount === totalCount
        : approvedCount >= 1;

    let overallStatus: 'PENDING' | 'APPROVED' | 'REJECTED' = 'PENDING';
    if (isClearedForEntry) {
      overallStatus = 'APPROVED';
    } else if (rejectedCount === totalCount || (approvalMode === 'ALL_VILLAS' && rejectedCount > 0)) {
      overallStatus = 'REJECTED';
    }

    return {
      groupKey,
      batchId: groupItems[0]?.batchId,
      primary: groupItems[0],
      items: groupItems,
      approvedCount,
      rejectedCount,
      pendingCount,
      totalCount,
      isClearedForEntry,
      overallStatus,
    };
  });
};

export interface ActiveVisitorBatchGroup {
  groupKey: string;
  batchId?: string;
  primary: ActiveVisitorLog;
  logs: ActiveVisitorLog[];
}

export const groupActiveVisitorsByBatch = (
  logs: ActiveVisitorLog[]
): ActiveVisitorBatchGroup[] => {
  const buckets = new Map<string, ActiveVisitorLog[]>();
  const order: string[] = [];

  for (const log of logs) {
    if (!log) continue;
    const id = log._id || log.id || '';
    const key = log.batchId ? `batch:${log.batchId}` : `single:${id}`;
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    buckets.get(key)!.push(log);
  }

  return order.map((groupKey) => {
    const groupLogs = buckets.get(groupKey) || [];
    return {
      groupKey,
      batchId: groupLogs[0]?.batchId,
      primary: groupLogs[0],
      logs: groupLogs,
    };
  });
};
