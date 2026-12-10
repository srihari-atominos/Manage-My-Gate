import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { CommunityEvent, EventRsvp } from '../src/features/communityEvent/communityEvent.model.js';
import service from '../src/features/communityEvent/communityEvent.service.js';
import notificationService from '../src/features/notification/notification.service.js';

describe('Community events and RSVP', () => {
  let mongod;
  const orgId = new mongoose.Types.ObjectId();
  const admin = new mongoose.Types.ObjectId();
  const [u1, u2, u3] = [1, 2, 3].map(() => new mongoose.Types.ObjectId());
  let sent = [];
  const originalNotify = notificationService.createNotification;

  const inDays = (d, hours = 0) => new Date(Date.now() + d * 86400000 + hours * 3600000).toISOString();
  const make = (extra = {}) =>
    service.create({
      orgId,
      userId: admin,
      data: { title: 'Diwali get-together', startDateTime: inDays(3), endDateTime: inDays(3, 3), capacity: 5, maxGuestsPerRsvp: 3, ...extra },
    });

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    notificationService.createNotification = async (n) => {
      sent.push(n);
    };
  });
  after(async () => {
    notificationService.createNotification = originalNotify;
    await mongoose.disconnect();
    await mongod.stop();
  });
  beforeEach(async () => {
    sent = [];
    await CommunityEvent.deleteMany({});
    await EventRsvp.deleteMany({});
  });

  it('rejects events that end before they start or lie in the past', async () => {
    await assert.rejects(make({ startDateTime: inDays(2), endDateTime: inDays(1) }), (e) => e.statusCode === 400);
    await assert.rejects(make({ startDateTime: inDays(-3), endDateTime: inDays(-2) }), (e) => e.statusCode === 400);
  });

  it('counts the resident plus guests against the seats and shows what is left', async () => {
    const ev = await make();
    const after1 = await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 2 });
    assert.equal(after1.seatsTaken, 3);
    assert.equal(after1.seatsLeft, 2);
    assert.equal(after1.myResponse, 'GOING');
  });

  it('refuses a booking that would go over capacity but lets "maybe" through', async () => {
    const ev = await make();
    await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 2 }); // 3 of 5
    await assert.rejects(
      service.rsvp({ orgId, userId: u2, eventId: ev.id, response: 'GOING', guests: 2 }),
      (e) => e.statusCode === 409 && /2 seat/.test(e.message)
    );
    await service.rsvp({ orgId, userId: u2, eventId: ev.id, response: 'GOING', guests: 1 }); // 2 more = 5 of 5
    await assert.rejects(service.rsvp({ orgId, userId: u3, eventId: ev.id, response: 'GOING' }), (e) => /full/i.test(e.message));
    const maybe = await service.rsvp({ orgId, userId: u3, eventId: ev.id, response: 'MAYBE' });
    assert.equal(maybe.seatsLeft, 0);
    assert.equal(maybe.maybe, 1);
  });

  it('lets someone change their own answer without counting against themselves, and frees their seats', async () => {
    const ev = await make({ capacity: 3 });
    await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 2 }); // full
    const again = await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 1 });
    assert.equal(again.seatsTaken, 2);
    const out = await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'NOT_GOING' });
    assert.equal(out.seatsTaken, 0);
    assert.equal(await EventRsvp.countDocuments({ eventId: ev.id }), 1);
  });

  it('limits guests per RSVP', async () => {
    const ev = await make();
    await assert.rejects(service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 4 }), (e) => e.statusCode === 400);
  });

  it('has no seat limit when capacity is 0', async () => {
    const ev = await make({ capacity: 0 });
    for (const u of [u1, u2, u3]) await service.rsvp({ orgId, userId: u, eventId: ev.id, response: 'GOING', guests: 3 });
    const view = await service.getOne({ orgId, userId: u1, eventId: ev.id });
    assert.equal(view.seatsTaken, 12);
    assert.equal(view.seatsLeft, null);
  });

  it('will not let the limit drop below seats already taken', async () => {
    const ev = await make();
    await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING', guests: 3 }); // 4 seats
    await assert.rejects(service.update({ orgId, eventId: ev.id, data: { capacity: 3 } }), (e) => e.statusCode === 409);
  });

  it('cancelling stops RSVPs and tells everyone who said going or maybe', async () => {
    const ev = await make();
    await service.rsvp({ orgId, userId: u1, eventId: ev.id, response: 'GOING' });
    await service.rsvp({ orgId, userId: u2, eventId: ev.id, response: 'MAYBE' });
    await service.rsvp({ orgId, userId: u3, eventId: ev.id, response: 'NOT_GOING' });
    sent = [];
    await service.cancel({ orgId, eventId: ev.id, reason: 'Rain' });
    assert.equal(sent.length, 2);
    assert.ok(sent.every((n) => /cancelled/i.test(n.title)));
    await assert.rejects(service.rsvp({ orgId, userId: u3, eventId: ev.id, response: 'GOING' }), (e) => e.statusCode === 409);
  });

  it('lists only upcoming published events of the community', async () => {
    const ev = await make();
    await make({ title: 'Other', startDateTime: inDays(5), endDateTime: inDays(5, 2) });
    await service.cancel({ orgId, eventId: ev.id });
    await CommunityEvent.create({ orgId: new mongoose.Types.ObjectId(), title: 'Other community', startDateTime: new Date(Date.now() + 1e8), endDateTime: new Date(Date.now() + 2e8), createdBy: admin });
    const list = await service.list({ orgId, userId: u1 });
    assert.deepEqual(list.map((e) => e.title), ['Other']);
  });
});
