import mongoose from 'mongoose';
import { CommunityEvent, EventRsvp } from './communityEvent.model.js';
import HttpError from '../../utils/httpError.utils.js';
import logger from '../../utils/logger.utils.js';
import notificationService from '../notification/notification.service.js';

const seatsOf = (rsvp) => (rsvp.response === 'GOING' ? 1 + (rsvp.guests || 0) : 0);

const toView = (event, tally, mine) => ({
  id: String(event._id),
  title: event.title,
  description: event.description,
  location: event.location,
  startDateTime: event.startDateTime,
  endDateTime: event.endDateTime,
  capacity: event.capacity,
  maxGuestsPerRsvp: event.maxGuestsPerRsvp,
  status: event.status,
  cancelReason: event.cancelReason || '',
  going: tally.going,
  seatsTaken: tally.seats,
  maybe: tally.maybe,
  seatsLeft: event.capacity > 0 ? Math.max(0, event.capacity - tally.seats) : null,
  myResponse: mine?.response || null,
  myGuests: mine?.guests || 0,
});

const tallyFor = async (eventIds) => {
  const rows = await EventRsvp.aggregate([
    { $match: { eventId: { $in: eventIds } } },
    {
      $group: {
        _id: '$eventId',
        going: { $sum: { $cond: [{ $eq: ['$response', 'GOING'] }, 1, 0] } },
        seats: { $sum: { $cond: [{ $eq: ['$response', 'GOING'] }, { $add: [1, '$guests'] }, 0] } },
        maybe: { $sum: { $cond: [{ $eq: ['$response', 'MAYBE'] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
};
const emptyTally = { going: 0, seats: 0, maybe: 0 };

export class CommunityEventService {
  validateWindow(start, end) {
    const s = new Date(start);
    const e = new Date(end);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) throw new HttpError(400, 'Enter a valid start and end time.');
    if (s >= e) throw new HttpError(400, 'The event must end after it starts.');
    return { s, e };
  }

  async create({ orgId, userId, data }) {
    const { s, e } = this.validateWindow(data.startDateTime, data.endDateTime);
    if (e <= new Date()) throw new HttpError(400, 'The event cannot be in the past.');
    const event = await CommunityEvent.create({
      orgId,
      createdBy: userId,
      title: data.title,
      description: data.description || '',
      location: data.location || '',
      startDateTime: s,
      endDateTime: e,
      capacity: Number(data.capacity) || 0,
      maxGuestsPerRsvp: data.maxGuestsPerRsvp !== undefined ? Number(data.maxGuestsPerRsvp) : 4,
    });
    this.announce(event, userId).catch((err) => logger.warn(`[CommunityEvent] announce failed: ${err.message}`));
    return toView(event, emptyTally, null);
  }

  /** Tell the community about a new event (best effort, in small batches). */
  async announce(event, creatorId) {
    const orgMembershipService = (await import('../orgMembership/orgMembership.services.js')).default;
    const ids = (await orgMembershipService.getActiveUserIds(event.orgId)).map(String).filter((id) => id !== String(creatorId));
    const when = new Date(event.startDateTime).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
    });
    for (let i = 0; i < ids.length; i += 25) {
      await Promise.allSettled(
        ids.slice(i, i + 25).map((recipientId) =>
          notificationService.createNotification({
            recipientId,
            orgId: event.orgId,
            title: `New event: ${event.title}`,
            body: `${when}${event.location ? ` · ${event.location}` : ''}. Tap to RSVP.`,
            type: 'INFO',
            actionUrl: `/(resident)/events/${event._id}`,
            metadata: { type: 'COMMUNITY_EVENT', entityId: String(event._id), eventId: String(event._id) },
          })
        )
      );
    }
  }

  /** Upcoming (or all, for admins) events with how many are going and the caller's own answer. */
  async list({ orgId, userId, includePast = false, includeCancelled = false }) {
    const filter = { orgId };
    if (!includeCancelled) filter.status = 'PUBLISHED';
    if (!includePast) filter.endDateTime = { $gte: new Date() };
    const events = await CommunityEvent.find(filter).sort({ startDateTime: 1 }).limit(100).lean();
    const ids = events.map((e) => e._id);
    const [tallies, mine] = await Promise.all([
      tallyFor(ids),
      EventRsvp.find({ eventId: { $in: ids }, userId }).lean(),
    ]);
    const mineBy = new Map(mine.map((m) => [String(m.eventId), m]));
    return events.map((e) => toView(e, tallies.get(String(e._id)) || emptyTally, mineBy.get(String(e._id))));
  }

  async getOne({ orgId, userId, eventId, withAttendees = false }) {
    if (!mongoose.Types.ObjectId.isValid(eventId)) throw new HttpError(400, 'Invalid event.');
    const event = await CommunityEvent.findOne({ _id: eventId, orgId }).lean();
    if (!event) throw new HttpError(404, 'Event not found.');
    const [tallies, mine] = await Promise.all([
      tallyFor([event._id]),
      EventRsvp.findOne({ eventId: event._id, userId }).lean(),
    ]);
    const view = toView(event, tallies.get(String(event._id)) || emptyTally, mine);
    if (withAttendees) {
      const rsvps = await EventRsvp.find({ eventId: event._id, response: { $in: ['GOING', 'MAYBE'] } })
        .populate('userId', 'name')
        .sort({ createdAt: 1 })
        .lean();
      view.attendees = rsvps.map((r) => ({
        name: r.userId?.name || 'Resident',
        response: r.response,
        guests: r.guests || 0,
      }));
    }
    return view;
  }

  async update({ orgId, eventId, data }) {
    const event = await CommunityEvent.findOne({ _id: eventId, orgId });
    if (!event) throw new HttpError(404, 'Event not found.');
    if (event.status === 'CANCELLED') throw new HttpError(400, 'A cancelled event cannot be edited.');
    const start = data.startDateTime ?? event.startDateTime;
    const end = data.endDateTime ?? event.endDateTime;
    const { s, e } = this.validateWindow(start, end);
    for (const key of ['title', 'description', 'location']) if (data[key] !== undefined) event[key] = data[key];
    if (data.capacity !== undefined) {
      const cap = Number(data.capacity) || 0;
      if (cap > 0) {
        const seats = (await tallyFor([event._id])).get(String(event._id))?.seats || 0;
        if (cap < seats) throw new HttpError(409, `${seats} seats are already taken, so the limit cannot go below that.`);
      }
      event.capacity = cap;
    }
    if (data.maxGuestsPerRsvp !== undefined) event.maxGuestsPerRsvp = Number(data.maxGuestsPerRsvp);
    event.startDateTime = s;
    event.endDateTime = e;
    await event.save();
    return this.getOne({ orgId, userId: event.createdBy, eventId });
  }

  async cancel({ orgId, eventId, reason }) {
    const event = await CommunityEvent.findOneAndUpdate(
      { _id: eventId, orgId, status: 'PUBLISHED' },
      { $set: { status: 'CANCELLED', cancelReason: reason || '' } },
      { returnDocument: 'after' }
    );
    if (!event) throw new HttpError(404, 'Event not found or already cancelled.');
    const going = await EventRsvp.find({ eventId: event._id, response: { $in: ['GOING', 'MAYBE'] } }).select('userId').lean();
    await Promise.allSettled(
      going.map((r) =>
        notificationService.createNotification({
          recipientId: r.userId,
          orgId,
          title: `Event cancelled: ${event.title}`,
          body: reason ? `Reason: ${reason}` : 'The organisers cancelled this event.',
          type: 'WARNING',
          actionUrl: `/(resident)/events/${event._id}`,
          metadata: { type: 'COMMUNITY_EVENT', entityId: String(event._id), eventId: String(event._id) },
        })
      )
    );
    return { cancelled: true };
  }

  /** Answer going / maybe / not going. Going is limited by the seats left. */
  async rsvp({ orgId, userId, eventId, response, guests = 0 }) {
    if (!['GOING', 'MAYBE', 'NOT_GOING'].includes(response)) throw new HttpError(400, 'Choose going, maybe or not going.');
    const event = await CommunityEvent.findOne({ _id: eventId, orgId }).lean();
    if (!event) throw new HttpError(404, 'Event not found.');
    if (event.status !== 'PUBLISHED') throw new HttpError(409, 'This event was cancelled.');
    if (new Date(event.endDateTime) <= new Date()) throw new HttpError(409, 'This event has already ended.');

    const guestCount = response === 'NOT_GOING' ? 0 : Math.max(0, Math.floor(Number(guests) || 0));
    if (guestCount > event.maxGuestsPerRsvp) {
      throw new HttpError(400, `You can bring up to ${event.maxGuestsPerRsvp} guest(s).`);
    }

    if (response === 'GOING' && event.capacity > 0) {
      // Seats other people hold, so changing your own answer never counts against yourself
      const [others] = await EventRsvp.aggregate([
        { $match: { eventId: event._id, response: 'GOING', userId: { $ne: new mongoose.Types.ObjectId(String(userId)) } } },
        { $group: { _id: null, seats: { $sum: { $add: [1, '$guests'] } } } },
      ]);
      const left = event.capacity - (others?.seats || 0);
      if (1 + guestCount > left) {
        throw new HttpError(409, left <= 0 ? 'This event is full.' : `Only ${left} seat(s) left. Bring fewer guests or choose maybe.`);
      }
    }

    await EventRsvp.findOneAndUpdate(
      { eventId: event._id, userId },
      { $set: { orgId, response, guests: guestCount } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    return this.getOne({ orgId, userId, eventId });
  }
}

export const communityEventService = new CommunityEventService();
export default communityEventService;
