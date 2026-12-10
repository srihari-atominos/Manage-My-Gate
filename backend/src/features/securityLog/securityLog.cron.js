import cron from 'node-cron';
import securityLogService from './securityLog.services.js';
import logger from '../../utils/logger.utils.js';

const RETENTION_DAYS = 30;

class SecurityLogCron {
  init() {
    logger.info('Initializing SecurityLog Cron & 30-day Retention Scheduler...');

    // Ensure MongoDB TTL retention policy index exists on startup
    securityLogService.ensureRetentionPolicy().catch((err) => {
      logger.error('Failed to ensure SecurityLog retention policy on startup:', err);
    });

    // Run daily at 01:00 UTC to proactively purge security logs older than 30 days
    cron.schedule('0 1 * * *', async () => {
      try {
        logger.info(`[SecurityLogCron] Executing daily purge for security logs older than ${RETENTION_DAYS} days...`);
        const cutoffDate = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
        const result = await securityLogService.purgeExpiredLogs(cutoffDate);
        logger.info(`[SecurityLogCron] Purged ${result?.deletedCount || 0} expired security logs.`);
      } catch (error) {
        logger.error('[SecurityLogCron] Error purging expired security logs:', error);
      }
    });
  }
}

export default new SecurityLogCron();
