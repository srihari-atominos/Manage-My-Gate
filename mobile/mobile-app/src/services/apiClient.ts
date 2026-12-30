import axios, { InternalAxiosRequestConfig } from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import storage from '../utils/storage';
import { getNetworkStatus, getSafeApiErrorMessage, isNetworkFailure, isTimeoutFailure, reportApiFailure, reportApiSuccess, reportMaintenance } from './networkStatus';
import { isFeatureUnavailable, isMaintenanceResponse, isOfflineCacheable, isTransientFailure, retryDelayMs, shouldRetryRequest } from './requestResilience';
import { offlineCacheKey, readOffline, saveOffline } from './offlineCache';

// A pure JavaScript UUID v4 generator to prevent Expo native crypto errors
const generateUUID = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const IOS_PRODUCTION_API_URL = process.env.EXPO_PUBLIC_IOS_API_URL || 'https://nahom.e3esg.com/api/v1';
export const IOS_PRODUCTION_SOCKET_URL = process.env.EXPO_PUBLIC_IOS_SOCKET_URL || 'https://nahom.e3esg.com';
export const ANDROID_PRODUCTION_API_URL = process.env.EXPO_PUBLIC_ANDROID_API_URL || 'https://nahom.e3esg.com/api/v1';
export const ANDROID_PRODUCTION_SOCKET_URL = process.env.EXPO_PUBLIC_ANDROID_SOCKET_URL || 'https://nahom.e3esg.com';

export const PRODUCTION_API_URL = Platform.OS === 'ios' ? IOS_PRODUCTION_API_URL : ANDROID_PRODUCTION_API_URL;
export const PRODUCTION_SOCKET_URL = Platform.OS === 'ios' ? IOS_PRODUCTION_SOCKET_URL : ANDROID_PRODUCTION_SOCKET_URL;


let cachedApiBaseUrl: string | null = null;

export const getApiBaseUrl = () => {
  if (cachedApiBaseUrl) return cachedApiBaseUrl;
  const resolved = resolveApiBaseUrl();
  cachedApiBaseUrl = resolved;
  return resolved;
};

const resolveApiBaseUrl = () => {
  let url = process.env.EXPO_PUBLIC_API_URL;

  // On iOS, direct to the live iOS backend server
  if (Platform.OS === 'ios') {
    if (process.env.EXPO_PUBLIC_IOS_API_URL) return process.env.EXPO_PUBLIC_IOS_API_URL;
    if (url && url.includes('nahom.e3esg.com')) return url;
    if (!__DEV__) return IOS_PRODUCTION_API_URL;
  }

  // On Android, direct to the live Android backend server
  if (Platform.OS === 'android') {
    if (process.env.EXPO_PUBLIC_ANDROID_API_URL) return process.env.EXPO_PUBLIC_ANDROID_API_URL;
    if (url && url.includes('nahom.e3esg.com')) return url;
    if (!__DEV__) return ANDROID_PRODUCTION_API_URL;
  }

  // In production builds, never allow local/LAN or emulator fallback IPs
  if (!__DEV__) {
    if (!url || /^(https?:\/\/)?(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)/i.test(url)) {
      return PRODUCTION_API_URL;
    }
    return url;
  }

  // 0. Explicit local backend override during development (e.g. testing local AI assistant or new routes)
  if (process.env.EXPO_PUBLIC_USE_LOCAL_BACKEND === 'true') {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
      return `${window.location.protocol}//${window.location.hostname}:5006/api/v1`;
    }
    const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return `http://${ip}:5006/api/v1`;
      }
    }
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:5006/api/v1';
    }
    return 'http://localhost:5006/api/v1';
  }

  // 1. Web browser development: route through Metro proxy when running locally to eliminate browser CORS blocks
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const isLocalBrowser = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)$/i.test(window.location.hostname);
    if (isLocalBrowser) {
      if (url && (url.includes(':5006') || url.includes('localhost') || url.includes('127.0.0.1'))) {
        // The .env host is often a stale LAN IP (DHCP changes); the backend runs on the same
        // machine that serves this page, so reuse the browser's own hostname.
        return url.replace(/^(https?:\/\/)[^/:]+/i, `$1${window.location.hostname}`);
      }
      return `${window.location.origin}/api/v1`;
    }
    if (url) return url;
  }

  // 2. Native mobile development: if explicit remote API URL provided, prioritize it
  if (url && !url.includes('localhost') && !url.includes('127.0.0.1')) {
    return url;
  }

  // 3. Native mobile development (Expo Go / Dev Client): connect to developer's local machine running backend
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:5006/api/v1`;
    }
  }

  // 4. Android Emulator fallback
  if (Platform.OS === 'android') {
    if (!url || url.includes('localhost') || url.includes('127.0.0.1')) {
      return 'http://10.0.2.2:5006/api/v1';
    }
  }

  // 5. Default fallback
  return url || 'http://localhost:5006/api/v1';
};

export const getDefaultBaseUrl = getApiBaseUrl;

// Authentication calls must never enter the refresh-token retry flow. In
// particular, an Apple identity-token validation error must be shown as such,
// rather than being replaced with the misleading "Session expired" message.
const AUTHENTICATION_ENDPOINTS = new Set([
  '/auth/login',
  '/auth/login/email-otp',
  '/auth/login/email-otp/verify',
  '/auth/login/phone',
  '/auth/login/phone/verify',
  '/auth/refresh-token',
  '/auth/register',
  '/auth/register/verify',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/google',
  '/auth/microsoft',
  '/auth/apple',
  '/auth/logout',
  '/auth/invitations/accept',
  '/auth/accept-invite',
  '/auth/accept-invite/sso',
]);

export const isAuthenticationRequest = (url?: string): boolean => {
  if (!url) return false;

  // Axios may retain a relative route, a route prefixed with /api/v1, or an
  // absolute URL depending on the adapter. Normalize all of those forms.
  const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return [...AUTHENTICATION_ENDPOINTS].some(
    (endpoint) => normalizedPath === endpoint || normalizedPath.endsWith(endpoint)
  );
};

export const getSocketBaseUrl = () => {
  let socketUrl = process.env.EXPO_PUBLIC_SOCKET_URL;

  // On iOS, direct to the live iOS socket server
  if (Platform.OS === 'ios') {
    if (process.env.EXPO_PUBLIC_IOS_SOCKET_URL) return process.env.EXPO_PUBLIC_IOS_SOCKET_URL;
    if (socketUrl && socketUrl.includes('nahom.e3esg.com')) return socketUrl;
    if (!__DEV__) return IOS_PRODUCTION_SOCKET_URL;
  }

  // On Android, direct to the live Android socket server
  if (Platform.OS === 'android') {
    if (process.env.EXPO_PUBLIC_ANDROID_SOCKET_URL) return process.env.EXPO_PUBLIC_ANDROID_SOCKET_URL;
    if (socketUrl && socketUrl.includes('nahom.e3esg.com')) return socketUrl;
    if (!__DEV__) return ANDROID_PRODUCTION_SOCKET_URL;
  }

  // 0. Explicit local backend override during development (matches getApiBaseUrl)
  if (process.env.EXPO_PUBLIC_USE_LOCAL_BACKEND === 'true') {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
      return `${window.location.protocol}//${window.location.hostname}:5006`;
    }
    const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
        return `http://${ip}:5006`;
      }
    }
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:5006';
    }
    return 'http://localhost:5006';
  }

  // In production builds, never allow local/LAN or emulator fallback socket URLs
  if (!__DEV__) {
    if (!socketUrl || /^(https?:\/\/)?(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)/i.test(socketUrl)) {
      return PRODUCTION_SOCKET_URL;
    }
    return socketUrl;
  }

  // 1. Web browser development: align socket with browser's origin for Metro proxy
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const isLocalBrowser = /^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)$/i.test(window.location.hostname);
    if (isLocalBrowser) {
      if (socketUrl && (socketUrl.includes(':5006') || socketUrl.includes('localhost') || socketUrl.includes('127.0.0.1'))) {
        return socketUrl.replace(/^(https?:\/\/)[^/:]+/i, `$1${window.location.hostname}`);
      }
      return window.location.origin;
    }
    if (socketUrl) return socketUrl;
  }

  // 2. Native mobile development: if explicit remote socket URL provided, prioritize it
  if (socketUrl && !socketUrl.includes('localhost') && !socketUrl.includes('127.0.0.1')) {
    return socketUrl;
  }

  // 3. Native mobile development: connect socket to developer's local machine
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:5006`;
    }
  }

  // 4. Android Emulator fallback
  if (Platform.OS === 'android') {
    if (!socketUrl || socketUrl.includes('localhost') || socketUrl.includes('127.0.0.1')) {
      return 'http://10.0.2.2:5006';
    }
  }

  // 5. Default fallback
  return socketUrl || 'http://localhost:5006';
};

const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Type': 'APP',
  },
  timeout: 15000,
  withCredentials: true,
  // Treat 304 as valid to prevent unhandled cross-origin XHR network errors
  validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
});


let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: string | null) => void;
  reject: (reason: any) => void;
}> = [];

let store: any;

const inFlightRequests = new Map<string, AbortController>();
const inFlightGets = new Map<string, Promise<any>>();

interface CacheEntry {
  data: any;
  expiresAt: number;
}
const apiGetCache = new Map<string, CacheEntry>();

export const clearApiGetCache = (prefix?: string) => {
  if (!prefix) {
    apiGetCache.clear();
    return;
  }
  for (const key of apiGetCache.keys()) {
    if (key.includes(prefix)) {
      apiGetCache.delete(key);
    }
  }
};

const CACHEABLE_GET_ROUTES = [
  '/workspace/current/modules',
  '/workspace/current',
  '/dashboard/quick-actions',
  '/users/preferences',
  '/notifications',
];

const isCacheableGet = (url?: string): boolean => {
  if (!url) return false;
  return CACHEABLE_GET_ROUTES.some((route) => url.includes(route));
};

export const cancelInFlightRequests = (reason = 'Tenant switch or session termination') => {
  clearApiGetCache();
  inFlightRequests.forEach((controller) => {
    try {
      controller.abort(reason);
    } catch (e) {}
  });
  inFlightRequests.clear();
  inFlightGets.clear();
};

export const injectStore = (_store: any) => {
  store = _store;
};

/** Saved answers are per user and community, so a shared phone never shows someone else's data. */
const offlineKeyFor = (config: any) => {
  const user = store?.getState?.()?.auth?.user;
  return offlineCacheKey({
    userId: user?.id || user?._id || null,
    orgId: config?.headers?.['x-organization-id'] || null,
    url: config?.url,
    params: config?.params,
  });
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Helper to safely extract payload claims from JWT token with in-memory caching
let cachedJwtToken: string | null = null;
let cachedJwtPayload: any = null;

const decodeJwtPayload = (token: string): any => {
  if (!token || typeof token !== 'string') return null;
  if (token === cachedJwtToken && cachedJwtPayload !== null) {
    return cachedJwtPayload;
  }

  let result: any = null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    if (typeof atob === 'function') {
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      result = JSON.parse(jsonPayload);
    }
  } catch (e) {
    try {
      const parts = token.split('.');
      if (parts.length >= 2 && typeof atob === 'function') {
        result = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      }
    } catch (e2) {}
  }

  if (result) {
    cachedJwtToken = token;
    cachedJwtPayload = result;
  }
  return result;
};

// Request Interceptor: Attach headers and correlation ID
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Dynamically align baseURL with the active runtime environment
    config.baseURL = getApiBaseUrl();

    // Generate and inject a unique Request Correlation ID
    const requestId = (config.headers['X-Request-ID'] as string) || generateUUID();
    config.headers['X-Request-ID'] = requestId;
    (config as any)._requestId = requestId;

    if (!config.signal) {
      const controller = new AbortController();
      config.signal = controller.signal;
      inFlightRequests.set(requestId, controller);
    }
    config.headers['X-Client-Type'] = 'APP';

    try {
      const state = store ? (store.getState() as any) : null;

      let token = state?.auth?.token;
      if (!token) {
        token = await storage.getItem('token');
      }

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      let rawOrgId =
        state?.workspace?.activeOrganizationId ||
        state?.auth?.user?.orgId ||
        state?.auth?.user?.communityId ||
        state?.auth?.user?.organizationId ||
        state?.auth?.user?.org?._id ||
        state?.auth?.user?.org ||
        state?.auth?.user?.activeOrgId ||
        state?.auth?.user?.activeOrganizationId ||
        (Array.isArray(state?.auth?.user?.availableWorkspaces) && state?.auth?.user?.availableWorkspaces[0]?.orgId) ||
        (Array.isArray(state?.auth?.user?.availableWorkspaces) && state?.auth?.user?.availableWorkspaces[0]?._id);

      let storedUser: any = null;
      if (!rawOrgId) {
        const userStr = await storage.getItem('user');
        if (userStr) {
          try {
            storedUser = JSON.parse(userStr);
            rawOrgId =
              storedUser?.orgId ||
              storedUser?.communityId ||
              storedUser?.organizationId ||
              storedUser?.org?._id ||
              storedUser?.org ||
              storedUser?.activeOrgId ||
              storedUser?.activeOrganizationId ||
              (Array.isArray(storedUser?.availableWorkspaces) && storedUser?.availableWorkspaces[0]?.orgId) ||
              (Array.isArray(storedUser?.availableWorkspaces) && storedUser?.availableWorkspaces[0]?._id);
          } catch (e) {}
        }
      }

      // If orgId is still missing, extract it directly from the JWT token payload claims
      if (!rawOrgId && token) {
        const jwtData = decodeJwtPayload(token);
        rawOrgId =
          jwtData?.orgId ||
          jwtData?.organizationId ||
          jwtData?.org ||
          jwtData?.activeOrgId;
      }

      // Extract target orgId from URL if requesting an organization-scoped endpoint (e.g., /organizations/:id/features)
      const urlOrgMatch = config.url ? config.url.match(/\/organizations\/([a-fA-F0-9]{24})/) : null;
      // A request made from a notification names its own community, whichever one is open.
      const pinnedOrgId: string | undefined = (config as any).pinnedOrgId;
      const targetUrlOrgId = pinnedOrgId || (urlOrgMatch ? urlOrgMatch[1] : null);

      let activeOrgId =
        targetUrlOrgId ||
        (typeof rawOrgId === 'object' && rawOrgId !== null
          ? rawOrgId._id || rawOrgId.id || String(rawOrgId)
          : rawOrgId);

      // Validate against availableWorkspaces so a stale or deleted workspace context is never sent
      const availableWorkspaces =
        state?.auth?.user?.availableWorkspaces ||
        (storedUser && storedUser.availableWorkspaces);
      if (
        !targetUrlOrgId &&
        Array.isArray(availableWorkspaces) &&
        availableWorkspaces.length > 0 &&
        activeOrgId
      ) {
        const isValid = availableWorkspaces.some(
          (w: any) =>
            String(w?.orgId || w?._id || w?.id || '') === String(activeOrgId)
        );
        if (!isValid) {
          const fallback =
            availableWorkspaces[0]?.orgId ||
            availableWorkspaces[0]?._id ||
            availableWorkspaces[0]?.id;
          if (fallback) {
            activeOrgId = String(fallback);
          }
        }
      }

      if (activeOrgId && activeOrgId !== '[object Object]') {
        const explicitOrgId = config.headers['x-organization-id'] ?? config.headers['X-Organization-ID'];
        if (explicitOrgId === '' || explicitOrgId === null) {
          delete config.headers['x-organization-id'];
          delete config.headers['X-Organization-ID'];
        } else {
          config.headers['x-organization-id'] = activeOrgId;
        }
        if (pinnedOrgId || explicitOrgId === '' || explicitOrgId === null) {
          delete (config as any)._tenantId;
        } else {
          (config as any)._tenantId = activeOrgId;
        }
      }

      let rawUserId =
        state?.auth?.user?.id ||
        state?.auth?.user?._id ||
        state?.auth?.user?.userId;

      if (!rawUserId && storedUser) {
        rawUserId = storedUser?.id || storedUser?._id || storedUser?.userId;
      }

      if (!rawUserId) {
        const userStr = await storage.getItem('user');
        if (userStr) {
          try {
            storedUser = JSON.parse(userStr);
            rawUserId = storedUser?.id || storedUser?._id || storedUser?.userId;
          } catch (e) {}
        }
      }

      if (!rawUserId && token) {
        const jwtData = decodeJwtPayload(token);
        rawUserId = jwtData?.id || jwtData?._id || jwtData?.userId || jwtData?.sub;
      }

      if (rawUserId && typeof rawUserId === 'string' && rawUserId !== '[object Object]') {
        config.headers['X-User-ID'] = rawUserId;
      }
    } catch (err) {
      console.error('Failed to inject headers in mobile request interceptor:', err);
    }

    // Handle multipart form data Content-Type override for FormData payloads
    const isFormData =
      config.data &&
      (config.data instanceof FormData ||
        typeof (config.data as any)?._parts !== 'undefined' ||
        typeof (config.data as any)?.getParts === 'function');

    if (isFormData) {
      // In both Web and React Native, deleting Content-Type allows the runtime (browser/XHR)
      // to automatically set "multipart/form-data; boundary=..." with the correct boundary string.
      delete config.headers['Content-Type'];
    }

    // Check in-memory fast cache for repeated static reads
    if (config.method?.toLowerCase() === 'get' && isCacheableGet(config.url)) {
      const orgId = (config.headers as any)?.['x-organization-id'] || 'default';
      const paramsKey = config.params ? `:${JSON.stringify(config.params)}` : '';
      const cacheKey = `${orgId}:${config.url}${paramsKey}`;
      const cached = apiGetCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        config.adapter = async () => ({
          data: cached.data,
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        });
      }
    }

    // De-duplicate identical concurrent GETs (several components mounting at once, rapid
    // taps) so they share one network round trip instead of each paying full latency.
    if (
      config.method?.toLowerCase() === 'get' &&
      !config.adapter &&
      !(config as any).rawResponse &&
      !(config as any).noDedupe &&
      !config.responseType
    ) {
      const dedupeKey = [
        config.baseURL,
        config.url,
        JSON.stringify(config.params || {}),
        config.headers['x-organization-id'] || '',
        config.headers.Authorization || '',
      ].join('|');
      const defaults: any = apiClient.defaults.adapter;
      const baseAdapter = axios.getAdapter(defaults || ['xhr', 'http', 'fetch']);
      config.adapter = (cfg: any) => {
        const existing = inFlightGets.get(dedupeKey);
        if (existing) return existing;
        const p = Promise.resolve(baseAdapter(cfg)).finally(() => {
          inFlightGets.delete(dedupeKey);
        });
        inFlightGets.set(dedupeKey, p);
        return p;
      };
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Extract envelope data and handle JWT refresh
apiClient.interceptors.response.use(
  (response) => {
    const reqId = (response.config as any)?._requestId;
    if (reqId) inFlightRequests.delete(reqId);

    // F04: Discard response if tenant context switched while request was in-flight
    const reqTenantId = (response.config as any)?._tenantId;
    if (store && reqTenantId) {
      const currentState = store.getState() as any;
      const currentActiveOrgId =
        currentState?.workspace?.activeOrganizationId ||
        currentState?.auth?.user?.activeOrgId ||
        currentState?.auth?.user?.orgId ||
        null;

      if (!currentActiveOrgId || reqTenantId !== currentActiveOrgId) {
        console.warn(
          `[Mobile ApiClient] Stale tenant response discarded: requested for ${reqTenantId}, active is ${currentActiveOrgId || 'NONE (Logged out)'}`
        );
        return Promise.reject(
          new axios.Cancel(`Stale tenant response discarded for superseded tenant ${reqTenantId}`)
        );
      }
    }

    // If 304 Not Modified without body, safely return success envelope
    if (response.status === 304 && !response.data) {
      return { success: true, message: 'Not Modified', data: null, notModified: true };
    }
    reportApiSuccess(response.config?.url);
    if (isOfflineCacheable(response.config) && response.data && typeof response.data === 'object') {
      saveOffline(offlineKeyFor(response.config), response.data);
    }
    const method = response.config?.method?.toLowerCase();
    const url = response.config?.url;
    if (method === 'get' && isCacheableGet(url) && response.data) {
      const orgId = (response.config.headers as any)?.['x-organization-id'] || 'default';
      const paramsKey = response.config.params ? `:${JSON.stringify(response.config.params)}` : '';
      const cacheKey = `${orgId}:${url}${paramsKey}`;
      apiGetCache.set(cacheKey, { data: response.data, expiresAt: Date.now() + 25000 });
    } else if (method && method !== 'get') {
      if (url?.includes('quick-actions') || url?.includes('preferences') || url?.includes('workspace')) {
        clearApiGetCache();
      } else if (url?.includes('/notifications')) {
        clearApiGetCache('/notifications');
      }
    }
    // Opt-in for binary downloads that need response headers (filename, row counts)
    if ((response.config as any)?.rawResponse) return response as any;
    // Return the backend's standard { success, message, data } envelope
    return response.data;
  },
  async (error) => {
    const reqId = (error.config as any)?._requestId;
    if (reqId) inFlightRequests.delete(reqId);

    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }
    const originalRequest = error.config;

    if (isMaintenanceResponse(error)) {
      reportMaintenance(error.response?.data?.message, error.response?.data?.data?.until);
    } else if (isFeatureUnavailable(error)) reportApiSuccess(originalRequest?.url);
    else if (isTimeoutFailure(error)) reportApiFailure('timeout');
    else if (isNetworkFailure(error) || isTransientFailure(error)) reportApiFailure('backend_unavailable');

    // Reads that failed for a passing reason (no answer, timeout, gateway restart) are tried again
    // twice, waiting a little longer each time. Writes are never repeated here.
    if (shouldRetryRequest(originalRequest, error, getNetworkStatus().isOnline)) {
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;
      await wait(retryDelayMs(originalRequest._retryCount - 1));
      return apiClient(originalRequest);
    }

    // Offline, server down or under maintenance: show the last saved answer instead of an empty screen.
    if (
      isOfflineCacheable(originalRequest) &&
      (isTransientFailure(error) || isMaintenanceResponse(error) || !getNetworkStatus().isOnline)
    ) {
      const saved = await readOffline(offlineKeyFor(originalRequest));
      if (saved) {
        const envelope = saved.data && typeof saved.data === 'object' ? saved.data : { success: true, data: saved.data };
        return { ...envelope, fromCache: true, cachedAt: new Date(saved.savedAt).toISOString() };
      }
    }

    const isAuthEndpoint = isAuthenticationRequest(originalRequest?.url);

    // Web development fallback: If Metro proxy or remote backend returns 404 for newly developed features
    // (such as /ai-assistant), retry directly against the active local backend port (5006).
    if (
      __DEV__ &&
      error.response?.status === 404 &&
      originalRequest &&
      !(originalRequest as any)._fallbackTried &&
      typeof window !== 'undefined' &&
      window.location
    ) {
      const requestUrl = originalRequest.url || '';
      const isFeatureRoute =
        requestUrl.includes('/ai-assistant') ||
        requestUrl.includes('/amenities') ||
        requestUrl.includes('/polls') ||
        requestUrl.includes('/notices') ||
        requestUrl.includes('/community-finance');

      if (isFeatureRoute) {
        (originalRequest as any)._fallbackTried = true;
        let localOrigin = '';
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
          localOrigin = `${window.location.protocol}//${window.location.hostname}:5006/api/v1`;
        } else {
          const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
          const devIp = hostUri ? hostUri.split(':')[0] : (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');
          localOrigin = `http://${devIp}:5006/api/v1`;
        }
        if (originalRequest.baseURL !== localOrigin) {
          originalRequest.baseURL = localOrigin;
          return apiClient(originalRequest);
        }
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = 'Bearer ' + token;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        let refreshToken = store?.getState?.()?.auth?.refreshToken || null;
        if (!refreshToken) {
          refreshToken = await storage.getItem('refreshToken');
        }

        if (!refreshToken) {
          // Stale session without refresh token: clear storage and auto-logout cleanly
          await storage.removeItem('token');
          await storage.removeItem('refreshToken');
          await storage.removeItem('user');

          if (store) {
            try {
              store.dispatch({ type: 'auth/logout' });
            } catch (dispatchErr) {}
          }
          return Promise.reject(new Error('Session expired. Please log in again.'));
        }

        // Keep the community/role/unit the app is using; the server re-checks membership
        const activeUser: any = store?.getState?.()?.auth?.user || null;
        const res = await axios.post(
          `${getApiBaseUrl()}/auth/refresh-token`,
          {
            refreshToken,
            ...(activeUser?.orgId ? { targetOrgId: activeUser.orgId } : {}),
            ...(activeUser?.role ? { targetRole: activeUser.role } : {}),
            ...(activeUser?.villaId ? { targetVillaId: activeUser.villaId } : {}),
          },
          { headers: { 'Content-Type': 'application/json' }, withCredentials: true }
        );

        if (res.status === 200 || res.status === 201) {
          const resData = res.data?.data || res.data;
          const newToken = resData?.token || res.data?.token;
          const newRefreshToken = resData?.refreshToken || res.data?.refreshToken || refreshToken;

          if (newToken) {
            await storage.setItem('token', newToken);
            if (newRefreshToken) {
              await storage.setItem('refreshToken', newRefreshToken);
            }

            if (store) {
              try {
                store.dispatch({
                  type: 'auth/updateTokenAndUser',
                  payload: { token: newToken, refreshToken: newRefreshToken },
                });
              } catch (dispatchErr) {
                console.error('Failed to update refreshed token in store:', dispatchErr);
              }
            }

            apiClient.defaults.headers.common['Authorization'] = 'Bearer ' + newToken;
            originalRequest.headers['Authorization'] = 'Bearer ' + newToken;

            processQueue(null, newToken);
            return apiClient(originalRequest);
          }
        }
        throw new Error('Session expired. Please log in again.');
      } catch (refreshError: any) {
        processQueue(refreshError, null);

        // A connectivity failure during token refresh is not proof that the session expired.
        // Preserve the local session and let normal recovery retry after reconnection.
        if (isNetworkFailure(refreshError) || isTimeoutFailure(refreshError)) {
          if (isTimeoutFailure(refreshError)) reportApiFailure('timeout');
          else reportApiFailure('backend_unavailable');
          return Promise.reject(Object.assign(refreshError, { message: getSafeApiErrorMessage(refreshError) }));
        }

        // Wipe local storage items so stale credentials don't persist
        try {
          await storage.removeItem('token');
          await storage.removeItem('refreshToken');
          await storage.removeItem('user');
        } catch (e) {}

        if (store) {
          try {
            store.dispatch({ type: 'auth/logout' });
          } catch (dispatchErr) {
            console.error('Failed to trigger mobile auto-logout on refresh failure', dispatchErr);
          }
        }
        return Promise.reject(new Error('Session expired. Please log in again.'));
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 400 && error.response?.data?.message === 'Workspace context is required.') {
      console.warn('[ApiClient] Workspace context missing on request. Preserving session.');
    }

    if (
      (error.response?.status === 403 || error.response?.status === 404) &&
      error.response?.data?.message &&
      (
        error.response.data.message.includes('Active workspace context does not match') ||
        error.response.data.message.includes('not a member of the requested community') ||
        error.response.data.message.includes('do not have an active membership') ||
        error.response.data.message.includes('Organization not found') ||
        error.response.data.message.includes('Workspace not found')
      )
    ) {
      if (store) {
        try {
          const { switchWorkspaceContextThunk } = require('../features/auth/store/authSlice');
          store.dispatch(switchWorkspaceContextThunk({}));
        } catch (e) {}
      }
    }

    // Keep a single user-safe message at the API boundary. Screens can still render their own
    // domain errors, but no URL, backend implementation detail, or duplicate network banner leaks.
    error.message = getSafeApiErrorMessage(error);

    return Promise.reject(error);
  }
);

export default apiClient;




