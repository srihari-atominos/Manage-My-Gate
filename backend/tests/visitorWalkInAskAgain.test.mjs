import { beforeEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import blacklistService from '../src/features/blacklist/blacklist.service.js';
import notificationService from '../src/features/notification/notification.service.js';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import visitorLogEvents from '../src/features/visitorLog/visitorLog.events.js';
import visitorLogRepository from '../src/features/visitorLog/visitorLog.repository.js';
import visitorLogService from '../src/features/visitorLog/visitorLog.service.js';

const orgId = '64b0000000000000000000a1';
const guard = { id: '64b0000000000000000000b1', orgId, role: 'Security', permissions: ['visitor:gate_console'] };
const ago = (seconds) => new Date(Date.now() - seconds * 1000);

const setUp = (over = {}) => {
  const log = {
    _id: '64b0000000000000000000e1', orgId, residentId: '64b0000000000000000000c1', guardId: guard.id,
    entryType: 'WALK_IN', logStatus: 'PENDING', createdAt: ago(31),
    snapshot: { visitorName: 'Lakshmi', phone: '+919876543210' }, ...over,
  };
  const seen = { asked: [], emitted: [] };
  mock.method(visitorLogRepository, 'findById', async () => log);
  mock.method(visitorLogRepository, 'askAgainAtomic', async (id, org, change) => {
    seen.asked.push(change);
    return { ...log, logStatus: 'PENDING', lastAskedAt: change.actionEntry.occurredAt };
  });
  mock.method(blacklistService, 'assertPhoneProvidedIfNameListed', async () => {});
  mock.method(blacklistService, 'checkMatch', async () => null);
  mock.method(blacklistService, 'notifyBlockedAttempt', () => {});
  mock.method(visitorLogEvents, 'emit', (name, payload) => { seen.emitted.push([name, payload]); return true; });
  return { log, seen };
};
const refused = (log, status, actor = guard) =>
  assert.rejects(visitorLogService.askAgain(log._id, actor), (error) => (error.statusCode ?? error.status) === status);

beforeEach(() => mock.restoreAll());

test('asks again after 30 seconds, whether the host was silent or said no', async () => {
  for (const over of [{}, { logStatus: 'REJECTED' }, { createdAt: ago(600), lastAskedAt: ago(31) }]) {
    mock.restoreAll();
    const { log, seen } = setUp(over);
    const result = await visitorLogService.askAgain(log._id, guard);
    assert.equal(result.logStatus, 'PENDING');
    assert.equal(seen.asked[0].actionEntry.action, 'ASKED_AGAIN');
    assert.equal(seen.emitted[0][0], 'walk_in_pending');
  }
});

test('refuses when it is too soon, already approved, too old, or in another community', async () => {
  for (const [over, status, actor] of [
    [{ createdAt: ago(10) }, 429],
    [{ createdAt: ago(600), lastAskedAt: ago(10) }, 429],
    [{ logStatus: 'INSIDE' }, 409],
    [{ createdAt: ago(25 * 3600) }, 400],
    [{ entryType: 'PRE_APPROVED' }, 404],
    [{}, 404, { ...guard, orgId: '64b0000000000000000000a2' }],
    [{}, 403, { ...guard, role: 'Resident', permissions: ['visitor:resident'] }],
  ]) {
    mock.restoreAll();
    const { log, seen } = setUp(over);
    await refused(log, status, actor);
    assert.equal(seen.asked.length + seen.emitted.length, 0);
  }
});

test('does not ask about somebody blacklisted since the first request', async () => {
  const { log, seen } = setUp();
  mock.method(blacklistService, 'checkMatch', async () => ({ reason: 'Theft' }));
  await refused(log, 403);
  assert.equal(seen.asked.length, 0);
});

test('each time counts as a new alert, and the history entry can be stored', async () => {
  const keys = [];
  mock.method(notificationService, 'createNotification', async (n) => { keys.push(n.dedupKey); return n; });
  const base = { _id: 'log1', residentId: 'host1', snapshot: { visitorName: 'Lakshmi' } };
  visitorLogEvents.emit('walk_in_pending', base);
  visitorLogEvents.emit('walk_in_pending', { ...base, lastAskedAt: ago(5) });
  assert.equal(new Set(keys).size, 2);
  const stored = new VisitorLog({
    orgId, guardId: guard.id, entryType: 'WALK_IN', logStatus: 'PENDING', lastAskedAt: new Date(),
    actionHistory: [{ action: 'ASKED_AGAIN', actorId: guard.id }],
  });
  assert.equal(stored.validateSync(), undefined);
});
