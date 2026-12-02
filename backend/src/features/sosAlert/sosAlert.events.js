import { EventEmitter } from 'events';
import {
  dispatchSosTriggered,
  dispatchSosAcknowledged,
  dispatchSosResolved,
  dispatchSosCancelled,
} from './sosAlert.socket.js';
import { dispatchSosVoiceCalls } from './sosAlert.voice.js';
import notificationService from '../notification/notification.service.js';
import sosAlertRepository from './sosAlert.repository.js';
import logger from '../../utils/logger.utils.js';

class SosAlertEvents extends EventEmitter {}

const sosAlertEvents = new SosAlertEvents();

async function notifyRecipients({ alert, recipients = [], title, body, eventType }) {
  const alertIdStr = alert?._id ? String(alert._id) : '';
  await Promise.allSettled(
    recipients.map((recipientId) =>
      notificationService.createNotification({
        recipientId,
        orgId: alert.orgId || null,
        senderId: alert.triggeredBy,
        title,
        body,
        actionUrl: '#/sos',
        type: eventType === 'SOS_TRIGGERED' ? 'ERROR' : 'INFO',
        metadata: {
          sosAlertId: alertIdStr,
          entityId: alertIdStr,
          type: 'SOS_ALERT',
          eventType,
          villaNumber: alert.villaNumber || '',
          residentName: alert.residentName || '',
          emergencyType: alert.emergencyType || 'GENERAL',
          channelId: 'sos',
          priority: 'max',
          playAlarm: eventType === 'SOS_TRIGGERED',
        },
      })
    )
  );
}

sosAlertEvents.on('SOS_TRIGGERED', async ({ alert, guardUsers = [], neighborUsers = [] }) => {
  logger.info(`SOS event bus: SOS_TRIGGERED for alert ${alert._id}`);
  dispatchSosTriggered(alert);

  const villaLabel = alert.villaNumber ? `Villa ${alert.villaNumber}` : 'Residence';
  const descSuffix = alert.description ? ` — ${alert.description}` : '';
  const title = `🚨 SOS Emergency: ${villaLabel}`;
  const body = `${alert.residentName} triggered an SOS alert at ${villaLabel}${descSuffix}`;

  const recipientIds = [
    ...new Set([
      ...guardUsers.map((g) => String(g._id)),
      ...neighborUsers.map((n) => String(n._id)),
    ]),
  ].filter((id) => id && id !== String(alert.triggeredBy));

  notifyRecipients({ alert, recipients: recipientIds, title, body, eventType: 'SOS_TRIGGERED' }).catch((err) => {
    logger.error('Failed to create SOS notifications:', err);
  });

  // Trigger automated outbound voice calls to guards + configured neighbors
  const phoneNumbers = [
    ...guardUsers.map((g) => g.phone),
    ...neighborUsers.map((n) => n.phone),
  ].filter(Boolean);

  try {
    const callSummary = await dispatchSosVoiceCalls({
      orgId: alert.orgId,
      alert,
      phoneNumbers,
    });
    await sosAlertRepository.updateById(alert._id, alert.orgId, {
      callDispatchSummary: callSummary,
    });
  } catch (err) {
    logger.error('Failed to dispatch automated SOS voice calls:', err);
  }
});

sosAlertEvents.on('SOS_ACKNOWLEDGED', ({ alert }) => {
  logger.info(`SOS event bus: SOS_ACKNOWLEDGED for alert ${alert._id}`);
  dispatchSosAcknowledged(alert);

  const recipients = [
    alert.triggeredBy,
    ...(alert.notifiedNeighborIds || []),
  ].filter(Boolean);

  notifyRecipients({
    alert,
    recipients: [...new Set(recipients.map(String))],
    title: 'SOS Acknowledged',
    body: `${alert.acknowledgedByName || 'Security'} is responding to the SOS at ${alert.villaNumber ? `Villa ${alert.villaNumber}` : 'residence'}.`,
    eventType: 'SOS_ACKNOWLEDGED',
  }).catch((err) => {
    logger.error('Failed to create SOS acknowledged notifications:', err);
  });
});

sosAlertEvents.on('SOS_RESOLVED', ({ alert }) => {
  logger.info(`SOS event bus: SOS_RESOLVED for alert ${alert._id}`);
  dispatchSosResolved(alert);
});

sosAlertEvents.on('SOS_CANCELLED', ({ alert }) => {
  logger.info(`SOS event bus: SOS_CANCELLED for alert ${alert._id}`);
  dispatchSosCancelled(alert);
});

export default sosAlertEvents;
