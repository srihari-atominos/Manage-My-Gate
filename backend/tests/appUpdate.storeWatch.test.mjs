import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPlatform,
  decideStoreAction,
} from '../src/features/appUpdate/appUpdate.storeWatch.service.js';
import {
  fetchAppStoreRelease,
  fetchPlayStoreRelease,
  loadPlayCredentials,
} from '../src/features/appUpdate/appUpdate.storeClients.js';
import { needsUpdate } from '../src/features/appUpdate/appUpdate.utils.js';
import { AppUpdateService } from '../src/features/appUpdate/appUpdate.service.js';
import appUpdateRepository from '../src/features/appUpdate/appUpdate.repository.js';

const HOUR = 60 * 60 * 1000;
const T0 = new Date('2026-12-16T10:00:00Z');
const at = (hours) => new Date(T0.getTime() + hours * HOUR);

/** In-memory stand-ins so no database or network is needed. */
const makeStore = (initial = null) => {
  const doc = { baselineSetAt: null, ...initial };
  let locked = false;
  return {
    doc,
    lockOut: () => {
      locked = true;
    },
    async claim() {
      return locked ? null : { ...doc };
    },
    async save(_p, _a, patch) {
      Object.assign(doc, patch);
    },
  };
};

const makeReleases = ({ known = null, versionName = null } = {}) => {
  const calls = { create: [], publish: [], announce: [] };
  return {
    calls,
    async existing() {
      return known;
    },
    async nextVersionCode() {
      return 27;
    },
    async create(payload) {
      calls.create.push(payload);
      return { _id: 'rel1' };
    },
    async publish(id) {
      calls.publish.push(id);
    },
    async announce(id) {
      calls.announce.push(id);
    },
    async versionNameForCode() {
      return versionName;
    },
  };
};

const run = (platform, live, store, releases, now) =>
  checkPlatform({
    platform,
    applicationId: 'com.example.app',
    fetchLive: async () => ({ ...live }),
    store,
    releases,
    holdMs: 3 * HOUR,
    now,
  });

describe('decideStoreAction', () => {
  const base = { baselineSetAt: T0, baselineVersion: '1.0.13', baselineVersionCode: 32 };

  it('only remembers what is live on the very first check', () => {
    const action = decideStoreAction({
      platform: 'ios',
      live: { version: '1.0.13' },
      state: { baselineSetAt: null },
      now: T0,
      holdMs: 3 * HOUR,
    });
    assert.equal(action, 'BASELINE');
  });

  it('ignores the same or an older store version', () => {
    const ios = (v) => decideStoreAction({ platform: 'ios', live: { version: v }, state: base, now: T0, holdMs: 1 });
    assert.equal(ios('1.0.13'), 'IDLE');
    assert.equal(ios('1.0.12'), 'IDLE');
    const android = (c) =>
      decideStoreAction({ platform: 'android', live: { version: '1.0.13', versionCode: c }, state: base, now: T0, holdMs: 1 });
    assert.equal(android(32), 'IDLE');
    assert.equal(android(31), 'IDLE');
  });

  it('compares iOS versions numerically, not as text', () => {
    const state = { ...base, baselineVersion: '1.0.9' };
    const action = decideStoreAction({ platform: 'ios', live: { version: '1.0.10' }, state, now: T0, holdMs: 1 });
    assert.equal(action, 'WATCH');
  });

  it('starts, holds, then announces a newer version', () => {
    const live = { version: '1.0.14', versionCode: 33 };
    assert.equal(decideStoreAction({ platform: 'android', live, state: base, now: T0, holdMs: 3 * HOUR }), 'WATCH');
    const seen = { ...base, candidateVersion: '1.0.14', candidateVersionCode: 33, candidateFirstSeenAt: T0 };
    assert.equal(decideStoreAction({ platform: 'android', live, state: seen, now: at(2), holdMs: 3 * HOUR }), 'WAIT');
    assert.equal(decideStoreAction({ platform: 'android', live, state: seen, now: at(3), holdMs: 3 * HOUR }), 'ANNOUNCE');
  });

  it('restarts the hold when a different newer version replaces the candidate', () => {
    const seen = { ...base, candidateVersion: '1.0.14', candidateVersionCode: 33, candidateFirstSeenAt: T0 };
    const live = { version: '1.0.15', versionCode: 34 };
    assert.equal(decideStoreAction({ platform: 'android', live, state: seen, now: at(5), holdMs: 3 * HOUR }), 'WATCH');
  });
});

describe('checkPlatform', () => {
  it('announces nothing on the first check, even though a version is live', async () => {
    const store = makeStore();
    const releases = makeReleases();
    const result = await run('ios', { version: '1.0.13' }, store, releases, T0);
    assert.equal(result.outcome, 'BASELINE');
    assert.equal(store.doc.baselineVersion, '1.0.13');
    assert.equal(releases.calls.announce.length, 0);
  });

  it('announces a new iOS version once, after the hold, with the next free build number', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13' });
    const releases = makeReleases();
    const live = { version: '1.0.14', storeUrl: 'https://apps.apple.com/app/id1', releaseNotes: ['Fixes'] };

    assert.equal((await run('ios', live, store, releases, at(1))).outcome, 'WATCH');
    assert.equal((await run('ios', live, store, releases, at(2))).outcome, 'WAIT');
    assert.equal(releases.calls.announce.length, 0);

    assert.equal((await run('ios', live, store, releases, at(4.5))).outcome, 'ANNOUNCE');
    assert.equal(releases.calls.create.length, 1);
    assert.deepEqual(
      {
        platform: releases.calls.create[0].platform,
        version: releases.calls.create[0].version,
        versionCode: releases.calls.create[0].versionCode,
        releaseType: releases.calls.create[0].releaseType,
        gracePeriodDays: releases.calls.create[0].gracePeriodDays,
        storeUrl: releases.calls.create[0].storeUrl,
      },
      {
        platform: 'ios',
        version: '1.0.14',
        versionCode: 27,
        releaseType: 'NORMAL',
        gracePeriodDays: 0,
        storeUrl: 'https://apps.apple.com/app/id1',
      }
    );
    assert.deepEqual(releases.calls.publish, ['rel1']);
    assert.deepEqual(releases.calls.announce, ['rel1']);

    // The same live version on every later check must not announce again.
    assert.equal((await run('ios', live, store, releases, at(5))).outcome, 'IDLE');
    assert.equal((await run('ios', live, store, releases, at(24))).outcome, 'IDLE');
    assert.equal(releases.calls.announce.length, 1);
  });

  it('announces a new Android build using the Play Store build number', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13', baselineVersionCode: 32 });
    const releases = makeReleases();
    const live = { version: '1.0.14', versionCode: 33 };
    await run('android', live, store, releases, at(0));
    const result = await run('android', live, store, releases, at(3));
    assert.equal(result.outcome, 'ANNOUNCE');
    assert.equal(releases.calls.create[0].versionCode, 33);
    assert.equal(releases.calls.announce.length, 1);
  });

  it('never announces a release an admin already added by hand', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13' });
    const releases = makeReleases({ known: { _id: 'manual' } });
    const live = { version: '1.0.14' };
    await run('ios', live, store, releases, at(0));
    const result = await run('ios', live, store, releases, at(3));
    assert.equal(result.outcome, 'ALREADY_TRACKED');
    assert.equal(releases.calls.create.length, 0);
    assert.equal(releases.calls.announce.length, 0);
    assert.equal(store.doc.baselineVersion, '1.0.14'); // and it is not retried every 15 minutes
  });

  it('does not announce an Android build whose version name is unknown, and retries later', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13', baselineVersionCode: 32 });
    const releases = makeReleases({ versionName: null });
    const live = { version: null, versionCode: 33 };
    await run('android', live, store, releases, at(0));
    const result = await run('android', live, store, releases, at(3));
    assert.equal(result.outcome, 'NEEDS_VERSION');
    assert.match(store.doc.lastError, /version name is unknown/);
    assert.equal(releases.calls.announce.length, 0);
    assert.equal(store.doc.baselineVersionCode, 32); // still pending

    const found = makeReleases({ versionName: '1.0.14' });
    assert.equal((await run('android', { version: null, versionCode: 33 }, store, found, at(4))).outcome, 'ANNOUNCE');
    assert.equal(found.calls.create[0].version, '1.0.14');
  });

  it('skips the run when another instance holds the lock', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13' });
    store.lockOut();
    const releases = makeReleases();
    assert.equal((await run('ios', { version: '1.0.14' }, store, releases, at(9))).outcome, 'BUSY');
    assert.equal(releases.calls.announce.length, 0);
  });

  it('records a failed store check and keeps its place', async () => {
    const store = makeStore({ baselineSetAt: T0, baselineVersion: '1.0.13' });
    const result = await checkPlatform({
      platform: 'ios',
      applicationId: 'com.example.app',
      fetchLive: async () => {
        throw new Error('App Store lookup failed with HTTP 503');
      },
      store,
      releases: makeReleases(),
      holdMs: HOUR,
      now: T0,
    });
    assert.equal(result.outcome, 'ERROR');
    assert.match(store.doc.lastError, /HTTP 503/);
    assert.equal(store.doc.baselineVersion, '1.0.13');
  });
});

describe('fetchAppStoreRelease', () => {
  const reply = (body, ok = true, status = 200) => async () => ({ ok, status, json: async () => body });

  it('reads the live version, store link and notes', async () => {
    const live = await fetchAppStoreRelease({
      bundleId: 'com.example.app',
      fetchImpl: reply({
        results: [{ version: '1.0.14', trackViewUrl: 'https://apps.apple.com/in/app/x/id1?uo=4', releaseNotes: 'Faster\n\nFixes' }],
      }),
    });
    assert.deepEqual(live, {
      version: '1.0.14',
      versionCode: null,
      storeUrl: 'https://apps.apple.com/in/app/x/id1',
      releaseNotes: ['Faster', 'Fixes'],
    });
  });

  it('fails clearly when the app is not in the store or the reply is unusable', async () => {
    await assert.rejects(fetchAppStoreRelease({ bundleId: 'x', fetchImpl: reply({ results: [] }) }), /no app for x/);
    await assert.rejects(fetchAppStoreRelease({ bundleId: 'x', fetchImpl: reply({}, false, 503) }), /HTTP 503/);
    await assert.rejects(fetchAppStoreRelease({ bundleId: 'x', fetchImpl: reply({ results: [{ version: 'beta' }] }) }), /unreadable version/);
  });

  it('sends the country to Apple', async () => {
    let url;
    await fetchAppStoreRelease({
      bundleId: 'com.example.app',
      country: 'us',
      fetchImpl: async (u) => {
        url = u;
        return { ok: true, json: async () => ({ results: [{ version: '1.0.0' }] }) };
      },
    });
    assert.match(url, /bundleId=com\.example\.app&country=us$/);
  });
});

describe('fetchPlayStoreRelease', () => {
  const makeRequest = (releases) => {
    const sent = [];
    return {
      sent,
      request: async ({ method, url }) => {
        sent.push(`${method} ${url.split('/applications/')[1]}`);
        if (method === 'POST') return { id: 'edit9' };
        if (method === 'GET') return { releases };
        return {};
      },
    };
  };

  it('picks the newest fully rolled-out release and ignores staged ones', async () => {
    const { request, sent } = makeRequest([
      { name: '32 (1.0.13)', versionCodes: ['32'], status: 'completed' },
      { name: '33 (1.0.14)', versionCodes: ['33'], status: 'inProgress', userFraction: 0.2 },
    ]);
    const live = await fetchPlayStoreRelease({ packageName: 'com.example.app', request });
    assert.equal(live.versionCode, 32);
    assert.equal(live.version, '1.0.13');
    assert.deepEqual(sent, [
      'POST com.example.app/edits',
      'GET com.example.app/edits/edit9/tracks/production',
      'DELETE com.example.app/edits/edit9',
    ]); // the edit is deleted, never committed
  });

  it('reads the version from a plain release name and returns null when there is none', async () => {
    const named = makeRequest([{ name: '1.0.14', versionCodes: ['33', '34'], status: 'completed' }]);
    const a = await fetchPlayStoreRelease({ packageName: 'p', request: named.request });
    assert.deepEqual([a.version, a.versionCode], ['1.0.14', 34]);

    const unnamed = makeRequest([{ name: 'Spring release', versionCodes: ['40'], status: 'completed' }]);
    const b = await fetchPlayStoreRelease({ packageName: 'p', request: unnamed.request });
    assert.deepEqual([b.version, b.versionCode], [null, 40]);
  });

  it('fails, and still cleans up, when nothing is fully rolled out', async () => {
    const { request, sent } = makeRequest([{ name: 'x', versionCodes: ['5'], status: 'draft' }]);
    await assert.rejects(fetchPlayStoreRelease({ packageName: 'p', request }), /no fully rolled-out release/);
    assert.equal(sent.at(-1), 'DELETE p/edits/edit9');
  });
});

describe('loadPlayCredentials', () => {
  const key = { client_email: 'svc@x.iam.gserviceaccount.com', private_key: 'k' };

  it('returns null when nothing is configured', () => {
    assert.equal(loadPlayCredentials({}), null);
  });

  it('accepts raw JSON or base64', () => {
    assert.deepEqual(loadPlayCredentials({ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify(key) }), key);
    const b64 = Buffer.from(JSON.stringify(key)).toString('base64');
    assert.deepEqual(loadPlayCredentials({ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: b64 }), key);
  });

  it('rejects a key that is broken or incomplete', () => {
    assert.throws(() => loadPlayCredentials({ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: '{nope' }), /not valid JSON/);
    assert.throws(() => loadPlayCredentials({ GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: '{"a":1}' }), /missing client_email/);
  });
});

describe('needsUpdate (who receives the push)', () => {
  const android = { platform: 'android', version: '1.0.14', versionCode: 33 };
  const ios = { platform: 'ios', version: '1.0.14', versionCode: 27 };

  it('skips phones that already have the new version', () => {
    assert.equal(needsUpdate({ versionCode: 33, appVersion: '1.0.14' }, android), false);
    assert.equal(needsUpdate({ versionCode: 34 }, android), false);
    assert.equal(needsUpdate({ appVersion: '1.0.14', versionCode: 26 }, ios), false);
    assert.equal(needsUpdate({ appVersion: '1.1.0' }, ios), false);
  });

  it('includes phones on an older version, and phones whose version is unknown', () => {
    assert.equal(needsUpdate({ versionCode: 32, appVersion: '1.0.13' }, android), true);
    assert.equal(needsUpdate({ appVersion: '1.0.13', versionCode: 99 }, ios), true); // iOS ignores build numbers
    assert.equal(needsUpdate({}, android), true);
    assert.equal(needsUpdate({ appVersion: '1.0.9' }, ios), true);
  });
});

describe('iOS releases created by the store watch', () => {
  const policyFor = async (release, installed) => {
    const original = appUpdateRepository.getLatestAvailableRelease;
    appUpdateRepository.getLatestAvailableRelease = async () => release;
    try {
      return await new AppUpdateService().getReleasePolicy({
        platform: 'ios',
        applicationId: 'com.example.app',
        installedVersion: installed.version,
        installedVersionCode: installed.code,
      });
    } finally {
      appUpdateRepository.getLatestAvailableRelease = original;
    }
  };
  const release = (source) => ({
    platform: 'ios',
    applicationId: 'com.example.app',
    version: '1.0.14',
    versionCode: 27,
    releaseType: 'NORMAL',
    status: 'AVAILABLE',
    source,
    releaseNotes: [],
  });

  it('does not tell a phone on the latest version to update because of the made-up build number', async () => {
    const policy = await policyFor(release('STORE_WATCH'), { version: '1.0.14', code: 26 });
    assert.equal(policy.hasUpdate, false);
  });

  it('still tells an older iOS version to update', async () => {
    const policy = await policyFor(release('STORE_WATCH'), { version: '1.0.13', code: 25 });
    assert.equal(policy.hasUpdate, true);
  });

  it('keeps comparing build numbers for releases added by hand', async () => {
    const policy = await policyFor(release('MANUAL'), { version: '1.0.14', code: 26 });
    assert.equal(policy.hasUpdate, true);
  });
});

describe('announcement push recipients', () => {
  it('sends only to phones on the release platform that still need the update', async () => {
    const { default: appUpdateEvents, APP_UPDATE_EVENT_NAMES } = await import('../src/features/appUpdate/appUpdate.events.js');
    const { default: deviceTokenService } = await import('../src/features/deviceToken/deviceToken.services.js');
    const { default: userService } = await import('../src/features/user/user.services.js');

    const dev = (userId, platform, token, extra) => ({ userId, platform, pushToken: `ExponentPushToken[${token}]`, ...extra });
    const devices = [
      dev('u1', 'android', 'oldAndroid', { versionCode: 32, appVersion: '1.0.13' }),
      dev('u2', 'android', 'newAndroid', { versionCode: 33, appVersion: '1.0.14' }),
      dev('u3', 'ios', 'iphoneOfU3', { appVersion: '1.0.13' }),
      dev('u3', 'android', 'oldAndroidOfU3', { versionCode: 30, appVersion: '1.0.11' }),
    ];

    const saved = {
      byPlatform: deviceTokenService.getAllActiveTokensByPlatform,
      byUsers: deviceTokenService.getActiveTokensByUserIds,
      getUser: userService.getUserById,
      fetch: globalThis.fetch,
    };
    const sentTo = [];
    deviceTokenService.getAllActiveTokensByPlatform = async (platform) => devices.filter((d) => d.platform === platform);
    deviceTokenService.getActiveTokensByUserIds = async (ids) => devices.filter((d) => ids.includes(d.userId));
    userService.getUserById = async () => ({ notificationPreferences: { push: true } });
    globalThis.fetch = async (_url, init) => {
      const messages = JSON.parse(init.body);
      sentTo.push(...messages.map((m) => m.to));
      return { ok: true, json: async () => ({ data: messages.map(() => ({ status: 'ok' })) }) };
    };

    try {
      const [listener] = appUpdateEvents.listeners(APP_UPDATE_EVENT_NAMES.RELEASE_ANNOUNCED);
      await listener({
        release: { _id: 'r1', platform: 'android', version: '1.0.14', versionCode: 33, releaseType: 'NORMAL' },
      });
    } finally {
      deviceTokenService.getAllActiveTokensByPlatform = saved.byPlatform;
      deviceTokenService.getActiveTokensByUserIds = saved.byUsers;
      userService.getUserById = saved.getUser;
      globalThis.fetch = saved.fetch;
    }

    assert.deepEqual(
      [...sentTo].sort(),
      ['ExponentPushToken[oldAndroid]', 'ExponentPushToken[oldAndroidOfU3]'].sort()
    );
  });
});
