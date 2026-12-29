/** The parts of a visitor log these figures need. */
export interface EntryLog {
  _id?: string;
  logStatus?: string;
  checkInTime?: string | null;
  createdAt?: string;
  snapshot?: { visitorName?: string };
  villa?: { unitNumber?: string } | null;
  /** The same unit, as the walk-in list sends it. */
  villaId?: { unitNumber?: string } | string | null;
}

export interface TodayEntries {
  count: number;
  last: { name: string; villa?: string; at: string } | null;
}

/** Let in, whether or not they have left again. A parcel left at the gate is not an entry. */
const ENTERED = ['INSIDE', 'COMPLETED'];

export const unitOf = (log: EntryLog): string | undefined =>
  log.villa?.unitNumber || (log.villaId && typeof log.villaId === 'object' ? log.villaId.unitNumber : undefined) || undefined;

/** When this person reached the gate. */
export const logTime = (log: EntryLog): string | undefined => log.checkInTime || log.createdAt || undefined;

/** The same log may come from more than one list; the first copy is kept. */
function unique(logs: EntryLog[]): EntryLog[] {
  const seen = new Set<string>();
  return logs.filter((log) => {
    if (!log._id) return true;
    if (seen.has(String(log._id))) return false;
    seen.add(String(log._id));
    return true;
  });
}

/** The newest logs, whatever their outcome. */
export function latestLogs(logs: EntryLog[], count: number): EntryLog[] {
  const at = (log: EntryLog) => new Date(logTime(log) || 0).getTime();
  return unique(logs).sort((a, b) => at(b) - at(a)).slice(0, count);
}

export function summariseEntries(logs: EntryLog[], since: Date): TodayEntries {
  const entries = unique(logs)
    .filter((log) => ENTERED.includes(log.logStatus || '') && log.checkInTime && new Date(log.checkInTime) >= since)
    .sort((a, b) => new Date(b.checkInTime!).getTime() - new Date(a.checkInTime!).getTime());
  const last = entries[0];
  return {
    count: entries.length,
    last: last
      ? { name: last.snapshot?.visitorName || '', villa: unitOf(last), at: last.checkInTime! }
      : null,
  };
}
