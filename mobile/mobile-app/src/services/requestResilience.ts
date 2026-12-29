/**
 * Rules for when a failed request is retried and when a saved copy may be shown instead.
 * Kept free of axios/React so they can be unit tested.
 */

export const MAX_GET_RETRIES = 2;

/** Gateway errors mean the server (or the proxy in front of it) is restarting or overloaded. */
const TRANSIENT_STATUSES = new Set([502, 503, 504]);

export const isMaintenanceResponse = (error: any) =>
  error?.response?.status === 503 &&
  (error?.response?.data?.code === 'MAINTENANCE' || error?.response?.data?.data?.maintenance === true);

/**
 * The server itself answered, in its own error format: one feature is down (face scan, SMS, the
 * assistant), not NAHOM. A proxy in front of a server that is really down sends no such body.
 */
export const isFeatureUnavailable = (error: any) =>
  TRANSIENT_STATUSES.has(error?.response?.status) &&
  !isMaintenanceResponse(error) &&
  error?.response?.data?.success === false;

/** A failure that a moment later may well succeed: no answer at all, a timeout, or a gateway error. */
export const isTransientFailure = (error: any) => {
  if (!error || error.__CANCEL__) return false;
  if (isMaintenanceResponse(error)) return false;
  const status = error?.response?.status;
  if (status) return TRANSIENT_STATUSES.has(status);
  return Boolean(error?.request) || error?.code === 'ECONNABORTED' || error?.message === 'Network Error';
};

/**
 * Only reads are retried. Writes (payments, bookings, check-ins) are never repeated blindly: a write
 * that timed out may already have happened on the server.
 */
export const shouldRetryRequest = (config: any, error: any, deviceOnline: boolean) => {
  if (!config || !deviceOnline) return false;
  if (String(config.method || 'get').toLowerCase() !== 'get') return false;
  if (config.noRetry) return false;
  if ((config._retryCount || 0) >= MAX_GET_RETRIES) return false;
  return isTransientFailure(error);
};

/** 0.5s, then 1.5s (with up to 30% jitter so many phones do not retry in lockstep). */
export const retryDelayMs = (attempt: number, random: () => number = Math.random) => {
  const base = 500 * Math.pow(3, Math.max(0, attempt));
  return Math.round(base * (1 + random() * 0.3));
};

/** GET routes whose answers are never written to the device. */
const NEVER_SAVE = [
  '/auth/',
  '/ai-assistant',
  '/payments/',
  '/razorpay',
  '/wallet/order',
  '/public/',
  '/export',
  '/download',
  '/my-config',
];

export const isOfflineCacheable = (config: any) => {
  if (!config || String(config.method || 'get').toLowerCase() !== 'get') return false;
  if (config.rawResponse || config.responseType || config.noOfflineCache) return false;
  const url = String(config.url || '');
  return Boolean(url) && !NEVER_SAVE.some((part) => url.includes(part));
};
