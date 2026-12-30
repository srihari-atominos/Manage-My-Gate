import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import notificationService from '../src/features/notification/notification.service.js';
import visitorLogEvents from '../src/features/visitorLog/visitorLog.events.js';

test('every selected resident is asked, and the ID number never leaves the server whole', () => {
  const sent = [];
  mock.method(notificationService, 'createNotification', async (n) => { sent.push(n); });
  for (const [_id, residentId] of [['l1', 'r1'], ['l2', 'r2'], ['l3', 'r3']]) {
    visitorLogEvents.emit('walk_in_pending', {
      _id, residentId, orgId: 'o1', guardId: 'g1', villaLabel: 'Villa A-101',
      snapshot: { visitorName: 'Ravi', idProofType: 'PAN Card', idProofNumber: 'ABCDE1234F', vehicleType: 'By walk' },
      walkIn: { passType: 'GUEST' },
    });
  }
  assert.deepEqual(sent.map((n) => [n.recipientId, n.metadata.logId]), [['r1', 'l1'], ['r2', 'l2'], ['r3', 'l3']]);
  for (const n of sent) {
    assert.equal(n.metadata.categoryId, 'GATE_APPROVAL');
    assert.equal(n.metadata.idProofMasked, '•••• 234F');
    assert.ok(!JSON.stringify(n).includes('ABCDE1234F'));
  }
});
