/**
 * Visitor Log Live Activity & Gate Tripwire Service
 *
 * Formats Apple ActivityKit (Dynamic Island / Lockscreen Live Activity) and
 * Android Heads-Up interactive tripwire payloads for real-time gate clearance.
 */

export const TRIPWIRE_CATEGORIES = {
  GATE_APPROVAL: 'GATE_APPROVAL',
};

export const TRIPWIRE_ACTIONS = {
  APPROVE: 'APPROVE_VISITOR',
  LEAVE_AT_GATE: 'LEAVE_AT_GATE',
  DENY: 'DENY_VISITOR',
};

/**
 * Builds Apple ActivityKit static attributes
 * @param {Object} log - The visitor log document
 * @returns {Object} Static attributes for iOS Live Activity
 */
export const buildLiveActivityAttributes = (log) => {
  const visitorName = log?.snapshot?.visitorName || 'Visitor';
  const category =
    log?.snapshot?.category ||
    (visitorName.toLowerCase().includes('delivery') ||
    visitorName.toLowerCase().includes('swiggy') ||
    visitorName.toLowerCase().includes('zomato') ||
    visitorName.toLowerCase().includes('blinkit') ||
    visitorName.toLowerCase().includes('amazon')
      ? 'Delivery'
      : log?.entryType === 'WALK_IN'
      ? 'Walk-In'
      : 'Guest');

  return {
    activityType: 'GATE_TRIPWIRE',
    logId: String(log?._id || ''),
    residentId: String(log?.residentId || ''),
    orgId: String(log?.orgId || ''),
    visitorName,
    category,
    gateName: log?.gateName || 'Main Barrier Gate',
    vehicleNumber: log?.snapshot?.vehicleNumber || '',
    phone: log?.snapshot?.phone || '',
  };
};

/**
 * Builds Apple ActivityKit dynamic content state
 * @param {Object} log - The visitor log document
 * @returns {Object} Real-time content state
 */
export const buildLiveActivityContentState = (log) => {
  const status = log?.logStatus || 'PENDING';
  let bannerTitle = 'Gate Clearance Required';
  let subMessage = 'Waiting for your approval';

  if (status === 'INSIDE') {
    bannerTitle = 'Entry Approved';
    subMessage = 'Gate barrier raised. Welcome!';
  } else if (status === 'LEFT_AT_GATE') {
    bannerTitle = 'Parcel Authorized at Gate';
    subMessage = 'Instructed to deposit package in parcel box';
  } else if (status === 'REJECTED') {
    bannerTitle = 'Entry Denied';
    subMessage = 'Entry rejected by resident host';
  }

  return {
    status,
    bannerTitle,
    subMessage,
    waitingSince: log?.createdAt ? new Date(log.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

/**
 * Builds interactive Push Notification payload compatible with Expo Push Service
 * for Lockscreen Live Activity and Android Heads-Up banner.
 *
 * @param {Object} log - The visitor log document
 * @returns {Object} Expo push message configuration
 */
export const buildTripwirePushPayload = (log) => {
  const attributes = buildLiveActivityAttributes(log);
  const contentState = buildLiveActivityContentState(log);
  const logId = String(log?._id || '');

  return {
    title: `🚨 ${attributes.category} at ${attributes.gateName}`,
    body: `${attributes.visitorName} is requesting entry for your villa.${
      attributes.vehicleNumber ? ` [${attributes.vehicleNumber}]` : ''
    }`,
    categoryId: TRIPWIRE_CATEGORIES.GATE_APPROVAL,
    channelId: 'visitors',
    priority: 'high',
    sound: 'default',
    data: {
      type: 'VISITOR_REQUEST',
      notificationId: `tripwire-${logId}`,
      entityId: logId,
      logId,
      tripwire: true,
      route: '/(resident)/visitor/walk-ins',
      attributes,
      contentState,
    },
  };
};

export default {
  TRIPWIRE_CATEGORIES,
  TRIPWIRE_ACTIONS,
  buildLiveActivityAttributes,
  buildLiveActivityContentState,
  buildTripwirePushPayload,
};
