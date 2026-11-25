import cron from 'node-cron';
import auditLogService from './auditLog.services.js';
import auditLogSettingService from '../auditLogSetting/auditLogSetting.service.js';
import logger from '../../utils/logger.utils.js';

class AuditLogCron {
  init() {
    logger.info('Initializing AuditLog Cron & Retention Scheduler...');

    // Ensure MongoDB TTL retention policy index exists on startup
    auditLogService.ensureRetentionPolicy().catch((err) => {
      logger.error('Failed to ensure AuditLog retention policy on startup:', err);
    });

    // Run daily at 01:00 UTC to proactively purge logs older than the configured retention days
    cron.schedule('0 1 * * *', async () => {
      try {
        const retentionDays = await auditLogSettingService.getRetentionDays();
        logger.info(`[AuditLogCron] Executing daily audit log purge for logs older than ${retentionDays} days...`);
        const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
        await auditLogService.purgeExpiredLogs(cutoffDate);
      } catch (error) {
        logger.error('[AuditLogCron] Error purging expired audit logs:', error);
      }
    });
  }
}

export default new AuditLogCron();
