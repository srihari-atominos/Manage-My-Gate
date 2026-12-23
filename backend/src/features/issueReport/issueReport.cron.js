import cron from 'node-cron';
import issueReportService from './issueReport.service.js';
import logger from '../../utils/logger.utils.js';

const RETENTION_DAYS = 30;

class IssueReportCron {
  init() {
    logger.info('Initializing IssueReport Cron & 30-day Attachment Cleanup Scheduler...');

    // Daily at 02:15 UTC: delete attachment files for soft-deleted issue reports > 30 days ago
    cron.schedule('15 2 * * *', async () => {
      try {
        const cutoffDate = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
        const result = await issueReportService.purgeDeletedReportAttachments(cutoffDate);
        if (result.reportsProcessed > 0 || result.filesDeleted > 0) {
          logger.info(
            `[IssueReportCron] Purged ${result.filesDeleted} attachment file(s) from ${result.reportsProcessed} deleted issue report(s) older than ${RETENTION_DAYS} days.`
          );
        }
      } catch (error) {
        logger.error('[IssueReportCron] Error purging deleted issue report attachments:', error);
      }
    });
  }
}

export default new IssueReportCron();
