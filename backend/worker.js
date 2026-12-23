import connectToDb from './src/config/db/mongodbConnectToDb.config.js';
import config from './src/config/config.js';
import logger from './src/utils/logger.utils.js';

import './src/features/user/user.listeners.js';
import './src/features/securityLog/securityLog.listeners.js';
import './src/features/complaint/complaint.listeners.js';
import './src/features/technician/technician.listeners.js';
import './src/features/staffFaceProfile/staffFaceProfile.listeners.js';
import './src/features/visitorFaceProfile/visitorFaceProfile.listeners.js';
import './src/features/auth/auth.listeners.js';
import './src/features/workspace/workspace.listeners.js';
import './src/features/poll/poll.listeners.js';
import './src/features/noticeBoard/noticeBoard.listeners.js';
import './src/features/issueReport/issueReport.listeners.js';

import complaintCron from './src/features/complaint/complaint.cron.js';
import amenityBookingCron from './src/features/amenityBooking/amenityBooking.cron.js';
import assessmentCron from './src/features/assessment/utils/assessmentCron.js';
import expenseAttemptCron from './src/features/expense/expenseAttempt.cron.js';
import invoiceReminderCron from './src/features/invoice/invoiceReminder.cron.js';
import monthlyFinanceReportCron from './src/features/communityFinance/communityFinance.monthlyReport.js';
import userCron from './src/features/user/user.cron.js';
import communityEngagementCron from './src/features/communityEngagement/communityEngagement.cron.js';
import auditLogCron from './src/features/auditLog/auditLog.cron.js';
import securityLogCron from './src/features/securityLog/securityLog.cron.js';
import visitorPassCron from './src/features/visitorPass/visitorPass.cron.js';
import visitorLogCron from './src/features/visitorLog/visitorLog.cron.js';
import issueReportCron from './src/features/issueReport/issueReport.cron.js';
import outboxWorker from './src/workers/outbox.worker.js';
import {
  amenityHoldExpirationWorker,
  amenityOutboxWorker,
  amenityReservationLifecycleWorker,
  amenityWaitlistWorker,
} from './src/features/amenityManagement/index.js';
import { startQueueWorkers, stopQueueWorkers } from './src/queues/jobQueue.service.js';
import { closeBullMqConnection } from './src/queues/bullmq.config.js';

const startWorker = async () => {
  try {
    await connectToDb();

    if (config.nodeEnv !== 'test') {
      complaintCron.init();
      amenityBookingCron.init();
      assessmentCron.init();
      invoiceReminderCron.init();
      visitorPassCron.init();
      monthlyFinanceReportCron.init();
      expenseAttemptCron.init();
      userCron.init();
      communityEngagementCron.init();
      auditLogCron.init();
      securityLogCron.init();
      visitorLogCron.init();
      issueReportCron.init();
      logger.info('[Worker] Background cron jobs initialized');
    }

    outboxWorker.init();
    amenityHoldExpirationWorker.initWorker();
    amenityOutboxWorker.initWorker();
    amenityReservationLifecycleWorker.initWorker();
    amenityWaitlistWorker.initWorker();
    startQueueWorkers();

    logger.info('[Worker] nahom-worker process is running');

    const shutdown = async (signal) => {
      logger.info(`[Worker] Received ${signal}, shutting down gracefully...`);
      try {
        amenityHoldExpirationWorker.stopWorker();
        amenityOutboxWorker.stopWorker();
        amenityReservationLifecycleWorker.stopWorker();
        amenityWaitlistWorker.stopWorker();
        await stopQueueWorkers();
        await closeBullMqConnection();
      } catch (err) {
        logger.error('[Worker] Error during shutdown:', err);
      }
      process.exit(0);
    };

    process.once('SIGTERM', () => void shutdown('SIGTERM'));
    process.once('SIGINT', () => void shutdown('SIGINT'));
  } catch (err) {
    logger.error('[Worker] Startup failed:', err);
    process.exit(1);
  }
};

startWorker();
