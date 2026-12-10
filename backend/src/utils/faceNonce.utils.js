import { messageBroker } from './messageBroker.util.js';
import HttpError from './httpError.utils.js';

// Must outlive the face verification token itself.
const MIN_NONCE_TTL_SECONDS = 180;

// Fallback when Redis isn't configured or ready. Single-process only.
const usedLocally = new Map();

function redisClient() {
  return messageBroker?.useRedis && messageBroker?.publisher?.status === 'ready' ? messageBroker.publisher : null;
}

function claimLocally(key, ttlSeconds) {
  const now = Date.now();
  for (const [usedKey, expiresAt] of usedLocally) {
    if (expiresAt <= now) usedLocally.delete(usedKey);
  }
  if (usedLocally.has(key)) return false;
  usedLocally.set(key, now + ttlSeconds * 1000);
  return true;
}

/**
 * Runs `operation` with a single-use face token nonce claimed. A second use is rejected, but the nonce is
 * handed back if the operation fails, so the guard can retry without scanning the face again.
 */
export async function withSingleUseFaceNonce({ key, expiresAtMs, usedMessage }, operation) {
  const ttlSeconds = Math.max(MIN_NONCE_TTL_SECONDS, Math.ceil((expiresAtMs - Date.now()) / 1000) + 5);
  const redis = redisClient();
  const claimed = redis
    ? Boolean(await redis.set(key, '1', 'EX', ttlSeconds, 'NX'))
    : claimLocally(key, ttlSeconds);

  if (!claimed) throw new HttpError(401, usedMessage);

  try {
    return await operation();
  } catch (err) {
    if (redis) await redis.del(key).catch(() => {});
    else usedLocally.delete(key);
    throw err;
  }
}
