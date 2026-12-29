const files: Record<string, string> = {};
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  makeDirectoryAsync: jest.fn(async () => {}),
  writeAsStringAsync: jest.fn(async (path: string, body: string) => { files[path] = body; }),
  readAsStringAsync: jest.fn(async (path: string) => {
    if (!(path in files)) throw new Error('missing');
    return files[path];
  }),
  deleteAsync: jest.fn(async (path: string) => { Object.keys(files).filter((k) => k.startsWith(path)).forEach((k) => delete files[k]); }),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

import { isFeatureUnavailable, isMaintenanceResponse, isOfflineCacheable, isTransientFailure, retryDelayMs, shouldRetryRequest } from '../requestResilience';
import { clearOfflineCache, offlineCacheKey, OFFLINE_CACHE_MAX_AGE_MS, readOffline, saveOffline } from '../offlineCache';
import { __resetQueueForTests, clearQueue, enqueueAction, flushQueue, getQueuedActions, registerQueueHandler } from '../offlineQueue';

const netErr = { request: {}, message: 'Network Error' };

describe('retry rules', () => {
  it('retries a failed read twice, never a write', () => {
    expect(shouldRetryRequest({ method: 'get' }, netErr, true)).toBe(true);
    expect(shouldRetryRequest({ method: 'get', _retryCount: 2 }, netErr, true)).toBe(false);
    expect(shouldRetryRequest({ method: 'post' }, netErr, true)).toBe(false);
  });
  it('does not retry when the phone is offline, on 4xx, or during maintenance', () => {
    expect(shouldRetryRequest({ method: 'get' }, netErr, false)).toBe(false);
    expect(shouldRetryRequest({ method: 'get' }, { response: { status: 404 } }, true)).toBe(false);
    const maint = { response: { status: 503, data: { code: 'MAINTENANCE' } } };
    expect(isMaintenanceResponse(maint)).toBe(true);
    expect(shouldRetryRequest({ method: 'get' }, maint, true)).toBe(false);
  });
  it('treats gateway errors as passing', () => {
    expect(isTransientFailure({ response: { status: 502 } })).toBe(true);
    expect(isTransientFailure({ response: { status: 500 } })).toBe(false);
  });
  it('waits longer each time', () => {
    expect(retryDelayMs(0, () => 0)).toBe(500);
    expect(retryDelayMs(1, () => 0)).toBe(1500);
  });
  it('never saves login, payment or download answers', () => {
    expect(isOfflineCacheable({ method: 'get', url: '/visitor-pass/org/1' })).toBe(true);
    expect(isOfflineCacheable({ method: 'get', url: '/auth/me' })).toBe(false);
    expect(isOfflineCacheable({ method: 'get', url: '/payments/order' })).toBe(false);
    expect(isOfflineCacheable({ method: 'get', url: '/x', responseType: 'blob' })).toBe(false);
    expect(isOfflineCacheable({ method: 'post', url: '/complaints' })).toBe(false);
  });
});

describe('one feature down', () => {
  it('is told apart from the whole server being down', () => {
    const face = { response: { status: 503, data: { success: false, code: 'FACE_SERVICE_UNAVAILABLE' } } };
    expect(isFeatureUnavailable(face)).toBe(true);
    expect(isFeatureUnavailable({ response: { status: 503, data: '<html>Service Unavailable</html>' } })).toBe(false);
    expect(isFeatureUnavailable({ response: { status: 503, data: { success: false, code: 'MAINTENANCE' } } })).toBe(false);
    expect(isFeatureUnavailable(netErr)).toBe(false);
  });
});

describe('offline saved data', () => {
  it('returns the last answer for the same user and community only', async () => {
    const mine = offlineCacheKey({ userId: 'u1', orgId: 'o1', url: '/notices' });
    const other = offlineCacheKey({ userId: 'u2', orgId: 'o1', url: '/notices' });
    await saveOffline(mine, { success: true, data: [1, 2] });
    expect((await readOffline(mine))?.data).toEqual({ success: true, data: [1, 2] });
    expect(await readOffline(other)).toBeNull();
  });
  it('forgets answers older than a week and everything at logout', async () => {
    const key = offlineCacheKey({ userId: 'u1', orgId: 'o1', url: '/dues' });
    await saveOffline(key, { data: 1 });
    expect(await readOffline(key, Date.now() + OFFLINE_CACHE_MAX_AGE_MS + 1)).toBeNull();
    await clearOfflineCache();
    expect(await readOffline(key)).toBeNull();
  });
});

describe('offline action queue', () => {
  beforeEach(() => __resetQueueForTests());

  it('sends saved actions in order once, and only for the user who made them', async () => {
    const sent: string[] = [];
    registerQueueHandler('t', async (a) => { sent.push(a.id); return 'sent'; });
    await enqueueAction({ id: 'a', kind: 't', payload: {}, userId: 'u1', orgId: null });
    await enqueueAction({ id: 'a', kind: 't', payload: {}, userId: 'u1', orgId: null }); // double tap
    await enqueueAction({ id: 'b', kind: 't', payload: {}, userId: 'u2', orgId: null });
    await flushQueue('u1');
    expect(sent).toEqual(['a']);
    expect((await getQueuedActions()).map((i) => i.id)).toEqual(['b']);
  });

  it('keeps an action while offline and drops one the server refused', async () => {
    const dropped: string[] = [];
    let online = false;
    registerQueueHandler('t', async (a) => (a.id === 'bad' ? 'drop' : online ? 'sent' : 'retry'));
    await enqueueAction({ id: 'ok', kind: 't', payload: {}, userId: 'u1', orgId: null });
    await flushQueue('u1');
    expect((await getQueuedActions('u1')).length).toBe(1);
    online = true;
    await enqueueAction({ id: 'bad', kind: 't', payload: {}, userId: 'u1', orgId: null });
    await flushQueue('u1', (a) => dropped.push(a.id));
    expect(dropped).toEqual(['bad']);
    expect(await getQueuedActions('u1')).toEqual([]);
  });

  it('logout discards personal actions but keeps gate entries', async () => {
    await enqueueAction({ id: 'c', kind: 'complaint:create', payload: {}, userId: 'u1', orgId: null });
    await enqueueAction({ id: 'g', kind: 'gate:checkin', payload: {}, userId: 'u1', orgId: 'o1' });
    await clearQueue();
    expect((await getQueuedActions()).map((i) => i.id)).toEqual(['g']);
  });
});

describe('offline banner', () => {
  it('clears as soon as the server answers, even if the phone still claims to be offline', async () => {
    jest.resetModules();
    jest.doMock('@react-native-community/netinfo', () => ({
      addEventListener: jest.fn(),
      fetch: jest.fn(),
      refresh: jest.fn(async () => ({ isConnected: true, isInternetReachable: false })),
    }));
    const net = require('../networkStatus');
    await net.refreshNetworkStatus();
    expect(net.getNetworkStatus()).toMatchObject({ isOnline: false, issue: 'offline' });
    net.reportApiSuccess('/visitor-logs');
    expect(net.getNetworkStatus()).toMatchObject({ isOnline: true, issue: null });
    jest.dontMock('@react-native-community/netinfo');
  });
});
