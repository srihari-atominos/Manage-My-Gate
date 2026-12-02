import { getIO } from '../../config/socket.js';
import logger from '../../utils/logger.utils.js';

const emitToTargets = (eventName, alert) => {
  try {
    const io = getIO();
    const orgId = alert?.orgId ? String(alert.orgId) : '';
    if (!orgId) return;

    const guardRoom = `org:${orgId}:guards`;
    const adminRoom = `org:${orgId}:role:admin`;

    logger.info(`Dispatching ${eventName} to ${guardRoom} and ${adminRoom} for alert ${alert._id}`);
    io.to(guardRoom).to(adminRoom).emit(eventName, alert);

    const userRooms = new Set();
    if (alert.triggeredBy) userRooms.add(`user:${String(alert.triggeredBy)}`);
    for (const neighborId of alert.notifiedNeighborIds || []) {
      if (neighborId) userRooms.add(`user:${String(neighborId)}`);
    }

    if (userRooms.size > 0) {
      let target = io;
      for (const room of userRooms) {
        target = target.to(room);
      }
      target.emit(eventName, alert);
    }
  } catch (error) {
    logger.error(`Failed to emit ${eventName} via Socket.io:`, error);
  }
};

export const dispatchSosTriggered = (alert) => emitToTargets('SOS_TRIGGERED', alert);
export const dispatchSosAcknowledged = (alert) => emitToTargets('SOS_ACKNOWLEDGED', alert);
export const dispatchSosResolved = (alert) => emitToTargets('SOS_RESOLVED', alert);
export const dispatchSosCancelled = (alert) => emitToTargets('SOS_CANCELLED', alert);
