import logger from '../../utils/logger.utils.js';
import StoreWatch from './appUpdate.storeWatch.model.js';
import AppUpdate, { RELEASE_TYPES } from './appUpdate.model.js';
import appUpdateRepository from './appUpdate.repository.js';
import appUpdateService from './appUpdate.service.js';
import { compareVersions } from './appUpdate.utils.js';
import { DeviceToken } from '../deviceToken/deviceToken.model.js';
import { fetchAppStoreRelease, fetchPlayStoreRelease, loadPlayCredentials } from './appUpdate.storeClients.js';

const HOUR_MS = 60 * 60 * 1000;
const LOCK_MS = 5 * 60 * 1000;
export const DEFAULT_HOLD_HOURS = 3;

/** Is the live store version newer than the one we last knew about? */
export const isNewer = (platform, live, baseline) => {
  if (platform === 'android') return Number(live.versionCode) > Number(baseline.versionCode || 0);
  return compareVersions(live.version, baseline.version || '0.0.0') > 0;
};

/**
 * Decides what to do with the version that is live in a store right now. Pure, so it is easy to test.
 *  BASELINE: first check ever. Remember what is live and announce nothing.
 *  IDLE:     nothing newer than what we already know.
 *  WATCH:    a newer version just appeared; start the hold period.
 *  WAIT:     still inside the hold period.
 *  ANNOUNCE: newer and held long enough.
 */
export const decideStoreAction = ({ platform, live, state, now, holdMs }) => {
  if (!state?.baselineSetAt) return 'BASELINE';

  const baseline = { version: state.baselineVersion, versionCode: state.baselineVersionCode };
  if (!isNewer(platform, live, baseline)) return 'IDLE';

  // Android builds are told apart by build number, since a version name can turn up later.
  // iOS has no build number, so its version is the identity.
  const sameCandidate =
    state.candidateFirstSeenAt &&
    (live.versionCode != null
      ? state.candidateVersionCode === live.versionCode
      : state.candidateVersion === (live.version ?? null));
  if (!sameCandidate) return 'WATCH';

  return now.getTime() - new Date(state.candidateFirstSeenAt).getTime() >= holdMs ? 'ANNOUNCE' : 'WAIT';
};

const isDuplicateKey = (error) => error?.code === 11000;

/** Saves watch state in MongoDB. Claiming also acts as a lock between backend instances. */
export const mongoStateStore = {
  async claim(platform, applicationId, now) {
    const key = { platform, applicationId };
    try {
      await StoreWatch.updateOne(key, { $setOnInsert: { lockedUntil: null } }, { upsert: true });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error; // another instance created it first
    }
    return StoreWatch.findOneAndUpdate(
      { ...key, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      { $set: { lockedUntil: new Date(now.getTime() + LOCK_MS) } },
      { returnDocument: 'after' }
    ).lean();
  },
  async save(platform, applicationId, patch) {
    await StoreWatch.updateOne({ platform, applicationId }, { $set: { ...patch, lockedUntil: null } });
  },
};

const defaultReleases = {
  async existing({ platform, applicationId, version, versionCode }) {
    if (platform === 'android') {
      return appUpdateRepository.findByPlatformAndVersionCode(platform, applicationId, versionCode);
    }
    return AppUpdate.findOne({ platform, applicationId, version }).lean();
  },
  /** iOS has no build number in the store listing, so give it the next free one. */
  async nextVersionCode(platform, applicationId) {
    const top = await AppUpdate.findOne({ platform, applicationId }).sort({ versionCode: -1 }).select('versionCode').lean();
    return (top?.versionCode || 0) + 1;
  },
  async create(payload) {
    return appUpdateService.createRelease(payload, null, { source: 'STORE_WATCH' });
  },
  publish: (id) => appUpdateService.publishRelease(id, null),
  announce: (id) => appUpdateService.announceRelease(id, null, false, 'store-watch'),
  /** The Play Console only gives a build number; the version name may be missing from the release name. */
  async versionNameForCode(platform, versionCode) {
    const device = await DeviceToken.findOne({ platform, versionCode, appVersion: { $ne: null } })
      .sort({ lastUsedAt: -1 })
      .select('appVersion')
      .lean();
    return device?.appVersion || null;
  },
};

/**
 * Checks one platform and, when a new version has been live long enough, records it and announces it.
 * Everything outside the store is injectable so tests need no network or database.
 */
export const checkPlatform = async ({
  platform,
  applicationId,
  fetchLive,
  store = mongoStateStore,
  releases = defaultReleases,
  holdMs = DEFAULT_HOLD_HOURS * HOUR_MS,
  now = new Date(),
}) => {
  const state = await store.claim(platform, applicationId, now);
  if (!state) return { platform, outcome: 'BUSY' }; // another instance is checking

  const patch = { lastCheckedAt: now, lastError: null };
  let outcome = 'IDLE';
  try {
    const live = await fetchLive();
    if (!live.version && platform === 'android') {
      live.version = await releases.versionNameForCode(platform, live.versionCode);
    }

    const action = decideStoreAction({ platform, live, state, now, holdMs });
    outcome = action;

    if (action === 'BASELINE') {
      Object.assign(patch, {
        baselineVersion: live.version,
        baselineVersionCode: live.versionCode,
        baselineSetAt: now,
        candidateVersion: null,
        candidateVersionCode: null,
        candidateFirstSeenAt: null,
      });
      logger.info(`[StoreWatch] ${platform}: watching from live version ${live.version ?? live.versionCode}; nothing announced`);
    } else if (action === 'IDLE') {
      Object.assign(patch, { candidateVersion: null, candidateVersionCode: null, candidateFirstSeenAt: null });
    } else if (action === 'WATCH') {
      Object.assign(patch, {
        candidateVersion: live.version ?? null,
        candidateVersionCode: live.versionCode ?? null,
        candidateFirstSeenAt: now,
      });
      logger.info(`[StoreWatch] ${platform}: new version ${live.version ?? live.versionCode} is live; announcing after the hold period`);
    } else if (action === 'ANNOUNCE') {
      if (!live.version) {
        // Without a version name the in-app comparison cannot work, so do not announce a guess.
        outcome = 'NEEDS_VERSION';
        patch.lastError = `Build ${live.versionCode} is live but its version name is unknown. Name the Play Console release like "${live.versionCode} (1.0.x)".`;
        logger.warn(`[StoreWatch] ${platform}: ${patch.lastError}`);
      } else {
        const versionCode = live.versionCode ?? (await releases.nextVersionCode(platform, applicationId));
        const known = await releases.existing({ platform, applicationId, version: live.version, versionCode });
        if (known) {
          // An admin already added this release by hand, so leave its announcement to them.
          outcome = 'ALREADY_TRACKED';
          logger.info(`[StoreWatch] ${platform}: v${live.version} was already added manually; not announcing automatically`);
        } else {
          const created = await releases.create({
            platform,
            applicationId,
            version: live.version,
            versionCode,
            releaseType: RELEASE_TYPES.NORMAL,
            gracePeriodDays: 0,
            releaseNotes: live.releaseNotes || [],
            ...(live.storeUrl ? { storeUrl: live.storeUrl } : {}),
          });
          await releases.publish(created._id);
          await releases.announce(created._id);
          logger.info(`[StoreWatch] ${platform}: announced v${live.version} (build ${versionCode})`);
        }
        Object.assign(patch, {
          baselineVersion: live.version,
          baselineVersionCode: live.versionCode ?? null,
          baselineSetAt: now,
          candidateVersion: null,
          candidateVersionCode: null,
          candidateFirstSeenAt: null,
        });
      }
    }
  } catch (error) {
    outcome = 'ERROR';
    patch.lastError = String(error.message || error).slice(0, 500);
    logger.warn(`[StoreWatch] ${platform}: check failed: ${patch.lastError}`);
  } finally {
    await store.save(platform, applicationId, patch);
  }
  return { platform, outcome };
};

/** Reads configuration and checks every platform that can be checked. */
export const runStoreWatch = async (env = process.env) => {
  const applicationId = env.APP_UPDATE_APPLICATION_ID || 'com.atominosconsulting.nahom';
  const holdHours = Number(env.APP_UPDATE_ANNOUNCE_DELAY_HOURS);
  const holdMs = (Number.isFinite(holdHours) && holdHours >= 0 ? holdHours : DEFAULT_HOLD_HOURS) * HOUR_MS;

  const jobs = [
    {
      platform: 'ios',
      fetchLive: () => fetchAppStoreRelease({ bundleId: applicationId, country: env.APP_STORE_COUNTRY || 'in' }),
    },
  ];

  let credentials = null;
  try {
    credentials = loadPlayCredentials(env);
  } catch (error) {
    logger.warn(`[StoreWatch] android: ${error.message}`);
  }
  if (credentials) {
    jobs.push({
      platform: 'android',
      fetchLive: () => fetchPlayStoreRelease({ packageName: applicationId, credentials, track: env.GOOGLE_PLAY_TRACK || 'production' }),
    });
  }

  return Promise.all(jobs.map((job) => checkPlatform({ ...job, applicationId, holdMs })));
};

export const isStoreWatchEnabled = (env = process.env) => String(env.APP_UPDATE_STORE_WATCH_ENABLED ?? 'true').toLowerCase() !== 'false';

export const describeStoreWatchSetup = (env = process.env) => {
  let androidReady = false;
  try {
    androidReady = Boolean(loadPlayCredentials(env));
  } catch {
    androidReady = false;
  }
  return { androidReady };
};

