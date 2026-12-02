import userEvents from '../user/user.events.js';
import technicianEvents from './technician.events.js';
import Technician from './technician.model.js';
import logger from '../../utils/logger.utils.js';

// When a user accepts their invitation or logs in for the first time and is activated,
// update their linked Pending Technician record(s) to 'Active' and notify connected clients.
userEvents.on('USER_ACTIVATED', async ({ userId, orgId, session } = {}) => {
  if (!userId) return;
  try {
    const activeSession = session?.inTransaction?.() ? session : null;
    const query = { userId, status: 'Pending', isDeleted: false };
    if (orgId) query.orgId = orgId;

    const technicians = await Technician.find(query).session(activeSession);
    for (const technician of technicians) {
      technician.status = 'Active';
      await technician.save({ session: activeSession });
      technicianEvents.emit('technician_updated', {
        orgId: String(technician.orgId),
        technician,
      });
      logger.info(`[Technician Listener] Activated technician ${technician._id} for user ${userId}`);
    }
  } catch (error) {
    logger.error(`[Technician Listener] Error handling USER_ACTIVATED: ${error.message}`);
  }
});
