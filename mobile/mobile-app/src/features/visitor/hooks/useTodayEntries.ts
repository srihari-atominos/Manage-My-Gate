import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import visitorService from '@/src/features/visitor/services/visitorService';
import { latestLogs, summariseEntries, type EntryLog, type TodayEntries } from '@/src/features/visitor/utils/todayEntries';

const PAGE = 100;
const MAX_PAGES = 5;
const RECENT = 3;

/** Reads the newest logs, page by page, until they are older than `since`. */
async function logsSince(orgId: string, since: Date): Promise<EntryLog[]> {
  const logs: EntryLog[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response: any = await visitorService.getHistoryLogs(orgId, { page, limit: PAGE });
    const body = response?.success !== undefined ? response : response?.data;
    const inner = body?.data ?? body;
    const rows: EntryLog[] = Array.isArray(inner) ? inner : Array.isArray(inner?.data) ? inner.data : [];
    logs.push(...rows);
    const oldest = rows[rows.length - 1]?.createdAt;
    if (rows.length < PAGE || (oldest && new Date(oldest) < since)) break;
  }
  return logs;
}

/**
 * How many people came in today, who came last, and the newest logs. Null until first loaded; a failed
 * reload keeps the last figures. `version` reloads when it changes.
 *
 * `walkIns` is today's walk-in list. The server gives a guard whose role lacks
 * "Security Logs" an empty history, but always this list, so walk-ins still count.
 */
export function useTodayEntries(orgId: string | null | undefined, version: string, walkIns?: { rawLog?: any }[]) {
  const [state, setState] = useState<{ orgId: string; day: string; logs: EntryLog[] } | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (!orgId) return;
    const request = ++latest.current;
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    try {
      const logs = await logsSince(orgId, since);
      if (request === latest.current) setState({ orgId, day: since.toDateString(), logs });
    } catch {
      // Offline or refused: the last figures stay.
    }
  }, [orgId]);

  useEffect(() => {
    void reload();
  }, [reload, version]);

  // Another community's figures, or yesterday's, must not pass for today's.
  const current = state && state.orgId === orgId && state.day === new Date().toDateString();
  const logs = current ? state.logs : null;
  return useMemo<{ entries: TodayEntries | null; recent: EntryLog[] | null; reload: () => Promise<void> }>(() => {
    if (!logs) return { entries: null, recent: null, reload };
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    // The walk-in list first: a live answer reaches it before the history is reloaded.
    const all = [...(walkIns || []).map((item) => item.rawLog).filter(Boolean), ...logs];
    return { entries: summariseEntries(all, since), recent: latestLogs(all, RECENT), reload };
  }, [logs, walkIns, reload]);
}
