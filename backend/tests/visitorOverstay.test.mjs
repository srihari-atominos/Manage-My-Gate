import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import { Organization } from '../src/features/organization/organization.model.js';
import notificationService from '../src/features/notification/notification.service.js';
import { resolveOverstayLimits, runOverstayCheck } from '../src/features/visitorLog/visitorLog.overstay.js';

const NOW = new Date('2026-06-01T12:00:00Z');
const entry = (id, minutesAgo, passType) => ({
  _id: id, orgId: 'org1', guardId: 'guard1', residentId: 'res1',
  passId: passType ? { passType } : undefined,
  snapshot: { visitorName: id },
  checkInTime: new Date(NOW.getTime() - minutesAgo * 60000),
});

const stub = (logs, { stored, modifiedCount = 1 } = {}) => {
  mock.restoreAll();
  mock.method(VisitorLog, 'find', () => ({ select: () => ({ populate: () => ({ lean: async () => logs }) }) }));
  mock.method(VisitorLog, 'updateOne', async () => ({ modifiedCount }));
  mock.method(Organization, 'findById', () => ({ select: () => ({ lean: async () => ({ visitorSettings: { overstayMinutes: stored } }) }) }));
  return mock.method(notificationService, 'createNotification', async () => ({}));
};

test('stored limits override defaults and invalid values are ignored', () => {
  const limits = resolveOverstayLimits({ CAB: 10, DELIVERY: 0, GUEST: 'x' });
  assert.equal(limits.CAB, 10);
  assert.equal(limits.DELIVERY, 45);
  assert.equal(limits.GUEST, 720);
});

test('only visitors past their limit are alerted, guard and resident each once', async () => {
  const send = stub([entry('late', 46, 'DELIVERY'), entry('ok', 44, 'DELIVERY'), entry('walkin', 241)]);
  assert.equal(await runOverstayCheck(NOW), 2);
  assert.deepEqual(send.mock.calls.map((c) => c.arguments[0].recipientId), ['guard1', 'res1', 'guard1', 'res1']);
});

test('a community limit is applied', async () => {
  stub([entry('cab', 20, 'CAB')], { stored: { CAB: 15 } });
  assert.equal(await runOverstayCheck(NOW), 1);
});

test('nothing is sent when the entry was already claimed or checked out', async () => {
  const send = stub([entry('late', 100, 'CAB')], { modifiedCount: 0 });
  assert.equal(await runOverstayCheck(NOW), 0);
  assert.equal(send.mock.callCount(), 0);
});
