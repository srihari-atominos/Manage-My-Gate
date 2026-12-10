import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import AmenityWaitlist from '../src/features/amenityManagement/waitlist/amenityWaitlist.model.js';
import AmenityFacility from '../src/features/amenityManagement/facilities/amenityFacility.model.js';
import availabilityService from '../src/features/amenityManagement/domain/availability/availability.service.js';
import notificationService from '../src/features/notification/notification.service.js';
import holdService from '../src/features/amenityManagement/holds/amenityReservationHold.service.js';
import waitlist from '../src/features/amenityManagement/waitlist/amenityWaitlist.service.js';
import {
  assertNotReservedForWaitlist,
  markWaitlistClaimed,
} from '../src/features/amenityManagement/waitlist/amenityWaitlist.priority.js';

describe('Amenity waiting list', () => {
  let mongod;
  const orgId = new mongoose.Types.ObjectId();
  const alice = new mongoose.Types.ObjectId();
  const bob = new mongoose.Types.ObjectId();
  const carol = new mongoose.Types.ObjectId();
  let facility;
  let slotAvailable = false;
  let notifications = [];

  const start = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 3600 * 1000);

  const originals = {};
  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    facility = await AmenityFacility.create({
      orgId,
      name: 'Tennis Court',
      code: `TC_${Date.now()}`,
      archetype: 'EXCLUSIVE_HOURLY',
      type: 'EXCLUSIVE_HOURLY',
      category: 'SPORTS',
      isActive: true,
      isDraft: false,
      status: 'ACTIVE',
      operatingHours: [{ dayOfWeek: 1, openTime: '06:00', closeTime: '22:00' }],
    });
    originals.check = availabilityService.checkAvailability;
    originals.notify = notificationService.createNotification;
    originals.unit = holdService.resolveResidentUnit;
    availabilityService.checkAvailability = async () => ({ isAvailable: slotAvailable, reason: 'Fully booked' });
    notificationService.createNotification = async (n) => {
      notifications.push(n);
    };
    holdService.resolveResidentUnit = async () => new mongoose.Types.ObjectId();
  });

  after(async () => {
    availabilityService.checkAvailability = originals.check;
    notificationService.createNotification = originals.notify;
    holdService.resolveResidentUnit = originals.unit;
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    slotAvailable = false;
    notifications = [];
    await AmenityWaitlist.deleteMany({});
  });

  const join = (residentId) =>
    waitlist.join({ orgId, residentId, facilityId: facility._id, startDateTime: start, endDateTime: end });

  it('refuses to queue for a time that is open right now', async () => {
    slotAvailable = true;
    await assert.rejects(join(alice), (e) => e.statusCode === 409);
  });

  it('queues residents in order and reports their place; joining twice changes nothing', async () => {
    const a = await join(alice);
    const b = await join(bob);
    const aAgain = await join(alice);
    assert.equal(a.position, 1);
    assert.equal(b.position, 2);
    assert.equal(String(aAgain._id), String(a._id));
    assert.equal(await AmenityWaitlist.countDocuments({ residentId: alice }), 1);
  });

  it('offers a freed time to the first in line only, and tells them how to book it', async () => {
    await join(alice);
    await join(bob);
    slotAvailable = true; // a booking was cancelled
    const offers = await waitlist.processFreedSlot({ orgId, facilityId: facility._id });
    assert.equal(offers, 1);
    const a = await AmenityWaitlist.findOne({ residentId: alice });
    const b = await AmenityWaitlist.findOne({ residentId: bob });
    assert.equal(a.status, 'OFFERED');
    assert.equal(b.status, 'WAITING');
    assert.equal(notifications.length, 1);
    assert.equal(String(notifications[0].recipientId), String(alice));
    assert.match(notifications[0].actionUrl, new RegExp(`/amenities/booking/${facility._id}\\?`));
    assert.match(notifications[0].actionUrl, /payOnline=1/);
  });

  it('keeps an offered time for its owner and blocks everyone else until it lapses', async () => {
    await join(alice);
    slotAvailable = true;
    await waitlist.processFreedSlot({ orgId, facilityId: facility._id });
    const common = { orgId, facilityId: facility._id, start, end };
    await assert.rejects(assertNotReservedForWaitlist({ ...common, residentId: bob }), (e) => e.statusCode === 409);
    await assertNotReservedForWaitlist({ ...common, residentId: alice }); // the owner may hold it

    await markWaitlistClaimed({ ...common, residentId: alice });
    assert.equal((await AmenityWaitlist.findOne({ residentId: alice })).status, 'CLAIMED');
    await assertNotReservedForWaitlist({ ...common, residentId: bob }); // offer closed, no longer reserved
  });

  it('passes an unclaimed offer on to the next resident after the window', async () => {
    await join(alice);
    await join(bob);
    slotAvailable = true;
    await waitlist.processFreedSlot({ orgId, facilityId: facility._id });
    await AmenityWaitlist.updateOne({ residentId: alice }, { $set: { offerExpiresAt: new Date(Date.now() - 1000) } });
    notifications = [];

    const result = await waitlist.sweep();
    assert.equal(result.expired, 1);
    assert.equal((await AmenityWaitlist.findOne({ residentId: alice })).status, 'EXPIRED');
    assert.equal((await AmenityWaitlist.findOne({ residentId: bob })).status, 'OFFERED');
    assert.equal(String(notifications[0].recipientId), String(bob));
  });

  it('hands the time to the next resident when the one offered it steps out', async () => {
    const a = await join(alice);
    await join(bob);
    slotAvailable = true;
    await waitlist.processFreedSlot({ orgId, facilityId: facility._id });
    await waitlist.leave({ orgId, residentId: alice, entryId: a.id });
    assert.equal((await AmenityWaitlist.findOne({ residentId: bob })).status, 'OFFERED');
  });

  it('only lets a resident leave their own entry, and caps how many they can hold', async () => {
    const a = await join(alice);
    await assert.rejects(waitlist.leave({ orgId, residentId: carol, entryId: a.id }), (e) => e.statusCode === 404);
    for (let i = 1; i < 5; i += 1) {
      await waitlist.join({
        orgId, residentId: carol, facilityId: facility._id,
        startDateTime: new Date(start.getTime() + i * 3600 * 1000),
        endDateTime: new Date(end.getTime() + i * 3600 * 1000),
      });
    }
    await waitlist.join({ orgId, residentId: carol, facilityId: facility._id, startDateTime: new Date(start.getTime() + 10 * 3600 * 1000), endDateTime: new Date(end.getTime() + 10 * 3600 * 1000) }).catch(() => {});
    await assert.rejects(
      waitlist.join({ orgId, residentId: carol, facilityId: facility._id, startDateTime: new Date(start.getTime() + 20 * 3600 * 1000), endDateTime: new Date(end.getTime() + 20 * 3600 * 1000) }),
      (e) => e.statusCode === 400
    );
  });
});
