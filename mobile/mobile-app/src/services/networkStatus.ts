import NetInfo, { type NetInfoSubscription } from '@react-native-community/netinfo';
import { Platform } from 'react-native';

export type NetworkIssue = 'offline' | 'backend_unavailable' | 'timeout' | 'maintenance' | null;

export interface NetworkStatus {
  isOnline: boolean;
  issue: NetworkIssue;
  recoveredAt: number | null;
  /** Server's own wording and end time while planned maintenance is on. */
  maintenanceMessage?: string | null;
  maintenanceUntil?: string | null;
}

type Listener = () => void;

let status: NetworkStatus = { isOnline: true, issue: null, recoveredAt: null };
let subscription: NetInfoSubscription | null = null;
const listeners = new Set<Listener>();

const notify = () => listeners.forEach((listener) => listener());

const update = (next: Partial<NetworkStatus>) => {
  const previous = status;
  status = { ...status, ...next };
  if (
    previous.isOnline !== status.isOnline ||
    previous.issue !== status.issue ||
    previous.recoveredAt !== status.recoveredAt ||
    previous.maintenanceMessage !== status.maintenanceMessage ||
    previous.maintenanceUntil !== status.maintenanceUntil
  ) {
    notify();
  }
};

const applyNetInfoState = (state: { isConnected: boolean | null; isInternetReachable: boolean | null }) => {
  const isOnline = Boolean(state.isConnected) && state.isInternetReachable !== false;
  const cameBackOnline = !status.isOnline && isOnline;
  update({
    isOnline,
    // A restored device connection does not prove the backend is healthy. The next successful API
    // response clears a backend error, while the banner stays honest during the transition.
    issue: isOnline ? (status.issue === 'offline' ? null : status.issue) : 'offline',
    recoveredAt: cameBackOnline ? Date.now() : status.recoveredAt,
  });
};

/** The site the app actually needs. Any reply from it, even an error page, proves the internet works. */
const REACHABILITY_URL = process.env.EXPO_PUBLIC_REACHABILITY_URL || 'https://nahom.e3esg.com/';

export const startNetworkMonitoring = () => {
  if (subscription) return subscription;
  // By default the phone is probed against a Google address (or the OS's own guess), which some Wi-Fi
  // and mobile networks block or answer wrongly, showing "offline" while the app works fine.
  // Not on web: the browser blocks this cross-origin request (CORS), which would itself read as offline.
  if (Platform.OS !== 'web') {
    NetInfo.configure?.({
      useNativeReachability: false,
      reachabilityUrl: REACHABILITY_URL,
      reachabilityMethod: 'HEAD',
      reachabilityTest: async () => true,
      reachabilityRequestTimeout: 10000,
      reachabilityShortTimeout: 5000,
      reachabilityLongTimeout: 60000,
    });
  }
  subscription = NetInfo.addEventListener(applyNetInfoState);
  return subscription;
};

/** Re-check device connectivity without issuing an API request. */
export const refreshNetworkStatus = async () => {
  // refresh() re-runs the check; fetch() could just hand back the same stale answer.
  const nextState = NetInfo.refresh ? await NetInfo.refresh() : await NetInfo.fetch();
  applyNetInfoState(nextState);
  return getNetworkStatus();
};

export const stopNetworkMonitoring = () => {
  subscription?.();
  subscription = null;
};

export const getNetworkStatus = () => status;
export const subscribeNetworkStatus = (listener: Listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// These keep answering during maintenance, so their success says nothing about it being over.
const MAINTENANCE_EXEMPT = ['/public/', '/app-update', '/health'];

export const reportApiSuccess = (url?: string) => {
  // A real reply from the server outranks the phone's connectivity guess.
  if (!status.isOnline) {
    update({ isOnline: true, issue: null, recoveredAt: Date.now() });
    return;
  }
  if (status.issue === null) return;
  if (status.issue === 'maintenance' && url && MAINTENANCE_EXEMPT.some((part) => url.includes(part))) return;
  update({ issue: null, maintenanceMessage: null, maintenanceUntil: null });
};

/** The server has just answered a direct check: screens that wait for a reconnect load again. */
export const markServerReachable = () => {
  if (status.isOnline && status.issue !== 'backend_unavailable') return;
  update({ isOnline: true, issue: null, recoveredAt: Date.now() });
};

export const reportMaintenance = (message?: string | null, until?: string | null) => {
  update({ issue: 'maintenance', maintenanceMessage: message || null, maintenanceUntil: until || null });
};

export const reportApiFailure = (issue: Exclude<NetworkIssue, 'offline' | null>) => {
  if (status.isOnline) update({ issue });
};

export const isNetworkFailure = (error: any) =>
  !error?.response && (error?.code === 'ECONNABORTED' || error?.message === 'Network Error' || Boolean(error?.request));

export const isTimeoutFailure = (error: any) =>
  error?.code === 'ECONNABORTED' || String(error?.message || '').toLowerCase().includes('timeout');

export const isConnectivityErrorMessage = (message: unknown) => {
  const text = String(message || '').toLowerCase();
  return (
    text.includes("you're offline") ||
    text.includes('unable to connect') ||
    text.includes('request took too long') ||
    text.includes('network error') ||
    text.includes('service is temporarily unavailable') ||
    text.includes('connection is taking longer') ||
    text.includes('check your connection')
  );
};

export const getSafeApiErrorMessage = (error: any): string => {
  if (!getNetworkStatus().isOnline) return "You're offline. Check your connection and try again.";
  if (isTimeoutFailure(error)) return 'The request took too long. Please try again.';
  if (isNetworkFailure(error)) return 'Unable to connect. Please try again.';

  const statusCode = error?.response?.status;
  if (statusCode === 401) return error?.response?.data?.message || 'Authentication failed. Please check your credentials and try again.';
  if (statusCode === 403) return "You don't have permission to perform this action.";
  if (statusCode === 404) return 'The requested information is no longer available.';
  if (statusCode === 422) return error?.response?.data?.message || 'Please review the entered information.';
  if (statusCode === 503 && error?.response?.data?.code === 'MAINTENANCE') {
    return error?.response?.data?.message || 'Nahom is undergoing scheduled maintenance. Please try again shortly.';
  }
  if (statusCode === 429) return 'Too many requests right now. Please wait a moment and try again.';
  if (statusCode >= 500) return 'We could not complete your request. Please try again.';
  return error?.response?.data?.message || error?.message || 'Something went wrong. Please try again.';
};