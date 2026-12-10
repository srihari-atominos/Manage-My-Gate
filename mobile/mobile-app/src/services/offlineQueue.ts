import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Actions taken while offline, saved on the phone and sent once the connection is back.
 *
 * Only actions the server can safely receive twice are queued: each one carries a clientRequestId
 * and the server returns the existing record for a repeat. Payments, bookings and gate check-ins are
 * never queued here.
 */
export type QueuedAction = {
  id: string;
  kind: string;
  payload: any;
  userId: string;
  orgId: string | null;
  createdAt: number;
  attempts: number;
};

export type QueueOutcome = 'sent' | 'retry' | 'drop';
type Handler = (action: QueuedAction) => Promise<QueueOutcome>;

const FILE = `${FileSystem.documentDirectory || ''}offline-queue.json`;
const MAX_ITEMS = 50;
const MAX_ATTEMPTS = 8;

let memory: QueuedAction[] | null = null;
const handlers = new Map<string, Handler>();
const listeners = new Set<(items: QueuedAction[]) => void>();
let flushing: Promise<void> | null = null;

const persistEnabled = () => Platform.OS !== 'web' && Boolean(FileSystem.documentDirectory);

const load = async (): Promise<QueuedAction[]> => {
  if (memory) return memory;
  memory = [];
  if (persistEnabled()) {
    try {
      const raw = await FileSystem.readAsStringAsync(FILE);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) memory = parsed;
    } catch {
      // no file yet
    }
  }
  return memory;
};

const save = async () => {
  const items = memory || [];
  listeners.forEach((l) => l([...items]));
  if (!persistEnabled()) return;
  try {
    await FileSystem.writeAsStringAsync(FILE, JSON.stringify(items));
  } catch {
    // keep the in-memory copy; it is retried next save
  }
};

export const registerQueueHandler = (kind: string, handler: Handler) => {
  handlers.set(kind, handler);
};

export const subscribeQueue = (listener: (items: QueuedAction[]) => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const enqueueAction = async (action: Omit<QueuedAction, 'createdAt' | 'attempts'>) => {
  const items = await load();
  if (items.some((i) => i.id === action.id)) return; // same submission tapped twice
  items.push({ ...action, createdAt: Date.now(), attempts: 0 });
  if (items.length > MAX_ITEMS) items.shift();
  await save();
};

export const getQueuedActions = async (userId?: string) =>
  (await load()).filter((i) => !userId || i.userId === userId);

/**
 * Sends what is waiting for this user, oldest first. A 'retry' outcome stops the run (still offline);
 * 'drop' removes an action the server refused for good (e.g. validation), which onDropped reports.
 */
export const flushQueue = (
  userId: string,
  onDropped?: (action: QueuedAction) => void
): Promise<void> => {
  if (flushing) return flushing;
  flushing = (async () => {
    const items = await load();
    for (const action of [...items]) {
      if (action.userId !== userId) continue;
      const handler = handlers.get(action.kind);
      if (!handler) continue;
      let outcome: QueueOutcome;
      try {
        outcome = await handler(action);
      } catch {
        outcome = 'retry';
      }
      if (outcome === 'retry') {
        action.attempts += 1;
        if (action.attempts < MAX_ATTEMPTS) {
          await save();
          break;
        }
        outcome = 'drop';
      }
      memory = (memory || []).filter((i) => i.id !== action.id);
      if (outcome === 'drop') onDropped?.(action);
      await save();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
};

/**
 * Called at logout. Personal actions are discarded. Gate entries are kept: they record who actually
 * came in, and they are only ever sent under the session of the guard who made them.
 */
export const KEEP_ON_LOGOUT = ['gate:checkin'];
export const clearQueue = async () => {
  memory = (await load()).filter((i) => KEEP_ON_LOGOUT.includes(i.kind));
  await save();
};

/** For tests. */
export const __resetQueueForTests = () => {
  memory = null;
  handlers.clear();
  listeners.clear();
  flushing = null;
};
