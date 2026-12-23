import IORedis from 'ioredis';
import logger from '../utils/logger.utils.js';

let sharedConnection = null;

export const isBullMqEnabled = () =>
  process.env.NODE_ENV !== 'test' &&
  process.env.DISABLE_BULLMQ !== 'true' &&
  Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);

/**
 * Returns a shared BullMQ-compatible IORedis connection (`maxRetriesPerRequest: null`).
 */
export const getBullMqConnection = () => {
  if (!isBullMqEnabled()) return null;
  if (sharedConnection) return sharedConnection;

  const redisUrl = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || '127.0.0.1'}:${process.env.REDIS_PORT || 6379}`;
  sharedConnection = new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
  });

  sharedConnection.on('error', (err) => {
    logger.warn(`[BullMQ] Redis connection error: ${err.message}`);
  });

  return sharedConnection;
};

export const closeBullMqConnection = async () => {
  if (sharedConnection) {
    const conn = sharedConnection;
    sharedConnection = null;
    await conn.quit().catch(() => conn.disconnect());
  }
};
