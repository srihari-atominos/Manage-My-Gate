import { Queue, Worker } from 'bullmq';
import { getBullMqConnection, isBullMqEnabled } from './bullmq.config.js';
import logger from '../utils/logger.utils.js';

export const QUEUE_NAMES = Object.freeze({
  NOTIFICATIONS: 'nahom-notifications',
  PDF_REPORTS: 'nahom-pdf-reports',
  MAINTENANCE: 'nahom-maintenance',
});

const queues = new Map();
const inlineHandlers = new Map();
const activeWorkers = [];

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 2000 },
  removeOnComplete: 500,
  removeOnFail: 1000,
};

/**
 * Registers an inline/worker handler for a `(queueName, jobName)` pair.
 */
export const registerJobHandler = (queueName, jobName, handler) => {
  inlineHandlers.set(`${queueName}:${jobName}`, handler);
};

const getOrCreateQueue = (queueName) => {
  if (!isBullMqEnabled()) return null;
  if (queues.has(queueName)) return queues.get(queueName);

  const connection = getBullMqConnection();
  if (!connection) return null;

  const queue = new Queue(queueName, {
    connection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });
  queues.set(queueName, queue);
  return queue;
};

/**
 * Enqueues a background job onto BullMQ (Redis). When BullMQ/Redis is disabled
 * (e.g. unit tests or local dev without Redis), falls back to async in-process execution.
 */
export const enqueueJob = async (queueName, jobName, payload = {}, options = {}) => {
  const queue = getOrCreateQueue(queueName);
  if (queue) {
    try {
      const job = await queue.add(jobName, payload, {
        ...DEFAULT_JOB_OPTIONS,
        ...options,
      });
      return { queued: true, id: job.id, queue: queueName };
    } catch (err) {
      logger.warn(`[JobQueue] Failed to enqueue ${queueName}:${jobName}, running inline fallback: ${err.message}`);
    }
  }

  const handler = inlineHandlers.get(`${queueName}:${jobName}`);
  if (typeof handler === 'function') {
    setImmediate(() => {
      Promise.resolve(handler(payload)).catch((err) => {
        logger.error(`[JobQueue] Inline fallback failed for ${queueName}:${jobName}: ${err.message}`);
      });
    });
    return { queued: false, inline: true, queue: queueName };
  }

  return { queued: false, skipped: true, queue: queueName };
};

/**
 * Starts BullMQ Worker consumers for all registered queues (used by `worker.js`).
 */
export const startQueueWorkers = () => {
  if (!isBullMqEnabled()) {
    logger.warn('[JobQueue] BullMQ is disabled (missing REDIS_URL or test mode); skipping worker startup.');
    return [];
  }

  const connection = getBullMqConnection();
  for (const queueName of Object.values(QUEUE_NAMES)) {
    const worker = new Worker(
      queueName,
      async (job) => {
        const handler = inlineHandlers.get(`${queueName}:${job.name}`);
        if (typeof handler !== 'function') {
          logger.warn(`[JobQueue] No handler registered for ${queueName}:${job.name} (job ${job.id})`);
          return;
        }
        return await handler(job.data, job);
      },
      {
        connection,
        concurrency: Number.parseInt(process.env.BULLMQ_CONCURRENCY || '5', 10),
      }
    );

    worker.on('failed', (job, err) => {
      logger.error(`[JobQueue] Job ${queueName}:${job?.name} (${job?.id}) failed: ${err?.message}`);
    });

    activeWorkers.push(worker);
    logger.info(`[JobQueue] BullMQ worker listening on "${queueName}"`);
  }

  return activeWorkers;
};

export const stopQueueWorkers = async () => {
  await Promise.all([
    ...activeWorkers.map((w) => w.close().catch(() => {})),
    ...Array.from(queues.values()).map((q) => q.close().catch(() => {})),
  ]);
  activeWorkers.length = 0;
  queues.clear();
};
