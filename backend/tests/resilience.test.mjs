import test from 'node:test';
import assert from 'node:assert/strict';
import { getMaintenanceState, maintenanceGuard } from '../src/middlewares/maintenance.middleware.js';
import complaintService from '../src/features/complaint/complaint.service.js';
import Complaint from '../src/features/complaint/complaint.model.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import VisitorPass from '../src/features/visitorPass/visitorPass.model.js';
import visitorLogRepository from '../src/features/visitorLog/visitorLog.repository.js';
import HttpError from '../src/utils/httpError.utils.js';

const stub = (obj, name, fn) => {
  const orig = obj[name];
  obj[name] = fn;
  return () => { obj[name] = orig; };
};
const fakeRes = () => {
  const res = { statusCode: 200, headers: {}, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.set = (k, v) => { res.headers[k] = v; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

test('maintenance mode answers API calls with 503 and a readable reason', () => {
  const prev = { ...process.env };
  process.env.MAINTENANCE_MODE = 'true';
  process.env.MAINTENANCE_UNTIL = new Date(Date.now() + 3600e3).toISOString();
  process.env.MAINTENANCE_MESSAGE = 'Back at 2 PM';
  const res = fakeRes();
  let nextCalled = false;
  maintenanceGuard({ originalUrl: '/api/v1/complaints' }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, 'MAINTENANCE');
  assert.equal(res.body.message, 'Back at 2 PM');
  assert.ok(Number(res.headers['Retry-After']) > 3000);
  process.env = prev;
});

test('health, public status, app updates and payment webhooks keep working in maintenance', () => {
  const prev = { ...process.env };
  process.env.MAINTENANCE_MODE = 'true';
  for (const url of ['/api/health', '/api/v1/public/status', '/api/v1/app-updates/latest', '/api/v1/payments/webhook']) {
    let passed = false;
    maintenanceGuard({ originalUrl: url }, fakeRes(), () => { passed = true; });
    assert.ok(passed, url);
  }
  process.env = prev;
});

test('maintenance is off unless switched on', () => {
  assert.equal(getMaintenanceState({}).active, false);
});

test('a resent complaint returns the one already created instead of a duplicate', async () => {
  const existing = { _id: 'c1', complaintNumber: 'TKT-1' };
  const undo = stub(Complaint, 'findOne', async (q) => (q.clientRequestId === 'req-1' ? existing : null));
  const out = await complaintService.createComplaint('o1', 'u1', 'Asha', { title: 'Leak', clientRequestId: 'req-1' });
  assert.equal(out, existing);
  undo();
});

test('a gate entry resent by the offline queue is not recorded twice', async () => {
  const existing = { _id: 'log1' };
  const undo = stub(VisitorLog, 'findOne', async (q) => (q.clientRequestId === 'g-1' ? existing : null));
  const out = await visitorLogService.logPreApprovedEntry('p1', { id: 'g', permissions: ['visitor:guard'] }, {
    orgId: 'o1', clientRequestId: 'g-1', offline: true,
  });
  assert.equal(out, existing);
  undo();
});

test('an offline entry for a pass revoked meanwhile is still recorded, flagged for admins', async () => {
  let created = null;
  const undo = [
    stub(VisitorLog, 'findOne', async () => null),
    stub(visitorLogService, '_admitPreApproved', async () => { throw new HttpError(400, 'Visitor pass status is revoked.'); }),
    stub(VisitorPass, 'findOne', async () => ({ _id: 'p1', orgId: 'o1', createdById: 'r1', visitorDetails: { name: 'Ravi' }, vehicleDetails: {} })),
    stub(visitorLogRepository, 'create', async (data) => { created = data; return { _id: 'log2', ...data }; }),
  ];
  const occurredAt = new Date(Date.now() - 30 * 60e3).toISOString();
  const out = await visitorLogService.logPreApprovedEntry('p1', { id: 'g', permissions: ['visitor:guard'] }, {
    orgId: 'o1', clientRequestId: 'g-2', offline: true, occurredAt,
  });
  assert.equal(out._id, 'log2');
  assert.equal(created.recordedOffline, true);
  assert.match(created.offlineConflict, /revoked/);
  assert.equal(created.checkInTime.toISOString(), occurredAt);
  undo.forEach((u) => u());
});

test('an offline entry time from the phone is never in the future', async () => {
  let ctx = null;
  const undo = [
    stub(VisitorLog, 'findOne', async () => null),
    stub(visitorLogService, '_admitPreApproved', async (p, g, c) => { ctx = c; return { _id: 'log3' }; }),
  ];
  await visitorLogService.logPreApprovedEntry('p1', { id: 'g', permissions: ['visitor:guard'] }, {
    orgId: 'o1', offline: true, occurredAt: new Date(Date.now() + 3600e3).toISOString(),
  });
  assert.ok(ctx.checkInTime.getTime() <= Date.now());
  assert.equal(ctx.recordedOffline, true);
  undo.forEach((u) => u());
});
