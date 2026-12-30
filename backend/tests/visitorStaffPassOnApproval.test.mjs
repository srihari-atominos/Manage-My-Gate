import { beforeEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validationResult } from 'express-validator';
import { walkInRequestRules } from '../src/features/visitorLog/visitorLog.validator.js';
import VisitorPass from '../src/features/visitorPass/visitorPass.model.js';
import visitorPassService from '../src/features/visitorPass/visitorPass.service.js';
import { getPassEntryFailure } from '../src/features/visitorPass/visitorPass.time.js';
import visitorLogController from '../src/features/visitorLog/visitorLog.controller.js';
import visitorLogEvents from '../src/features/visitorLog/visitorLog.events.js';
import visitorLogRepository from '../src/features/visitorLog/visitorLog.repository.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';

const DAY = 24 * 60 * 60 * 1000;
const orgId = '64b0000000000000000000a1';
const residentId = '64b0000000000000000000c1';
const villaId = '64b0000000000000000000d1';
const resident = { id: residentId, orgId, role: 'Resident', permissions: ['visitor:resident'] };
const inDays = (days) => new Date(Date.now() + days * DAY);

const pendingLog = (walkIn) => ({
  _id: '64b0000000000000000000e1', orgId, residentId, villaId, logStatus: 'PENDING',
  snapshot: { visitorName: 'Lakshmi', phone: '+919876543210' }, walkIn,
});
const staff = { passType: 'SERVICE', serviceCategory: 'Maid', validUntil: inDays(30) };

/** Everything the approval touches, kept in memory. */
const setUp = (walkIn, passFailure) => {
  const log = pendingLog(walkIn);
  const seen = { passes: [], used: [], rolledBack: false, resolved: [] };
  const session = {
    withTransaction: async (work) => { try { await work(); } catch (error) { seen.rolledBack = true; throw error; } },
    endSession: async () => { seen.ended = true; },
  };
  mock.method(mongoose, 'startSession', async () => session);
  mock.method(visitorLogEvents, 'emit', (name) => { seen.resolved.push(name); return true; });
  mock.method(visitorLogRepository, 'findById', async () => log);
  mock.method(visitorLogRepository, 'resolvePendingAtomic', async (_id, _org, update, _entry, used) => {
    seen.session = used;
    return { ...log, ...update, villaId: { _id: villaId, unitNumber: '101', blockOrBuilding: 'A' }, residentId: { _id: residentId } };
  });
  mock.method(visitorPassService, 'createPass', async (pass, used) => {
    if (passFailure) throw passFailure;
    seen.passes.push({ pass, used });
    return pass;
  });
  mock.method(visitorPassService, 'usePass', async (pass) => { seen.used.push(String(pass._id)); return pass; });
  return { log, seen, session };
};

beforeEach(() => mock.restoreAll());

test('approving service staff makes a pass for the whole duration, owned by the host', async () => {
  const { log, seen, session } = setUp(staff);
  const result = await visitorLogService.resolveWalkInRequest(log._id, 'APPROVE', resident);

  assert.equal(seen.passes.length, 1);
  const { pass, used } = seen.passes[0];
  assert.equal(used, session);
  assert.equal(seen.session, session);
  assert.equal(String(result.passId), String(pass._id));
  assert.deepEqual(seen.used, [String(pass._id)]);
  assert.ok(seen.ended);

  const stored = new VisitorPass(pass);
  assert.equal(stored.validateSync(), undefined);
  assert.equal(String(stored.createdById), residentId);
  assert.equal(stored.targetDestinations[0].villaLabel, 'Villa 101 (A)');
  assert.equal(stored.serviceDetails.category, 'Maid');
  assert.equal(getPassEntryFailure(stored, inDays(29)), null);
  assert.match(getPassEntryFailure(stored, inDays(31)), /date range/);
});

test('approving a guest makes a pass for the days and entries the guard chose', async () => {
  const { log, seen } = setUp({ passType: 'GUEST', entryMode: 'MULTIPLE', validUntil: inDays(3) });
  Object.assign(log.snapshot, { purpose: 'Guest visit', vehicleNumber: 'KA01AB1234' });
  await visitorLogService.resolveWalkInRequest(log._id, 'APPROVE', resident);
  const stored = new VisitorPass(seen.passes[0].pass);
  assert.equal(stored.validateSync(), undefined);
  assert.equal(stored.passType, 'GUEST');
  assert.equal(stored.vehicleDetails.number, 'KA01AB1234');
  assert.equal(getPassEntryFailure(stored, inDays(2)), null);
  assert.match(getPassEntryFailure(stored, inDays(4)), /date range/);

  mock.restoreAll();
  const once = setUp({ passType: 'GUEST', entryMode: 'SINGLE', validUntil: inDays(3) });
  await visitorLogService.resolveWalkInRequest(once.log._id, 'APPROVE', resident);
  const used = new VisitorPass(once.seen.passes[0].pass);
  used.usageLimit.currentUses = 1;
  assert.ok(getPassEntryFailure(used, inDays(1)), 'a single entry cannot come back in');
});

test('a group gets one pass that brings all of them back until the last day', async () => {
  const { log, seen } = setUp({ passType: 'GROUP', peopleCount: 5, entryMode: 'MULTIPLE', validUntil: inDays(90) });
  await visitorLogService.resolveWalkInRequest(log._id, 'APPROVE', resident);
  assert.equal(seen.passes.length, 1);
  const stored = new VisitorPass(seen.passes[0].pass);
  assert.equal(stored.validateSync(), undefined);
  assert.equal(stored.isGroupPass, true);
  assert.equal(stored.purpose, 'Group of 5');
  assert.equal(getPassEntryFailure(stored, inDays(89)), null);
  assert.match(getPassEntryFailure(stored, inDays(91)), /date range/);
});

test('no pass for a denial, another pass type, or a request without a duration', async () => {
  for (const [walkIn, action] of [
    [staff, 'REJECT'],
    [{ passType: 'GUEST', validUntil: inDays(30) }, 'APPROVE'],
    [{ passType: 'GROUP', peopleCount: 5 }, 'APPROVE'],
    [{ passType: 'SERVICE', serviceCategory: 'Maid' }, 'APPROVE'],
    [undefined, 'APPROVE'],
  ]) {
    mock.restoreAll();
    const { log, seen } = setUp(walkIn);
    const result = await visitorLogService.resolveWalkInRequest(log._id, action, resident);
    assert.equal(seen.passes.length, 0);
    assert.equal(result.passId, undefined);
  }
});

test('when the pass cannot be made, the approval is undone and nobody is told it went through', async () => {
  const { log, seen } = setUp(staff, new Error('blacklisted'));
  await assert.rejects(visitorLogService.resolveWalkInRequest(log._id, 'APPROVE', resident), /blacklisted/);
  assert.ok(seen.rolledBack);
  assert.deepEqual(seen.resolved, []);
});

test('the end date must be ahead, within a year, and may be missing', async () => {
  const errors = async (validUntil, passType = 'SERVICE', entryMode) => {
    const today = new Date().toISOString().slice(0, 10);
    const req = { body: { villaId, snapshot: { phone: '+919876543210' }, walkIn: { passType, visitDate: today, serviceCategory: 'Maid', validUntil, entryMode } } };
    for (const rule of walkInRequestRules) await rule.run(req);
    return validationResult(req).array().map((e) => e.path);
  };
  assert.deepEqual(await errors(undefined), []);
  assert.deepEqual(await errors(inDays(365).toISOString()), []);
  assert.deepEqual(await errors(inDays(400).toISOString()), ['walkIn.validUntil']);
  assert.deepEqual(await errors(inDays(-1).toISOString()), ['walkIn.validUntil']);
  assert.deepEqual(await errors('soon'), ['walkIn.validUntil']);
  assert.deepEqual(await errors(undefined, 'GUEST'), []);
  assert.deepEqual(await errors(inDays(29).toISOString(), 'GUEST', 'MULTIPLE'), []);
  assert.deepEqual(await errors(inDays(180).toISOString(), 'GUEST', 'MULTIPLE'), []);
  assert.deepEqual(await errors(inDays(400).toISOString(), 'GUEST', 'MULTIPLE'), ['walkIn.validUntil']);
  assert.deepEqual(await errors(undefined, 'GUEST', 'SINGLE'), ['walkIn.entryMode']);
  assert.deepEqual(await errors(inDays(2).toISOString(), 'GUEST', 'OFTEN'), ['walkIn.entryMode']);
});

test('history can be limited to a period, and a bad date is refused', async () => {
  let asked;
  mock.method(visitorLogService, 'getHistoryLogs', async (_org, _skip, _limit, filter) => { asked = filter; return { data: [], totalRecords: 0 }; });
  const call = async (query) => {
    let failure;
    await visitorLogController.getHistory({ params: { orgId }, tenant: { orgId }, user: resident, query }, { success() {} }, (e) => { failure = e; });
    return failure;
  };
  assert.equal(await call({ from: '2026-12-01T00:00:00.000Z', to: '2027-01-01T00:00:00.000Z' }), undefined);
  assert.deepEqual(asked.createdAt, { $gte: new Date('2026-12-01T00:00:00.000Z'), $lt: new Date('2027-01-01T00:00:00.000Z') });
  await call({});
  assert.equal(asked.createdAt, undefined);
  assert.equal((await call({ from: 'yesterday' })).statusCode, 400);
});

test('with a real database: approve, leave, scan the card back in; a second approval is refused', async (t) => {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const { default: VisitorLog } = await import('../src/features/visitorLog/visitorLog.model.js');
  const { default: VisitorPassToken } = await import('../src/features/visitorPassToken/visitorPassToken.model.js');
  await import('../src/features/user/user.model.js');
  await import('../src/features/villa/villa.model.js');
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  t.after(async () => { await mongoose.disconnect(); await server.stop(); });
  await mongoose.connect(server.getUri());
  await Promise.all([VisitorLog.init(), VisitorPass.init(), VisitorPassToken.init()]);
  mock.method(visitorLogEvents, 'emit', () => true);
  const { default: visitorPassEvents } = await import('../src/features/visitorPass/visitorPass.events.js');
  mock.method(visitorPassEvents, 'emit', () => true);

  const guard = { id: '64b0000000000000000000f1', orgId, role: 'Security Guard', permissions: ['visitor:guard'] };
  const { _id, ...request } = pendingLog(staff);
  const log = await VisitorLog.create({ ...request, guardId: guard.id, entryType: 'WALK_IN' });

  const answers = await Promise.allSettled([1, 2].map(() => visitorLogService.resolveWalkInRequest(log._id, 'APPROVE', resident)));
  assert.deepEqual(answers.map((a) => a.status).sort(), ['fulfilled', 'rejected'], answers.map((a) => a.reason?.stack).join('\n'));
  assert.equal(await VisitorPass.countDocuments(), 1);

  const pass = await VisitorPass.findOne();
  const saved = await VisitorLog.findById(log._id);
  assert.equal(String(saved.passId), String(pass._id));
  assert.equal(pass.status, 'ACTIVE');
  assert.equal(pass.usageLimit.currentUses, 1);
  assert.match((await visitorPassService.getPassById(pass._id, orgId)).shortKey, /^\d{6}$/);

  await visitorLogService.checkout(String(log._id), guard, { orgId });
  assert.equal((await VisitorPass.findOne()).status, 'ACTIVE');
  const again = await visitorLogService.logPreApprovedEntry(String(pass._id), guard, { orgId });
  assert.equal(again.logStatus, 'INSIDE');

  const history = await visitorLogRepository.findHistoryLogsByOrg(orgId, 0, 10, { createdAt: { $gte: inDays(-1), $lt: inDays(1) } });
  assert.equal(history.totalRecords, 2);
  const none = await visitorLogRepository.findHistoryLogsByOrg(orgId, 0, 10, { createdAt: { $lt: inDays(-1) } });
  assert.equal(none.totalRecords, 0);
});
