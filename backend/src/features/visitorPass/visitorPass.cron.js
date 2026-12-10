import cron from 'node-cron';
import VisitorPass from './visitorPass.model.js';
import notificationService from '../notification/notification.service.js';
import logger from '../../utils/logger.utils.js';

const WINDOW_MS = 60 * 60 * 1000;

/** Tells a host their guest pass expires within the hour. One notification per pass (dedupKey). */
export async function notifyExpiringPasses(now = new Date()) {
  const passes = await VisitorPass.find({
    status: { $in: ['PENDING', 'ACTIVE'] },
    passType: { $in: ['GUEST', 'ADMIN_GUEST'] },
    'validity.endDate': { $gt: now, $lte: new Date(now.getTime() + WINDOW_MS) },
  })
    .select('_id orgId createdById visitorDetails.name validity.endDate')
    .limit(500)
    .lean();

  const results = await Promise.allSettled(
    passes
      .filter((p) => p.createdById)
      .map((p) =>
        notificationService.createNotification({
          recipientId: p.createdById,
          orgId: p.orgId,
          senderId: null,
          title: 'Visitor Pass Expiring Soon',
          body: `The pass for ${p.visitorDetails?.name || 'your guest'} expires at ${new Date(p.validity.endDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.`,
          actionUrl: '#/visitor-management',
          type: 'INFO',
          dedupKey: `pass-expiring:${p._id}`,
          metadata: { type: 'VISITOR', entityId: String(p._id), passId: String(p._id) },
        })
      )
  );
  return results.length;
}

class VisitorPassCron {
  init() {
    cron.schedule('*/15 * * * *', async () => {
      try {
        await notifyExpiringPasses();
      } catch (error) {
        logger.error(`[VisitorPassCron] Expiry reminder failed: ${error.message}`);
      }
    });
  }
}

export default new VisitorPassCron();
