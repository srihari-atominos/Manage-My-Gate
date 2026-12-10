import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Sends app crashes to the Nahom server (POST /public/client-errors), so they show up in the server
 * logs when they happen rather than when a client phones in. No personal data is sent: the error
 * message, stack, screen and app/OS version only. Reports that fail (phone offline) wait in memory
 * and go out with the next one.
 */
type Report = {
  message: string;
  stack?: string;
  screen?: string;
  fatal?: boolean;
  source?: string;
};

const MAX_PENDING = 10;
const DEDUPE_WINDOW_MS = 60_000;
const pending: Record<string, unknown>[] = [];
const recentlySent = new Map<string, number>();
let baseUrlResolver: (() => string) | null = null;

export const configureCrashReporter = (getBaseUrl: () => string) => {
  baseUrlResolver = getBaseUrl;
};

const appInfo = () => ({
  platform: Platform.OS,
  osVersion: String(Platform.Version ?? ''),
  appVersion: Constants.expoConfig?.version || '',
  buildNumber:
    Platform.OS === 'ios'
      ? Constants.expoConfig?.ios?.buildNumber || ''
      : String(Constants.expoConfig?.android?.versionCode ?? ''),
});

const flush = async () => {
  if (!baseUrlResolver) return;
  while (pending.length > 0) {
    const next = pending[0];
    try {
      await axios.post(`${baseUrlResolver()}/public/client-errors`, next, { timeout: 8000 });
      pending.shift();
    } catch {
      return; // still offline; try again with the next report
    }
  }
};

export const reportCrash = (error: unknown, details: Omit<Report, 'message' | 'stack'> = {}) => {
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    const signature = `${err.message}|${details.screen || ''}`;
    const now = Date.now();
    const last = recentlySent.get(signature);
    if (last && now - last < DEDUPE_WINDOW_MS) return; // a render loop must not flood the server
    recentlySent.set(signature, now);
    pending.push({ message: err.message, stack: err.stack, ...details, ...appInfo() });
    if (pending.length > MAX_PENDING) pending.shift();
    void flush();
  } catch {
    // Reporting must never cause a second crash.
  }
};

let installed = false;

/** Catches errors no screen handled (event handlers, timers) in addition to the error screens. */
export const installGlobalCrashHandler = () => {
  if (installed) return;
  installed = true;
  const errorUtils = (global as any).ErrorUtils;
  if (!errorUtils?.setGlobalHandler) return;
  const previous = errorUtils.getGlobalHandler?.();
  errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
    reportCrash(error, { fatal: Boolean(isFatal), source: 'global' });
    previous?.(error, isFatal);
  });
};

/** For tests. */
export const __pendingCrashReports = () => pending.length;
