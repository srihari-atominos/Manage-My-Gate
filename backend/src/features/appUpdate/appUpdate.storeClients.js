import fs from 'fs';
import { GoogleAuth } from 'google-auth-library';

const SEMVER = /\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?/;
const PLAY_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const REQUEST_TIMEOUT_MS = 20000;

const toNotes = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => line.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 6);

/**
 * Reads the version currently live on the App Store from Apple's public lookup API (no key needed).
 * @returns {Promise<{ version: string, versionCode: null, storeUrl: string|null, releaseNotes: string[] }>}
 */
export const fetchAppStoreRelease = async ({ bundleId, country = 'in', fetchImpl = fetch }) => {
  const url = `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleId)}&country=${encodeURIComponent(country)}`;
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`App Store lookup failed with HTTP ${res.status}`);

  const body = await res.json();
  const app = body?.results?.[0];
  if (!app) throw new Error(`App Store lookup found no app for ${bundleId} in the "${country}" store`);
  if (!SEMVER.test(String(app.version || ''))) {
    throw new Error(`App Store returned an unreadable version "${app.version}"`);
  }

  return {
    version: String(app.version).trim(),
    versionCode: null,
    storeUrl: app.trackViewUrl ? String(app.trackViewUrl).split('?')[0] : null,
    releaseNotes: toNotes(app.releaseNotes),
  };
};

/**
 * Service account key from GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (raw JSON or base64) or
 * GOOGLE_PLAY_SERVICE_ACCOUNT_FILE (path). Returns null when none is configured.
 */
export const loadPlayCredentials = (env = process.env) => {
  let text = null;
  const inline = String(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || '').trim();
  if (inline) {
    text = inline.startsWith('{') ? inline : Buffer.from(inline, 'base64').toString('utf8');
  } else if (env.GOOGLE_PLAY_SERVICE_ACCOUNT_FILE) {
    text = fs.readFileSync(env.GOOGLE_PLAY_SERVICE_ACCOUNT_FILE, 'utf8');
  }
  if (!text) return null;

  let credentials;
  try {
    credentials = JSON.parse(text);
  } catch {
    throw new Error('The Google Play service account key is not valid JSON');
  }
  if (!credentials.client_email || !credentials.private_key) {
    throw new Error('The Google Play service account key is missing client_email or private_key');
  }
  return credentials;
};

/** Build number and version of a release, from its Play Console name ("33 (1.0.14)" or "1.0.14"). */
const versionFromReleaseName = (name) => String(name || '').match(SEMVER)?.[0] || null;

/**
 * Reads the newest fully rolled-out release on a Play Store track through the Google Play Developer API.
 * Staged rollouts (below 100%) are ignored until they finish.
 * @param {object} opts
 * @param {(req: { method: string, url: string, data?: object }) => Promise<any>} [opts.request] - injectable for tests
 * @returns {Promise<{ version: string|null, versionCode: number, storeUrl: null, releaseNotes: string[] }>}
 */
export const fetchPlayStoreRelease = async ({ packageName, credentials, track = 'production', request }) => {
  let send = request;
  if (!send) {
    const auth = new GoogleAuth({ credentials, scopes: [PLAY_SCOPE] });
    const client = await auth.getClient();
    send = async ({ method, url, data }) =>
      (await client.request({ method, url, data, timeout: REQUEST_TIMEOUT_MS })).data;
  }

  const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}`;
  // The tracks API is only readable inside an "edit". It is never committed, only deleted afterwards.
  const edit = await send({ method: 'POST', url: `${base}/edits`, data: {} });
  if (!edit?.id) throw new Error('Google Play did not return an edit id');

  try {
    const data = await send({ method: 'GET', url: `${base}/edits/${edit.id}/tracks/${encodeURIComponent(track)}` });
    const live = (data?.releases || [])
      .filter((release) => release.status === 'completed')
      .map((release) => ({
        name: release.name,
        versionCode: Math.max(0, ...(release.versionCodes || []).map(Number).filter(Number.isFinite)),
      }))
      .filter((release) => release.versionCode > 0)
      .sort((a, b) => b.versionCode - a.versionCode)[0];

    if (!live) throw new Error(`Google Play has no fully rolled-out release on the "${track}" track`);
    return {
      version: versionFromReleaseName(live.name),
      versionCode: live.versionCode,
      storeUrl: null,
      releaseNotes: [],
    };
  } finally {
    await send({ method: 'DELETE', url: `${base}/edits/${edit.id}` }).catch(() => {});
  }
};
