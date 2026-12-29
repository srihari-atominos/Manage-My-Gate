import { csvTime, toCsv, type CsvColumn } from '@/src/utils/csv';
import visitorService from '../services/visitorService';
import { periodRange, type Period } from './calendar';
import { unitOf, type EntryLog } from './todayEntries';
import { PASS_TYPE_LABELS, type WalkInDetails } from './walkInTypes';
import type { PassTypeKey } from '../mocks/visitorMocks';

/** A row of the visitor log history. */
export interface VisitorLog extends EntryLog {
  entryType?: string;
  checkOutTime?: string | null;
  gateName?: string;
  snapshot?: { visitorName?: string; phone?: string; vehicleNumber?: string; vehicleType?: string; purpose?: string; photoUrl?: string };
  walkIn?: WalkInDetails | null;
  villa?: { unitNumber?: string; blockOrBuilding?: string } | null;
  residentId?: { name?: string; username?: string } | null;
  guardId?: { name?: string; username?: string } | null;
  resolvedById?: { name?: string; username?: string } | null;
  passId?: { _id?: string; passType?: string } | null;
}

const EXPORT_PAGE = 200;

export async function fetchVisitorLogs(orgId: string, period: Period, page: number, limit: number) {
  const { from, to } = periodRange(period);
  const response: any = await visitorService.getHistoryLogs(orgId, {
    page,
    limit,
    from: from.toISOString(),
    to: to.toISOString(),
  });
  const body = response?.success !== undefined ? response : response?.data;
  const inner = body?.data ?? body;
  const all: VisitorLog[] = Array.isArray(inner) ? inner : Array.isArray(inner?.data) ? inner.data : [];
  // A server from before date filters ignores them and sends every log.
  const logs = all.filter((log) => {
    const at = log.createdAt ? new Date(log.createdAt) : null;
    return !at || (at >= from && at < to);
  });
  return { logs, total: Number(inner?.totalRecords ?? all.length), received: all.length };
}

export async function fetchAllVisitorLogs(orgId: string, period: Period): Promise<VisitorLog[]> {
  const logs = new Map<string, VisitorLog>();
  for (let page = 1; ; page += 1) {
    const next = await fetchVisitorLogs(orgId, period, page, EXPORT_PAGE);
    // Somebody arriving meanwhile pushes a row onto the next page as well.
    next.logs.forEach((log) => logs.set(String(log._id), log));
    if (next.received < EXPORT_PAGE) return [...logs.values()];
  }
}

const STATUS: Record<string, string> = {
  INSIDE: 'Inside', COMPLETED: 'Checked out', PENDING: 'Pending', REJECTED: 'Denied', LEFT_AT_GATE: 'Left at gate',
};
export const passTypeOf = (log: VisitorLog): string => {
  const type = (log.walkIn?.passType || log.passId?.passType || 'GUEST') as PassTypeKey;
  return PASS_TYPE_LABELS[type] || PASS_TYPE_LABELS.GUEST;
};
const nameOf = (person?: { name?: string; username?: string } | null) => person?.name || person?.username;

const COLUMNS: CsvColumn<VisitorLog>[] = [
  ['Visitor name', (log) => log.snapshot?.visitorName],
  ['Phone', (log) => log.snapshot?.phone],
  ['Pass type', passTypeOf],
  ['Villa', (log) => [unitOf(log), log.villa?.blockOrBuilding].filter(Boolean).join(' ')],
  ['Resident', (log) => nameOf(log.residentId)],
  ['Purpose', (log) => log.snapshot?.purpose],
  ['Company', (log) => log.walkIn?.provider || log.walkIn?.agencyName],
  ['Number of people', (log) => log.walkIn?.peopleCount],
  ['Vehicle type', (log) => log.snapshot?.vehicleType],
  ['Vehicle number', (log) => log.snapshot?.vehicleNumber],
  ['Status', (log) => STATUS[log.logStatus || ''] || log.logStatus],
  ['Requested at', (log) => csvTime(log.createdAt)],
  ['Checked in at', (log) => csvTime(log.checkInTime)],
  ['Checked out at', (log) => csvTime(log.checkOutTime)],
  ['Approved or denied by', (log) => nameOf(log.resolvedById)],
  ['Guard', (log) => nameOf(log.guardId)],
  ['Gate', (log) => log.gateName],
];

/** Aadhaar numbers are left out on purpose. */
export const visitorLogsCsv = (logs: VisitorLog[]): string => toCsv(COLUMNS, logs);
