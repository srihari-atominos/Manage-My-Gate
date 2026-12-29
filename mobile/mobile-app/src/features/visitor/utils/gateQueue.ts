import type { WalkInApprovalItem } from '../mocks/visitorMocks';
import { groupWalkInsByBatch, type MultiVillaApprovalMode, type WalkInBatchGroup } from './groupWalkInsByBatch';

/** After this long without an answer, calling the resident becomes the main action. */
export const CALL_AFTER_MS = 60_000;
/** An answered request stays on Home this long unless the guard clears it. */
export const DECISION_VISIBLE_MS = 30 * 60_000;

export type GateDecision = 'WAITING' | 'LET_IN' | 'KEEP_AT_GATE' | 'DENIED';

export interface GateQueueEntry {
  key: string;
  decision: GateDecision;
  group: WalkInBatchGroup;
  /** Who decided, and when. Absent while waiting. */
  decidedBy?: string;
  decidedAt?: string;
}

const time = (iso?: string) => (iso ? new Date(iso).getTime() || 0 : 0);

export function decisionOf(group: WalkInBatchGroup): GateDecision {
  if (group.overallStatus === 'PENDING') return 'WAITING';
  if (group.overallStatus === 'REJECTED') return 'DENIED';
  // "Leave at gate" is stored as an approval, but the visitor must not come in.
  const approved = group.items.filter((item) => item.status === 'APPROVED');
  return approved.every((item) => item.rawLog?.logStatus === 'LEFT_AT_GATE') ? 'KEEP_AT_GATE' : 'LET_IN';
}

/** What the guard has to act on: fresh answers first, then people still waiting, longest wait first. */
export function buildGateQueue(
  lists: (WalkInApprovalItem[] | undefined)[],
  mode: MultiVillaApprovalMode | undefined,
  cleared: ReadonlySet<string>,
  now: number
): GateQueueEntry[] {
  // Later lists win, except that an answer is never replaced by an older "pending" copy.
  const byId = new Map<string, WalkInApprovalItem>();
  for (const item of lists.flatMap((list) => list || [])) {
    if (!item?.id) continue;
    const known = byId.get(item.id);
    const askedSince = time(item.askedAt) > time(known?.resolvedAt);
    if (known && known.status !== 'PENDING' && item.status === 'PENDING' && !askedSince) continue;
    // Live updates arrive without the decider's name or the flat's label; keep the ones already loaded.
    byId.set(item.id, {
      ...item,
      resolvedByName: item.resolvedByName || known?.resolvedByName,
      villaLabel: item.villaLabel || known?.villaLabel,
    });
  }

  const entries = groupWalkInsByBatch([...byId.values()], mode).map((group): GateQueueEntry => {
    const decision = decisionOf(group);
    if (decision === 'WAITING') return { key: group.groupKey, decision, group };
    const wanted = decision === 'DENIED' ? 'REJECTED' : 'APPROVED';
    const decider = group.items
      .filter((item) => item.status === wanted)
      .sort((a, b) => time(b.resolvedAt) - time(a.resolvedAt))[0];
    return {
      key: group.groupKey,
      decision,
      group,
      decidedBy: decider?.resolvedByName,
      decidedAt: decider?.resolvedAt,
    };
  });

  return entries
    .filter((entry) => {
      if (entry.decision === 'WAITING') return true;
      if (cleared.has(entry.key)) return false;
      // Already left again: nothing to do at the gate.
      if (entry.group.items.every((item) => item.rawLog?.logStatus === 'COMPLETED')) return false;
      return now - time(entry.decidedAt) < DECISION_VISIBLE_MS;
    })
    .sort((a, b) => {
      const waitingA = a.decision === 'WAITING';
      const waitingB = b.decision === 'WAITING';
      if (waitingA !== waitingB) return waitingA ? 1 : -1;
      if (!waitingA) return time(b.decidedAt) - time(a.decidedAt);
      return time(a.group.primary.requestTimestamp) - time(b.group.primary.requestTimestamp);
    });
}

export const flatsOf = (group: WalkInBatchGroup): string =>
  group.items.map((item) => item.villaLabel).filter(Boolean).join(', ');
