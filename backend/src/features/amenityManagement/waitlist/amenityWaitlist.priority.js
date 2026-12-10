import AmenityWaitlist from './amenityWaitlist.model.js';
import HttpError from '../../../utils/httpError.utils.js';

/**
 * Priority window helpers used by hold creation. Model-only on purpose (no service imports) so the hold
 * service can use them without an import cycle.
 */
const overlapQuery = (start, end) => ({ startDateTime: { $lt: end }, endDateTime: { $gt: start } });

const sameResource = (a, b) => !a || !b || String(a) === String(b);

/** Throws when this time is reserved, for a few minutes, for someone else who was waiting for it. */
export const assertNotReservedForWaitlist = async ({ orgId, facilityId, resourceId = null, residentId, start, end }, session) => {
  const offers = await AmenityWaitlist.find({
    orgId,
    facilityId,
    status: 'OFFERED',
    offerExpiresAt: { $gt: new Date() },
    ...overlapQuery(start, end),
  })
    .session(session || null)
    .lean();
  const blocking = offers.find(
    (o) => String(o.residentId) !== String(residentId) && sameResource(o.resourceId, resourceId)
  );
  if (blocking) {
    throw new HttpError(
      409,
      'This time has just opened up for a resident who was on the waiting list. Please try again in a few minutes.'
    );
  }
};

/** The resident took the offered time: close their offer so the queue does not offer it again. */
export const markWaitlistClaimed = async ({ orgId, facilityId, residentId, start, end }, session) => {
  await AmenityWaitlist.updateMany(
    { orgId, facilityId, residentId, status: 'OFFERED', ...overlapQuery(start, end) },
    { $set: { status: 'CLAIMED' } }
  ).session(session || null);
};
