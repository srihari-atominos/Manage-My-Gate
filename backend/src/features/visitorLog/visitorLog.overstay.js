import VisitorLog from './visitorLog.model.js';
import '../visitorPass/visitorPass.model.js';
import { Organization } from '../organization/organization.model.js';
import notificationService from '../notification/notification.service.js';
import logger from '../../utils/logger.utils.js';

/** Minutes a visitor may stay before an alert, by pass type. WALK_IN covers entries without a pass. */
export const DEFAULT_OVERSTAY_MINUTES = Object.freeze({
  DELIVERY: 45,
  CAB: 30,
  GUEST: 720,
  ADMIN_GUEST: 720,
  SERVICE: 720,
  WALK_IN: 240,
});

// Entries older than this were most likely never checked out. Alerting on them would only be noise.
const LOOKBACK_MS = 48 * 60 * 60 * 1000;
const MAX_MINUTES = 24 * 60;

export const resolveOverstayLimits = (stored) => {
  const limits = { ...DEFAULT_OVERSTAY_MINUTES };
  for (const key of Object.keys(limits)) {
    const value = stored?.[key];
    if (Number.isInteger(value) && value >= 1 && value <= MAX_MINUTES) limits[key] = value;
  }
  return limits;
};

export const getOverstayLimits = async (orgId) => {
  const org = await Organization.findById(orgId).select('visitorSettings').lean();
  return resolveOverstayLimits(org?.visitorSettings?.overstayMinutes);
};

export const updateOverstayLimits = async (orgId, changes) => {
  const set = {};
  for (const [key, value] of Object.entries(changes)) {
    set[`visitorSettings.overstayMinutes.${key}`] = value;
  }
  await Organization.updateOne({ _id: orgId }, { $set: set });
  return getOverstayLimits(orgId);
};

const notify = async (log, minutesInside) => {
  const visitorName = log.snapshot?.visitorName || 'Visitor';
  const hours = Math.floor(minutesInside / 60);
  const duration = hours ? `${hours} h ${minutesInside % 60} min` : `${minutesInside} min`;
  const logId = String(log._id);
  const recipients = [
    { id: log.guardId, actionUrl: '#/visitor-management?tab=live', body: `${visitorName} has been inside for ${duration}. Check them out if they have left.` },
    { id: log.residentId, actionUrl: '/(resident)/visitor/resident-passes', body: `${visitorName} has been inside for ${duration}. Contact security if this is unexpected.` },
  ];
  const sent = new Set();
  for (const { id, actionUrl, body } of recipients) {
    if (!id || sent.has(String(id))) continue;
    sent.add(String(id));
    try {
      await notificationService.createNotification({
        recipientId: id,
        orgId: log.orgId,
        title: 'Visitor Overstay',
        body,
        actionUrl,
        type: 'WARNING',
        dedupKey: `visitor-overstay:${logId}:${id}`,
        metadata: { logId, visitorLogId: logId, entityId: logId, type: 'VISITOR_OVERSTAY', channelId: 'visitors', visitorName },
      });
    } catch (error) {
      logger.error(`[VisitorOverstay] Failed to notify ${id} about log ${logId}:`, error);
    }
  }
};

/** Alerts once for every visitor still inside past their limit. Returns the number of entries alerted. */
export const runOverstayCheck = async (now = new Date()) => {
  // No limit can be shorter than a minute, so anything newer cannot be overdue yet.
  const candidates = await VisitorLog.find({
    logStatus: 'INSIDE',
    overstayAlertedAt: null,
    checkInTime: { $gte: new Date(now.getTime() - LOOKBACK_MS), $lte: new Date(now.getTime() - 60 * 1000) },
  })
    .select('orgId passId guardId residentId snapshot.visitorName checkInTime')
    .populate({ path: 'passId', select: 'passType' })
    .lean();

  const limitsByOrg = new Map();
  let alerted = 0;
  for (const log of candidates) {
    const orgId = String(log.orgId);
    if (!limitsByOrg.has(orgId)) limitsByOrg.set(orgId, await getOverstayLimits(orgId));
    const limits = limitsByOrg.get(orgId);
    const limit = limits[log.passId?.passType] ?? limits.WALK_IN;
    const minutesInside = Math.floor((now.getTime() - new Date(log.checkInTime).getTime()) / 60000);
    if (minutesInside <= limit) continue;

    // Claim the entry first so a second server instance, or a checkout meanwhile, sends nothing.
    const claim = await VisitorLog.updateOne(
      { _id: log._id, logStatus: 'INSIDE', overstayAlertedAt: null },
      { $set: { overstayAlertedAt: now } }
    );
    if (!claim.modifiedCount) continue;
    await notify(log, minutesInside);
    alerted += 1;
  }
  return alerted;
};
