import crypto from 'crypto';

/**
 * Signed, expiring URLs for user-uploaded files.
 *
 * Uploads are personal data, so they are never served to unauthenticated callers. API responses carry
 * `?exp=<unix>&sig=<hmac>` on every upload URL (added centrally by signUploadUrlsInJson), and the static
 * guard rejects anything without a valid, unexpired signature. A signed URL is only ever issued inside a
 * response the caller was already authorised to receive.
 *
 * The expiry is rounded to a day boundary so a given file keeps the same URL all day (image caches stay warm).
 */

export const SIGNED_UPLOAD_KINDS = new Set(['avatars', 'notices', 'complaints', 'visitors', 'invoices']);

const DAY_SECONDS = 24 * 60 * 60;
// A URL is valid for 1-2 days from issue; long enough for cached lists, short enough to limit leaked links.
const TTL_DAYS = 1;

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is required to sign upload URLs.');
  return `upload-url:${secret}`;
};

const signPayload = (kind, filename, exp) =>
  crypto.createHmac('sha256', getSecret()).update(`${kind}/${filename}:${exp}`).digest('hex').slice(0, 32);

const currentExpiry = (nowMs = Date.now()) =>
  (Math.floor(nowMs / 1000 / DAY_SECONDS) + 1 + TTL_DAYS) * DAY_SECONDS;

/** `?exp=..&sig=..` for one upload. */
export function buildUploadSignature(kind, filename, nowMs = Date.now()) {
  const exp = currentExpiry(nowMs);
  return `exp=${exp}&sig=${signPayload(String(kind).toLowerCase(), filename, exp)}`;
}

export function verifyUploadSignature(kind, filename, exp, sig, nowMs = Date.now()) {
  if (!kind || !filename) return false;
  if (typeof sig !== 'string' || !/^[0-9a-f]{32}$/.test(sig)) return false;
  const expNum = Number(exp);
  if (!Number.isInteger(expNum) || expNum * 1000 < nowMs) return false;
  const expected = Buffer.from(signPayload(String(kind).toLowerCase(), String(filename), expNum), 'hex');
  const provided = Buffer.from(sig, 'hex');
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

// Matches "/uploads/<kind>/<file>", "/public/uploads/...", "uploads/..." and absolute URLs, inside a JSON string
// value, including an existing (stale) query string which is replaced.
const kindsPattern = [...SIGNED_UPLOAD_KINDS].join('|');
const UPLOAD_URL_IN_JSON = new RegExp(
  `((?:https?:\\/\\/[^"\\\\\\s/]+)?\\/?(?:public\\/)?uploads\\/(${kindsPattern})\\/([A-Za-z0-9._-]+))(?:\\?[^"\\\\]*)?(?=")`,
  'gi'
);

/** Adds signatures to every upload URL in an already-serialised JSON string. */
export function signUploadUrlsInJson(json, nowMs = Date.now()) {
  if (typeof json !== 'string' || !json.includes('uploads/')) return json;
  return json.replace(UPLOAD_URL_IN_JSON, (_m, base, kind, filename) =>
    `${base}?${buildUploadSignature(kind, filename, nowMs)}`
  );
}

/**
 * Inspects a request path (already decoded, relative to /uploads or /public). Returns null when the path is
 * not under a protected uploads folder, otherwise { kind, filename } (filename null when malformed).
 */
export function parseProtectedUploadPath(requestPath) {
  const segments = String(requestPath || '').split(/[\\/]+/).filter(Boolean);
  const idx = segments.findIndex((s) => s.toLowerCase() === 'uploads');
  // /uploads/<kind>/<file> (idx 0) or /public/uploads/... mounted at /public (idx 0 relative to the mount)
  const start = idx === -1 ? 0 : idx + 1;
  const kind = segments[start]?.toLowerCase();
  if (!kind || !SIGNED_UPLOAD_KINDS.has(kind)) return null;
  const rest = segments.slice(start + 1);
  return { kind, filename: rest.length === 1 ? rest[0] : null };
}
