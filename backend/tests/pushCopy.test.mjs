import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPushCopy } from '../src/features/notification/notification.pushCopy.js';

test('gate request gets a friendly title, category line, call to action and a 10 minute expiry', () => {
  const out = buildPushCopy({ title: 'Gate Approval Required', body: 'Ravi from Swiggy is at the gate for Villa 12', seed: 'n1' }, 'VISITOR_REQUEST');
  assert.ok(out.title.length <= 44);
  assert.equal(out.subtitle, 'Gate Security');
  assert.match(out.body, /Tap to approve or deny\.$/);
  assert.ok(out.body.length <= 110);
  assert.equal(out.ttl, 600);
});

test('call to action is not duplicated when the body already says approve or deny', () => {
  const out = buildPushCopy({ title: 'Gate Approval Required', body: 'Approve or deny Ravi at the gate', seed: 'n2' }, 'VISITOR_REQUEST');
  assert.equal(out.body, 'Approve or deny Ravi at the gate');
});

test('a very long gate request body is shortened to leave room for the call to action', () => {
  const out = buildPushCopy({ title: 'Gate Approval Required', body: 'x'.repeat(300), seed: 'n3' }, 'VISITOR_REQUEST');
  assert.ok(out.body.length <= 110);
  assert.match(out.body, /Tap to approve or deny\.$/);
});

test('the same seed always picks the same wording variant', () => {
  const a = buildPushCopy({ title: 'Technician Assigned', body: 'b', seed: 'abc' }, 'COMPLAINT');
  const b = buildPushCopy({ title: 'Technician Assigned', body: 'b', seed: 'abc' }, 'COMPLAINT');
  assert.equal(a.title, b.title);
});

test('variants stay within the title limit and only come from the known options', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const out = buildPushCopy({ title: 'Technician Assigned', body: 'b', seed: `id-${i}` }, 'COMPLAINT');
    assert.ok(out.title.length <= 44);
    seen.add(out.title);
  }
  assert.ok(seen.size >= 2);
  assert.ok([...seen].every((t) => ['Help is on the way!', 'Your technician is assigned', 'Fix-it help is on the way!'].includes(t)));
});

test('unknown titles pass through, empty ones fall back to the type, and no ttl is set for ordinary alerts', () => {
  assert.equal(buildPushCopy({ title: 'Society AGM on Sunday', body: 'b' }, 'NOTICE').title, 'Society AGM on Sunday');
  assert.equal(buildPushCopy({ title: '', body: '' }, 'POLL').title, 'Community poll');
  assert.equal('ttl' in buildPushCopy({ title: 'x', body: 'y' }, 'NOTICE'), false);
});

const gate = (data, seed = 'n1') =>
  buildPushCopy({ title: 'Gate Approval Required', body: 'Visitor', seed, data: { logId: 'l1', villaLabel: 'Villa A-101', ...data } }, 'VISITOR_REQUEST');

test('a gate request says who came, how, and to which home', () => {
  const guest = gate({ visitorName: 'Ravi', vehicleType: 'By walk', walkIn: { passType: 'GUEST' } });
  assert.match(guest.title, /Ravi/);
  assert.equal(guest.body, 'Villa A-101 · Came walking. Let them in? Approve or deny here.');
  assert.match(gate({ visitorName: 'Ravi', walkIn: { validUntil: '2099-06-28T18:29:59.999Z' } }).body, /Pass until 28 Jun 2099/);
  assert.doesNotMatch(gate({ visitorName: 'Ravi', walkIn: { validUntil: new Date(Date.now() + 36e5) } }).body, /Pass until/);
  assert.match(gate({ visitorName: 'Ravi', vehicleNumber: 'KA01AB1234' }).body, /Vehicle KA01AB1234/);
  assert.match(gate({ visitorName: 'Zepto delivery', walkIn: { passType: 'DELIVERY', provider: 'Zepto' } }).title, /^Zepto is at the gate/);
  assert.match(gate({ visitorName: 'Ravi', walkIn: { passType: 'GROUP', peopleCount: 5 } }).title, /group of 5/);
  assert.match(gate({ visitorName: 'Ravi', askedAgain: true, walkIn: { passType: 'CAB' } }).title, /still waiting/);
});

test('long names still fit, with the question at the end', () => {
  const long = 'x'.repeat(80);
  for (const passType of ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE']) {
    for (const seed of ['a', 'b', 'c']) {
      const out = gate({ visitorName: long, villaLabel: long, vehicleNumber: long, walkIn: { validUntil: new Date(Date.now() + 200 * 864e5).toISOString(), passType, provider: long, serviceCategory: long, peopleCount: 500 } }, seed);
      assert.ok(out.title.length <= 44 && !out.title.endsWith('…'), out.title);
      assert.ok(out.body.length <= 110 && out.body.endsWith('Approve or deny here.'), out.body);
    }
  }
});
