import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Sentry from '@sentry/react-native';

/**
 * Sends app crashes to both Sentry (when EXPO_PUBLIC_SENTRY_DSN is configured) and the Nahom
 * server (POST /public/client-errors), so crashes show up in real-time dashboards and server
 * logs. No personal data is sent: only error message, stack, screen, and app/OS version.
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
let sentryInitialized = false;

const getSentryDsn = () => (process.env.EXPO_PUBLIC_SENTRY_DSN || '').trim();

const ensureSentryInitialized = () => {
  if (sentryInitialized) return true;
  const dsn = getSentryDsn();
  if (!dsn || typeof Sentry?.init !== 'function') return false;
  try {
    const info = appInfo();
    Sentry.init({
      dsn,
      enabled: !__DEV__ || process.env.EXPO_PUBLIC_SENTRY_ENABLE_DEV === 'true',
      environment: __DEV__ ? 'development' : 'production',
      release: info.appVersion ? `nahom-mobile@${info.appVersion}+${info.buildNumber || '0'}` : undefined,
      tracesSampleRate: __DEV__ ? 0 : 0.2,
      sendDefaultPii: false,
    });
    sentryInitialized = true;
    return true;
  } catch {
    return false;
  }
};

export const configureCrashReporter = (getBaseUrl: () => string) => {
  baseUrlResolver = getBaseUrl;
  ensureSentryInitialized();
};

export const wrapRootWithSentry = <P extends Record<string, unknown>>(
  Component: React.ComponentType<P>,
): React.ComponentType<P> => {
  if (ensureSentryInitialized() && typeof Sentry?.wrap === 'function') {
    return Sentry.wrap(Component as React.ComponentType<Record<string, unknown>>) as React.ComponentType<P>;
  }
  return Component;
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
    if (ensureSentryInitialized() && typeof Sentry?.captureException === 'function') {
      Sentry.captureException(err, {
        tags: {
          screen: details.screen || 'unknown',
          source: details.source || 'app',
          fatal: String(Boolean(details.fatal)),
        },
      });
    }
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
