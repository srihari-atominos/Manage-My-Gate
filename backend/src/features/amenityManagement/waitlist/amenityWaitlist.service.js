import moment from 'moment-timezone';
import AmenityWaitlist from './amenityWaitlist.model.js';
import AmenityFacility from '../facilities/amenityFacility.model.js';
import availabilityService from '../domain/availability/availability.service.js';
import notificationService from '../../notification/notification.service.js';
import HttpError from '../../../utils/httpError.utils.js';
import logger from '../../../utils/logger.utils.js';

/** How long a freed time is kept for the resident at the head of the line. */
export const OFFER_WINDOW_MINUTES = 15;
const MAX_ACTIVE_ENTRIES_PER_RESIDENT = 5;
const DEFAULT_TZ = 'Asia/Kolkata';

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;
const sameResource = (a, b) => !a || !b || String(a) === String(b);

const describeWindow = (facility, start, end) => {
  const tz = facility?.timezone || DEFAULT_TZ;
  const s = moment(start).tz(tz);
  const e = moment(end).tz(tz);
  return `${s.format('ddd D MMM, h:mm A')} – ${e.format('h:mm A')}`;
};

export class AmenityWaitlistService {
  /** Join the queue for a time that is fully booked. */
  async join({ orgId, residentId, facilityId, resourceId = null, startDateTime, endDateTime, headcount = 1, quantity = 1 }) {
    const start = new Date(startDateTime);
    const end = new Date(endDateTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) {
      throw new HttpError(400, 'Invalid time range.');
    }
    if (start <= new Date()) throw new HttpError(400, 'That time has already started.');

    const facility = await AmenityFacility.findOne({ _id: facilityId, orgId }).lean();
    if (!facility || !facility.isActive || facility.isDraft) {
      throw new HttpError(404, 'This facility is not open for bookings.');
    }

    const existing = await AmenityWaitlist.findOne({
      orgId, facilityId, residentId,
      resourceId: resourceId || null,
      startDateTime: start, endDateTime: end,
      status: { $in: ['WAITING', 'OFFERED'] },
    });
    if (existing) return this._withPosition(existing);

    const active = await AmenityWaitlist.countDocuments({ orgId, residentId, status: { $in: ['WAITING', 'OFFERED'] } });
    if (active >= MAX_ACTIVE_ENTRIES_PER_RESIDENT) {
      throw new HttpError(400, `You can wait for up to ${MAX_ACTIVE_ENTRIES_PER_RESIDENT} times at once. Leave one to join another.`);
    }

    // Waiting only makes sense for a time that is really taken
    const avail = await availabilityService.checkAvailability({
      orgId, facilityId, resourceId, startDateTime: start, endDateTime: end,
      headcount, quantity, enforceRules: false,
    });
    if (avail.isAvailable) {
      throw new HttpError(409, 'This time is open right now. You can book it directly.');
    }

    const holdService = (await import('../holds/amenityReservationHold.service.js')).default;
    const unitId = await holdService.resolveResidentUnit(orgId, residentId).catch(() => null);

    const entry = await AmenityWaitlist.create({
      orgId, facilityId, resourceId: resourceId || null, residentId, unitId,
      startDateTime: start, endDateTime: end, headcount, quantity,
    });
    return this._withPosition(entry);
  }

  async leave({ orgId, residentId, entryId }) {
    const entry = await AmenityWaitlist.findOneAndUpdate(
      { _id: entryId, orgId, residentId, status: { $in: ['WAITING', 'OFFERED'] } },
      { $set: { status: 'CANCELLED' } },
      { returnDocument: 'after' }
    );
    if (!entry) throw new HttpError(404, 'Waiting-list entry not found.');
    // A released offer goes straight to the next person in line
    if (entry.offeredAt) await this.processFreedSlot({ orgId, facilityId: entry.facilityId });
    return entry;
  }

  /** The resident's own entries that are still alive, each with its place in line. */
  async listMine({ orgId, residentId }) {
    const entries = await AmenityWaitlist.find({
      orgId, residentId,
      status: { $in: ['WAITING', 'OFFERED'] },
      endDateTime: { $gt: new Date() },
    }).sort({ startDateTime: 1 }).lean();
    const facilities = await AmenityFacility.find({ _id: { $in: entries.map((e) => e.facilityId) } }).select('name timezone').lean();
    const byId = new Map(facilities.map((f) => [String(f._id), f]));
    const out = [];
    for (const e of entries) {
      const f = byId.get(String(e.facilityId));
      out.push({
        ...(await this._withPosition(e)),
        facilityName: f?.name || 'Amenity',
        windowLabel: describeWindow(f, e.startDateTime, e.endDateTime),
      });
    }
    return out;
  }

  async _withPosition(entry) {
    const e = typeof entry.toObject === 'function' ? entry.toObject() : entry;
    let position = null;
    if (e.status === 'WAITING') {
      const ahead = await AmenityWaitlist.find({
        orgId: e.orgId, facilityId: e.facilityId, status: { $in: ['WAITING', 'OFFERED'] },
        createdAt: { $lt: e.createdAt },
        startDateTime: { $lt: e.endDateTime }, endDateTime: { $gt: e.startDateTime },
      }).select('resourceId').lean();
      position = ahead.filter((a) => sameResource(a.resourceId, e.resourceId)).length + 1;
    }
    return { ...e, id: String(e._id), position };
  }

  /**
   * Called when capacity may have been released (cancellation, expired hold). Offers each still-free
   * waiting time to the first resident in line.
   */
  async processFreedSlot({ orgId, facilityId }) {
    const now = new Date();
    const waiting = await AmenityWaitlist.find({
      orgId, facilityId, status: 'WAITING', startDateTime: { $gt: now },
    }).sort({ createdAt: 1 }).limit(100).lean();
    if (waiting.length === 0) return 0;

    const live = await AmenityWaitlist.find({
      orgId, facilityId, status: 'OFFERED', offerExpiresAt: { $gt: now },
    }).lean();
    const offeredWindows = live.map((o) => ({ start: o.startDateTime, end: o.endDateTime, resourceId: o.resourceId }));
    const facility = await AmenityFacility.findById(facilityId).select('name timezone').lean();

    let offers = 0;
    for (const entry of waiting) {
      // A time already offered to someone ahead in line is not offered again
      const taken = offeredWindows.some(
        (w) => overlaps(entry.startDateTime, entry.endDateTime, w.start, w.end) && sameResource(w.resourceId, entry.resourceId)
      );
      if (taken) continue;

      let avail;
      try {
        avail = await availabilityService.checkAvailability({
          orgId, facilityId, resourceId: entry.resourceId, startDateTime: entry.startDateTime,
          endDateTime: entry.endDateTime, headcount: entry.headcount, quantity: entry.quantity, enforceRules: false,
        });
      } catch (err) {
        logger.warn(`[AmenityWaitlist] availability check failed for entry ${entry._id}: ${err.message}`);
        continue;
      }
      if (!avail.isAvailable) continue;

      const offerExpiresAt = new Date(Date.now() + OFFER_WINDOW_MINUTES * 60 * 1000);
      const claimed = await AmenityWaitlist.findOneAndUpdate(
        { _id: entry._id, status: 'WAITING' },
        { $set: { status: 'OFFERED', offeredAt: new Date(), offerExpiresAt } },
        { returnDocument: 'after' }
      );
      if (!claimed) continue;

      offeredWindows.push({ start: entry.startDateTime, end: entry.endDateTime, resourceId: entry.resourceId });
      offers += 1;
      await this._notifyOffer(claimed, facility);
    }
    return offers;
  }

  async _notifyOffer(entry, facility) {
    try {
      const tz = facility?.timezone || DEFAULT_TZ;
      const dateKey = moment(entry.startDateTime).tz(tz).format('YYYY-MM-DD');
      const params = new URLSearchParams({
        date: dateKey,
        slot: new Date(entry.startDateTime).toISOString(),
        payOnline: '1',
      });
      if (entry.headcount > 1) params.set('headcount', String(entry.headcount));
      await notificationService.createNotification({
        recipientId: entry.residentId,
        orgId: entry.orgId,
        title: 'Your waiting-list time is free',
        body: `${facility?.name || 'The amenity'} ${describeWindow(facility, entry.startDateTime, entry.endDateTime)} is open. It is held for you for ${OFFER_WINDOW_MINUTES} minutes.`,
        type: 'SUCCESS',
        actionUrl: `/(resident)/amenities/booking/${entry.facilityId}?${params.toString()}`,
        metadata: {
          type: 'AMENITY_WAITLIST_OFFER',
          channelId: 'messages',
          waitlistId: String(entry._id),
          facilityId: String(entry.facilityId),
          offerExpiresAt: entry.offerExpiresAt,
          priority: 'high',
        },
      });
    } catch (err) {
      logger.warn(`[AmenityWaitlist] could not notify resident ${entry.residentId}: ${err.message}`);
    }
  }

  /** Background pass: close unclaimed offers and past times, then offer freed times onward. */
  async sweep() {
    const now = new Date();
    const staleOffers = await AmenityWaitlist.find({ status: 'OFFERED', offerExpiresAt: { $lte: now } }).lean();
    const touched = new Map();
    for (const o of staleOffers) {
      const res = await AmenityWaitlist.updateOne({ _id: o._id, status: 'OFFERED' }, { $set: { status: 'EXPIRED' } });
      if (res.modifiedCount) touched.set(`${o.orgId}:${o.facilityId}`, { orgId: o.orgId, facilityId: o.facilityId });
    }
    await AmenityWaitlist.updateMany(
      { status: { $in: ['WAITING', 'OFFERED'] }, startDateTime: { $lte: now } },
      { $set: { status: 'EXPIRED' } }
    );
    let offers = 0;
    for (const t of touched.values()) offers += await this.processFreedSlot(t);
    return { expired: staleOffers.length, offers };
  }
}

export const amenityWaitlistService = new AmenityWaitlistService();
export default amenityWaitlistService;
