import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import visitorPassService from '../src/features/visitorPass/visitorPass.service.js';
import visitorPassRepository from '../src/features/visitorPass/visitorPass.repository.js';
import visitorPassTokenService from '../src/features/visitorPassToken/visitorPassToken.service.js';
import visitorPassEvents from '../src/features/visitorPass/visitorPass.events.js';
import blacklistService from '../src/features/blacklist/blacklist.service.js';
import notificationService from '../src/features/notification/notification.service.js';
import { assertPassAccess, canCreateServicePass } from '../src/features/visitorPass/visitorPass.policy.js';
import { authorizeUploadAccess } from '../src/middlewares/uploadAccess.middleware.js';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import Blacklist from '../src/features/blacklist/blacklist.model.js';
import VisitorPass from '../src/features/visitorPass/visitorPass.model.js';

test('createPass deduplicates multi-resident targetDestinations, sets primary villaId, clears plate for BY_WALK, and notifies every unique resident', async () => {
  const orgId = new mongoose.Types.ObjectId();
  const creatorId = new mongoose.Types.ObjectId();
  const villaA = new mongoose.Types.ObjectId();
  const villaB = new mongoose.Types.ObjectId();
  const res1 = new mongoose.Types.ObjectId();
  const res2 = new mongoose.Types.ObjectId();
  const res3 = new mongoose.Types.ObjectId();
  const createdId = new mongoose.Types.ObjectId();

  const origAssertPhone = blacklistService.assertPhoneProvidedIfNameListed;
  const origCheckMatch = blacklistService.checkMatch;
  const origRepoCreate = visitorPassRepository.create;
  const origGenToken = visitorPassTokenService.generateToken;
  const origCreateNotif = notificationService.createNotification;

  const sentNotifications = [];
  let savedPayload = null;

  blacklistService.assertPhoneProvidedIfNameListed = async () => {};
  blacklistService.checkMatch = async () => null;
  visitorPassRepository.create = async (data) => {
    savedPayload = data;
    return { _id: createdId, ...data, toObject() { return { _id: createdId, ...data }; } };
  };
  visitorPassTokenService.generateToken = async () => '849201';
  notificationService.createNotification = async (payload) => {
    sentNotifications.push(payload);
    return payload;
  };

  try {
    const start = new Date();
    const end = new Date(Date.now() + 30 * 86400000);
    const created = await visitorPassService.createPass({
      orgId,
      createdById: creatorId,
      passType: 'SERVICE',
      visitorDetails: {
        name: 'Ramesh Electrician',
        photoUrl: '/uploads/visitors/vis-abc123.jpg',
      },
      vehicleDetails: {
        arrivalMode: 'BY_WALK',
        number: 'KA01AB1234', // must be cleared for BY_WALK
      },
      serviceDetails: { category: 'ELECTRICIAN' },
      targetDestinations: [
        { villaId: String(villaA), villaLabel: 'Villa 101', residentId: String(res1), residentName: 'Alice' },
        { villaId: String(villaA), villaLabel: 'Villa 101', residentId: String(res2), residentName: 'Bob' },
        // duplicate of Alice in Villa 101
        { villaId: String(villaA), villaLabel: 'Villa 101', residentId: String(res1), residentName: 'Alice' },
        { villaId: String(villaB), villaLabel: 'Villa 202', residentId: String(res3), residentName: 'Carol' },
      ],
      validity: { startDate: start, endDate: end, allowedDays: [1, 2, 3, 4, 5] },
    });

    // Wait one tick for async event listener notifications to settle
    await new Promise((resolve) => setTimeout(resolve, 20));

    assert.equal(savedPayload.targetDestinations.length, 3);
    assert.equal(String(savedPayload.villaId), String(villaA));
    assert.equal(savedPayload.vehicleDetails.arrivalMode, 'BY_WALK');
    assert.equal(savedPayload.vehicleDetails.vehicleType, 'BY_WALK');
    assert.equal(savedPayload.vehicleDetails.number, undefined);
    assert.equal(created.shortKey, '849201');

    const recipientIds = sentNotifications.map((n) => String(n.recipientId)).sort();
    const expectedIds = [String(res1), String(res2), String(res3), String(creatorId)].sort();
    assert.deepEqual(recipientIds, expectedIds);

    for (const notif of sentNotifications) {
      assert.equal(notif.metadata.photoUrl, '/uploads/visitors/vis-abc123.jpg');
      assert.equal(notif.metadata.arrivalMode, 'BY_WALK');
      assert.ok(notif.body.includes('By Walk'));
      assert.ok(notif.dedupKey.includes(String(notif.recipientId)));
    }
  } finally {
    blacklistService.assertPhoneProvidedIfNameListed = origAssertPhone;
    blacklistService.checkMatch = origCheckMatch;
    visitorPassRepository.create = origRepoCreate;
    visitorPassTokenService.generateToken = origGenToken;
    notificationService.createNotification = origCreateNotif;
  }
});

test('assertPassAccess allows targeted residents to read pass and denies unrelated residents', () => {
  const creatorId = new mongoose.Types.ObjectId();
  const targetResidentId = new mongoose.Types.ObjectId();
  const otherResidentId = new mongoose.Types.ObjectId();

  const pass = {
    createdById: creatorId,
    targetDestinations: [{ residentId: targetResidentId, villaLabel: 'Villa 101' }],
  };

  assert.doesNotThrow(() =>
    assertPassAccess(pass, { id: String(targetResidentId), role: 'Resident', permissions: ['visitor:resident'] })
  );

  assert.throws(
    () => assertPassAccess(pass, { id: String(otherResidentId), role: 'Resident', permissions: ['visitor:resident'] }),
    /belongs to another resident/i
  );
});

test('canCreateServicePass allows gate operators when service_staff is enabled or role has no granular switches', () => {
  assert.equal(canCreateServicePass({ role: 'Security Guard', permissions: ['visitor:guard'] }), true);
  assert.equal(
    canCreateServicePass({ role: 'Security Guard', permissions: ['visitor:guard', 'visitor:guest_pass'] }),
    false
  );
  assert.equal(
    canCreateServicePass({ role: 'Security Guard', permissions: ['visitor:guard', 'visitor:service_staff'] }),
    true
  );
});

test('authorizeUploadAccess authorizes /uploads/visitors files referenced on VisitorPass in caller tenant', async () => {
  const orgId = new mongoose.Types.ObjectId();
  const origLogExists = VisitorLog.exists;
  const origBlExists = Blacklist.exists;
  const origPassExists = VisitorPass.exists;

  let queriedFilter = null;
  VisitorLog.exists = async () => null;
  Blacklist.exists = async () => null;
  VisitorPass.exists = async (filter) => {
    queriedFilter = filter;
    return { _id: new mongoose.Types.ObjectId() };
  };

  try {
    let nextErr = 'NOT_CALLED';
    await authorizeUploadAccess(
      { path: '/visitors/vis-staffpass1.jpg', tenant: { orgId }, user: { role: 'Resident' } },
      {},
      (err) => {
        nextErr = err;
      }
    );

    assert.equal(nextErr, undefined);
    assert.equal(String(queriedFilter.orgId), String(orgId));
    assert.ok(queriedFilter['visitorDetails.photoUrl'].$in.includes('/uploads/visitors/vis-staffpass1.jpg'));
  } finally {
    VisitorLog.exists = origLogExists;
    Blacklist.exists = origBlExists;
    VisitorPass.exists = origPassExists;
  }
});

// Keep visitorPassEvents referenced so ESM loader wires listeners cleanly
test('visitorPassEvents is initialized', () => {
  assert.ok(visitorPassEvents.listenerCount('pass_created') >= 1);
});
