import cron from 'node-cron';
import visitorLogService from './visitorLog.service.js';
import logger from '../../utils/logger.utils.js';
import { runOverstayCheck } from './visitorLog.overstay.js';
import { purgeWalkInIdCards } from './visitorLog.walkInDetails.js';

const RETENTION_DAYS = 30;

class VisitorLogCron {
  init() {
    logger.info('Initializing VisitorLog Cron & 30-day Retention Scheduler...');

    // Ensure MongoDB TTL retention policy index exists on startup
    visitorLogService.ensureRetentionPolicy().catch((err) => {
      logger.error('Failed to ensure VisitorLog retention policy on startup:', err);
    });

    cron.schedule('*/5 * * * *', async () => {
      try {
        const alerted = await runOverstayCheck();
        if (alerted) logger.info(`[VisitorLogCron] Sent overstay alerts for ${alerted} visitor(s).`);
      } catch (error) {
        logger.error('[VisitorLogCron] Overstay check failed:', error);
      }
    });

    // Run daily at 01:00 UTC to proactively purge visitor logs older than 30 days
    cron.schedule('0 1 * * *', async () => {
      try {
        logger.info(`[VisitorLogCron] Executing daily purge for visitor logs older than ${RETENTION_DAYS} days...`);
        const cutoffDate = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
        const idCards = await purgeWalkInIdCards(cutoffDate);
        if (idCards) logger.info(`[VisitorLogCron] Deleted ${idCards} expired walk-in Aadhaar card image(s).`);
        const result = await visitorLogService.purgeExpiredLogs(cutoffDate);
        logger.info(
          `[VisitorLogCron] Purged ${result?.deletedCount || 0} expired visitor logs and ${result?.filesDeleted || 0} expired photo file(s).`
        );
      } catch (error) {
        logger.error('[VisitorLogCron] Error purging expired visitor logs:', error);
      }
    });
  }
}

export default new VisitorLogCron();
