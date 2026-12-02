import { getIO } from '../../config/socket.js';
import staffFaceProfileEvents from './staffFaceProfile.events.js';
import logger from '../../utils/logger.utils.js';

/**
 * Initializes real-time Socket.io listeners for staff face enrollment/revocation events.
 */
export const initStaffFaceProfileSocket = () => {
  try {
    staffFaceProfileEvents.on('face_enrolled', ({ orgId, technicianId, sampleCount }) => {
      const io = getIO();
      if (!io) return;

      if (orgId) {
        io.to(`org:${orgId}`).emit('staff:face_enrolled', { orgId, technicianId, sampleCount });
      }
    });

    staffFaceProfileEvents.on('face_revoked', ({ orgId, technicianId }) => {
      const io = getIO();
      if (!io) return;

      if (orgId) {
        io.to(`org:${orgId}`).emit('staff:face_revoked', { orgId, technicianId });
      }
    });
  } catch (err) {
    logger.error(`[StaffFaceProfileSocket] Failed to init socket listeners: ${err.message}`);
  }
};

export default initStaffFaceProfileSocket;
