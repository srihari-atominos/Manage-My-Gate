import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * The guard phone's saved copy of passes usable today, for verifying visitors while the gate has no
 * internet. Rules mirror the server's getPassEntryFailure (backend visitorPass.time.js), except that
 * revocations and blacklist changes made after the copy was saved cannot be known offline; that is
 * why an offline result is always labelled as such and re-checked by the server on sync.
 */
export type RosterPass = {
  passId: string;
  codes: string[];
  passType?: string;
  status: string;
  purpose?: string;
  visitorName?: string | null;
  vehicleNumber?: string | null;
  hostId?: string | null;
  validity: {
    startDate: string;
    endDate: string;
    timeWindowStart?: string;
    timeWindowEnd?: string;
    timeWindows?: { start?: string; end?: string }[];
    allowedDays?: number[];
  };
  usageLimit?: { maxUses?: number; currentUses?: number };
};

export type GateRoster = { orgId: string; generatedAt: string; savedAt: number; passes: RosterPass[] };

/** An offline check older than this is refused: too much may have changed (revoked passes, new ones). */
export const ROSTER_MAX_AGE_MS = 12 * 60 * 60 * 1000;
export const ROSTER_REFRESH_MS = 10 * 60 * 1000;

const fileFor = (orgId: string) => `${FileSystem.documentDirectory || ''}gate-roster-${orgId}.json`;
const enabled = () => Platform.OS !== 'web' && Boolean(FileSystem.documentDirectory);
const memory = new Map<string, GateRoster>();

export const saveRoster = async (orgId: string, data: { generatedAt: string; passes: RosterPass[] }) => {
  const roster: GateRoster = { orgId, generatedAt: data.generatedAt, savedAt: Date.now(), passes: data.passes || [] };
  memory.set(orgId, roster);
  if (!enabled()) return roster;
  try {
    await FileSystem.writeAsStringAsync(fileFor(orgId), JSON.stringify(roster));
  } catch {
    // the in-memory copy still works for this session
  }
  return roster;
};

export const loadRoster = async (orgId: string): Promise<GateRoster | null> => {
  if (memory.has(orgId)) return memory.get(orgId)!;
  if (!enabled()) return null;
  try {
    const roster = JSON.parse(await FileSystem.readAsStringAsync(fileFor(orgId)));
    if (roster?.orgId !== orgId) return null;
    memory.set(orgId, roster);
    return roster;
  } catch {
    return null;
  }
};

/** Counts an offline admission locally so a single-use pass cannot be used twice while offline. */
export const recordOfflineUse = async (orgId: string, passId: string) => {
  const roster = await loadRoster(orgId);
  if (!roster) return;
  const pass = roster.passes.find((p) => p.passId === passId);
  if (!pass) return;
  pass.usageLimit = { maxUses: pass.usageLimit?.maxUses ?? 1, currentUses: (pass.usageLimit?.currentUses || 0) + 1 };
  await saveRoster(orgId, { generatedAt: roster.generatedAt, passes: roster.passes }).then((r) => {
    r.savedAt = roster.savedAt; // using a pass does not make the list fresher
    memory.set(orgId, r);
  });
};

export const findInRoster = (roster: GateRoster | null, { code, passId }: { code?: string; passId?: string }) => {
  if (!roster) return null;
  const c = String(code || '').trim().toUpperCase();
  return (
    roster.passes.find(
      (p) => (passId && p.passId === passId) || (c && p.codes.some((k) => String(k).toUpperCase() === c))
    ) || null
  );
};

const toMinutes = (hhmm?: string) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (Number.isFinite(m) ? m : 0) : NaN;
};
const inWindow = (now: number, start?: string, end?: string) => {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (Number.isNaN(s) || Number.isNaN(e)) return true;
  return s <= e ? now >= s && now <= e : now >= s || now <= e; // overnight window
};

/** Same checks as the server, against the saved copy. Returns a reason to refuse, or null. */
export const offlineEntryFailure = (pass: RosterPass, now: Date = new Date()): string | null => {
  if (!['PENDING', 'ACTIVE'].includes(pass.status)) return `Pass status is ${String(pass.status).toLowerCase()}.`;
  const start = new Date(pass.validity?.startDate).getTime();
  const end = new Date(pass.validity?.endDate).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || now.getTime() < start || now.getTime() > end) {
    return 'Pass is not valid at this date.';
  }
  const minutes = now.getHours() * 60 + now.getMinutes();
  const windows = pass.validity?.timeWindows;
  if (Array.isArray(windows) && windows.length > 0) {
    if (!windows.some((w) => inWindow(minutes, w?.start, w?.end))) return 'Pass is not valid at this time.';
  } else if (pass.validity?.timeWindowStart && pass.validity?.timeWindowEnd &&
    !inWindow(minutes, pass.validity.timeWindowStart, pass.validity.timeWindowEnd)) {
    return 'Pass is not valid at this time.';
  }
  const days = pass.validity?.allowedDays;
  if (Array.isArray(days) && days.length > 0 && !days.includes(now.getDay())) return 'Pass is not valid on this day.';
  if ((pass.usageLimit?.currentUses || 0) >= (pass.usageLimit?.maxUses || 1)) return 'Pass has already been used.';
  return null;
};

export const isRosterUsable = (roster: GateRoster | null, now = Date.now()) =>
  Boolean(roster) && now - roster!.savedAt <= ROSTER_MAX_AGE_MS;
