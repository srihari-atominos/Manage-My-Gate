import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Last-known answers of read requests, kept on the device so screens still show the latest data when
 * the phone is offline or the server is down. Entries belong to one user and community, expire after
 * a week and are wiped at logout. Files live in the app's private storage (encrypted at rest by iOS
 * and Android device encryption).
 */
const DIR = `${FileSystem.documentDirectory || ''}offline-cache/`;
export const OFFLINE_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRY_BYTES = 512 * 1024;

const enabled = () => Platform.OS !== 'web' && Boolean(FileSystem.documentDirectory);

/** djb2, enough to turn a request into a safe file name. */
const hash = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

export const offlineCacheKey = (parts: {
  userId?: string | null;
  orgId?: string | null;
  url?: string;
  params?: unknown;
}) => `${parts.userId || 'anon'}|${parts.orgId || 'default'}|${parts.url || ''}|${JSON.stringify(parts.params || {})}`;

let dirReady: Promise<void> | null = null;
const ensureDir = () => {
  if (!dirReady) {
    dirReady = FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  }
  return dirReady;
};

export const saveOffline = async (key: string, data: unknown) => {
  if (!enabled()) return;
  try {
    const body = JSON.stringify({ key, savedAt: Date.now(), data });
    if (body.length > MAX_ENTRY_BYTES) return;
    await ensureDir();
    await FileSystem.writeAsStringAsync(`${DIR}${hash(key)}.json`, body);
  } catch {
    // A full disk or a write error must never break the request that produced the data.
  }
};

export const readOffline = async (key: string, now = Date.now()): Promise<{ data: any; savedAt: number } | null> => {
  if (!enabled()) return null;
  try {
    const raw = await FileSystem.readAsStringAsync(`${DIR}${hash(key)}.json`);
    const entry = JSON.parse(raw);
    // The key is stored too, so a hash collision can never show another request's (or user's) data.
    if (!entry || entry.key !== key) return null;
    if (now - Number(entry.savedAt) > OFFLINE_CACHE_MAX_AGE_MS) return null;
    return { data: entry.data, savedAt: Number(entry.savedAt) };
  } catch {
    return null;
  }
};

/** Called at logout and account switch: the next person on this phone must not see the data. */
export const clearOfflineCache = async () => {
  if (!enabled()) return;
  dirReady = null;
  await FileSystem.deleteAsync(DIR, { idempotent: true }).catch(() => {});
};
