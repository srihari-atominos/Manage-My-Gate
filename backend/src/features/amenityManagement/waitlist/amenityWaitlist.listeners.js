import amenityManagementEvents, { AMENITY_EVENTS } from '../amenityManagement.events.js';
import amenityWaitlistService from './amenityWaitlist.service.js';
import logger from '../../../utils/logger.utils.js';

/**
 * Freed capacity feeds the waiting list: a cancelled booking or an expired hold may open a time that
 * somebody is waiting for.
 */
const run = (label, fn) => async (payload) => {
  try {
    await fn(payload);
  } catch (err) {
    logger.warn(`[AmenityWaitlist] ${label} handling failed: ${err.message}`);
  }
};

const fromReservation = run('reservation release', async (reservation) => {
  const orgId = reservation?.orgId;
  const facilityId = reservation?.facilityId?._id || reservation?.facilityId;
  if (orgId && facilityId) await amenityWaitlistService.processFreedSlot({ orgId, facilityId });
});

amenityManagementEvents.on(AMENITY_EVENTS.RESERVATION_CANCELLED, fromReservation);
amenityManagementEvents.on(AMENITY_EVENTS.RESERVATION_CANCELLED_BY_ADMIN, fromReservation);

amenityManagementEvents.on(
  AMENITY_EVENTS.HOLD_EXPIRED,
  run('hold expiry', async ({ holdId }) => {
    if (!holdId) return;
    const { AmenityReservationHold } = await import('../holds/amenityReservationHold.model.js');
    const hold = await AmenityReservationHold.findById(holdId).select('orgId facilityId').lean();
    if (hold) await amenityWaitlistService.processFreedSlot({ orgId: hold.orgId, facilityId: hold.facilityId });
  })
);
