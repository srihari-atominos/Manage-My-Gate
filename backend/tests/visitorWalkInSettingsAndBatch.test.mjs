import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validationResult } from 'express-validator';
import organizationService from '../src/features/organization/organization.services.js';
import villaService from '../src/features/villa/villa.services.js';
import orgMembershipService from '../src/features/orgMembership/orgMembership.services.js';
import blacklistService from '../src/features/blacklist/blacklist.service.js';
import visitorLogRepository from '../src/features/visitorLog/visitorLog.repository.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import { walkInRequestRules } from '../src/features/visitorLog/visitorLog.validator.js';
import visitorLogEvents from '../src/features/visitorLog/visitorLog.events.js';
import {
  DEFAULT_WALK_IN_SETTINGS,
  resolveWalkInSettings,
  getWalkInSettings,
} from '../src/features/visitorLog/visitorLog.walkInSettings.js';
import { assertWalkInResolutionAccess } from '../src/features/visitorPass/visitorPass.policy.js';

const guardActor = { id: 'guard1', orgId: 'org1', role: 'Guard', permissions: ['visitor:gate_console'] };
const managerActor = { id: 'mgr1', orgId: 'org1', role: 'Community Admin', permissions: ['visitor:admin_console'] };

const fakeSession = () => ({
  _inTx: false,
  startTransaction() { this._inTx = true; },
  async commitTransaction() { this._inTx = false; },
  async abortTransaction() { this._inTx = false; },
  inTransaction() { return this._inTx; },
  async endSession() {},
});

test('resolveWalkInSettings applies defaults and ignores invalid values', () => {
  assert.deepEqual(resolveWalkInSettings(null), DEFAULT_WALK_IN_SETTINGS);
  assert.deepEqual(
    resolveWalkInSettings({ maxDestinations: 0, multiVillaApprovalMode: 'BAD' }),
    DEFAULT_WALK_IN_SETTINGS
  );
  assert.deepEqual(
    resolveWalkInSettings({
      maxDestinations: 5,
      multiVillaApprovalMode: 'ALL_VILLAS',
    }),
    {
      maxDestinations: 5,
      multiVillaApprovalMode: 'ALL_VILLAS',
    }
  );
});

test('assertWalkInResolutionAccess allows only invited resident and managers', () => {
  const log = { residentId: 'res1' };
  assert.doesNotThrow(() => assertWalkInResolutionAccess(log, { id: 'res1', permissions: ['visitor:resident'] }));
  assert.doesNotThrow(() => assertWalkInResolutionAccess(log, managerActor));
  assert.throws(
    () => assertWalkInResolutionAccess(log, { id: 'res2', permissions: ['visitor:resident'] }),
    /403|Forbidden/
  );
  assert.throws(
    () => assertWalkInResolutionAccess(log, guardActor),
    /403|Forbidden/
  );
});

test('multi-villa walk-in enforces org maxDestinations limit before creating any logs', async () => {
  mock.restoreAll();
  mock.method(organizationService, 'getWalkInSettings', async () => ({ maxDestinations: 2 }));
  const createSpy = mock.method(visitorLogRepository, 'create', async () => ({ _id: 'log1' }));

  await assert.rejects(
    () =>
      visitorLogService.initiateWalkInRequest(
        {
          orgId: 'org1',
          destinations: [{ villaId: 'v1' }, { villaId: 'v2' }, { villaId: 'v3' }],
          snapshot: { visitorName: 'Delivery', phone: '+919876543210' },
        },
        guardActor
      ),
    /Maximum 2 villa destinations allowed/
  );
  assert.equal(createSpy.mock.callCount(), 0);
});

test('multi-villa walk-in notifies primary resident per villa and dedupes repeated villas', async () => {
  mock.restoreAll();
  mock.method(organizationService, 'getWalkInSettings', async () => ({
    maxDestinations: 5,
    multiVillaApprovalMode: 'ANY_ONE_VILLA',
  }));
  mock.method(blacklistService, 'assertPhoneProvidedIfNameListed', async () => {});
  mock.method(blacklistService, 'checkMatch', async () => null);
  mock.method(villaService, 'getVillaDetailsWithResidents', async (id) => ({
    villa: { _id: id, unitNumber: id === 'v1' ? '101' : '102', blockOrBuilding: 'A', primaryResidentId: `${id}-p` },
    residents: [
      { id: `${id}-p`, name: 'Primary' },
      { id: `${id}-s`, name: 'Spouse' },
    ],
  }));
  mock.method(orgMembershipService, 'getMembership', async () => ({ status: 'Active' }));
  mock.method(mongoose, 'startSession', async () => fakeSession());
  const emitted = [];
  mock.method(visitorLogEvents, 'emit', (name, payload) => {
    emitted.push({ name, payload });
  });
  let seq = 0;
  mock.method(visitorLogRepository, 'create', async (doc) => ({
    ...doc,
    _id: `log-${++seq}`,
    toObject() { return { ...this }; },
  }));

  const result = await visitorLogService.initiateWalkInRequest(
    {
      orgId: 'org1',
      destinations: [{ villaId: 'v1' }, { villaId: 'v2' }, { villaId: 'v1' }],
      snapshot: { visitorName: 'Rider', phone: '+919876543210' },
    },
    guardActor
  );

  assert.equal(result.count, 2);
  assert.ok(result.batchId);
  assert.equal(result.logs[0].residentId, 'v1-p');
  assert.equal(result.logs[1].residentId, 'v2-p');
  assert.equal(result.logs[0].recipientIds, undefined);
  assert.equal(result.logs[0].batchId, result.logs[1].batchId);
  assert.equal(emitted.length, 2);
  assert.equal(emitted[0].name, 'walk_in_pending');
  assert.equal(emitted[0].payload.villaLabel, 'Villa 101 (A)');
});

test('blacklisted visitor blocks entire multi-villa batch before writing logs', async () => {
  mock.restoreAll();
  mock.method(organizationService, 'getWalkInSettings', async () => DEFAULT_WALK_IN_SETTINGS);
  mock.method(villaService, 'getVillaDetailsWithResidents', async (id) => ({
    villa: { _id: id, unitNumber: '101', primaryResidentId: 'r1' },
    residents: [{ id: 'r1' }],
  }));
  mock.method(orgMembershipService, 'getMembership', async () => ({ status: 'Active' }));
  mock.method(blacklistService, 'assertPhoneProvidedIfNameListed', async () => {});
  mock.method(blacklistService, 'checkMatch', async () => ({ reason: 'Banned' }));
  mock.method(blacklistService, 'notifyBlockedAttempt', () => {});
  const createSpy = mock.method(visitorLogRepository, 'create', async () => ({}));

  await assert.rejects(
    () =>
      visitorLogService.initiateWalkInRequest(
        {
          orgId: 'org1',
          destinations: [{ villaId: 'v1' }, { villaId: 'v2' }],
          snapshot: { visitorName: 'Bad Actor', phone: '+919876543210' },
        },
        guardActor
      ),
    /Visitor is blacklisted/
  );
  assert.equal(createSpy.mock.callCount(), 0);
});

test('resolveWalkInRequest fails cleanly when already resolved atomically', async () => {
  mock.restoreAll();
  mock.method(visitorLogRepository, 'findById', async () => ({
    _id: 'log1',
    orgId: 'org1',
    residentId: 'res1',
    logStatus: 'PENDING',
  }));
  mock.method(visitorLogRepository, 'resolvePendingAtomic', async () => null);

  await assert.rejects(
    () =>
      visitorLogService.resolveWalkInRequest('log1', 'APPROVE', {
        id: 'res1',
        orgId: 'org1',
        permissions: ['visitor:resident'],
      }),
    /already resolved/
  );
});

test('checkoutBatch checks out all INSIDE logs in batch inside a transaction', async () => {
  mock.restoreAll();
  mock.method(mongoose, 'startSession', async () => fakeSession());
  mock.method(visitorLogRepository, 'findActiveLogsByBatchId', async () => [
    { _id: 'l1', orgId: 'org1', batchId: 'b1', logStatus: 'INSIDE' },
    { _id: 'l2', orgId: 'org1', batchId: 'b1', logStatus: 'INSIDE' },
  ]);
  mock.method(visitorLogRepository, 'updateLogForCheckout', async (id) => ({
    _id: id,
    orgId: 'org1',
    batchId: 'b1',
    logStatus: 'COMPLETED',
  }));
  const emitted = [];
  mock.method(visitorLogEvents, 'emit', (name, payload) => emitted.push({ name, id: payload._id }));

  const res = await visitorLogService.checkoutBatch('b1', guardActor, { orgId: 'org1', gateName: 'Main gate' });
  assert.equal(res.checkedOutCount, 2);
  assert.deepEqual(emitted, [
    { name: 'log_checked_out', id: 'l1' },
    { name: 'log_checked_out', id: 'l2' },
  ]);
});

test('getWalkInSettings falls back cleanly via organizationService', async () => {
  mock.restoreAll();
  mock.method(organizationService, 'getWalkInSettings', async () => ({ maxDestinations: 7 }));
  const settings = await getWalkInSettings('org1');
  assert.deepEqual(settings, {
    maxDestinations: 7,
    multiVillaApprovalMode: 'ANY_ONE_VILLA',
  });
});

test('walk-in keeps the vehicle type and purpose on the record and in the resident event', async () => {
  mock.restoreAll();
  mock.method(organizationService, 'getWalkInSettings', async () => ({ maxDestinations: 5 }));
  mock.method(blacklistService, 'assertPhoneProvidedIfNameListed', async () => {});
  mock.method(blacklistService, 'checkMatch', async () => null);
  mock.method(villaService, 'getVillaDetailsWithResidents', async (id) => ({
    villa: { _id: id, unitNumber: '101', primaryResidentId: 'p1' },
    residents: [{ id: 'p1', name: 'Primary' }],
  }));
  mock.method(orgMembershipService, 'getMembership', async () => ({ status: 'Active' }));
  mock.method(mongoose, 'startSession', async () => fakeSession());
  const emitted = [];
  mock.method(visitorLogEvents, 'emit', (name, payload) => emitted.push(payload));
  // Through the real schema: a field it does not know would be dropped here, as it is when saving.
  mock.method(visitorLogRepository, 'create', async ({ snapshot }) => new VisitorLog({ snapshot }));

  const log = await visitorLogService.initiateWalkInRequest(
    {
      orgId: 'org1',
      destinations: [{ villaId: 'v1' }],
      snapshot: { visitorName: 'Rider', phone: '+919876543210', vehicleType: 'Bike', purpose: 'Delivery' },
    },
    guardActor
  );

  assert.equal(log.snapshot.vehicleType, 'Bike');
  assert.equal(log.snapshot.purpose, 'Delivery');
  assert.equal(emitted[0].snapshot.purpose, 'Delivery');
});

test('walk-in rules accept requests without the new fields and refuse over-long ones', async () => {
  const errorsFor = async (extra) => {
    const req = { body: { villaId: '64b000000000000000000001', snapshot: { phone: '+919876543210', ...extra } } };
    for (const rule of walkInRequestRules) await rule.run(req);
    return validationResult(req).array().map((e) => e.path);
  };
  assert.deepEqual(await errorsFor({}), []);
  assert.deepEqual(await errorsFor({ vehicleType: 'By walk', purpose: 'Guest visit' }), []);
  assert.deepEqual(await errorsFor({ vehicleType: 'x'.repeat(41), purpose: 'x'.repeat(101) }), ['snapshot.vehicleType', 'snapshot.purpose']);
});
