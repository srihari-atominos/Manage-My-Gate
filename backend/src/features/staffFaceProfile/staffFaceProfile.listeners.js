import technicianEvents from '../technician/technician.events.js';
import staffFaceProfileService from './staffFaceProfile.service.js';
import logger from '../../utils/logger.utils.js';

/**
 * Automatically deletes biometric face profiles and invalidates Redis cache
 * when a staff member is deleted or deactivated.
 */
technicianEvents.on('technician_deleted', async ({ orgId, technicianId }) => {
  if (!orgId || !technicianId) return;
  try {
    await staffFaceProfileService.deleteFaceProfile(orgId, technicianId, technicianId);
  } catch (err) {
    logger.error(`[StaffFaceProfileListener] Failed cleanup on technician_deleted ${technicianId}: ${err.message}`);
  }
});

technicianEvents.on('technician_updated', async ({ orgId, technician }) => {
  if (!orgId || !technician?._id) return;
  if (technician.status === 'Inactive' || technician.isDeleted) {
    try {
      await staffFaceProfileService.deleteFaceProfile(orgId, technician._id, technician._id);
    } catch (err) {
      logger.error(`[StaffFaceProfileListener] Failed cleanup on technician_updated ${technician._id}: ${err.message}`);
    }
  }
});
