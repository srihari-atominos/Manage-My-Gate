import service from './communityEvent.service.js';

const actor = (req) => ({ orgId: req.tenant.orgId, userId: req.user.id || req.user._id });

const wrap = (fn, message, status) => async (req, res, next) => {
  try {
    res.success(await fn(req), message, status);
  } catch (error) {
    next(error);
  }
};

export default {
  create: wrap((req) => service.create({ ...actor(req), data: req.body }), 'Event created', 201),
  list: wrap(
    (req) =>
      service.list({
        ...actor(req),
        includePast: req.query.includePast === 'true',
        includeCancelled: req.query.includeCancelled === 'true',
      }),
    'Events retrieved'
  ),
  getOne: wrap((req) => service.getOne({ ...actor(req), eventId: req.params.eventId, withAttendees: req.isEventManager === true }), 'Event retrieved'),
  update: wrap((req) => service.update({ orgId: req.tenant.orgId, eventId: req.params.eventId, data: req.body }), 'Event updated'),
  cancel: wrap((req) => service.cancel({ orgId: req.tenant.orgId, eventId: req.params.eventId, reason: req.body.reason }), 'Event cancelled'),
  rsvp: wrap(
    (req) => service.rsvp({ ...actor(req), eventId: req.params.eventId, response: req.body.response, guests: req.body.guests }),
    'Your answer was saved'
  ),
};
