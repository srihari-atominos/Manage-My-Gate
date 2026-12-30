import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import controller from '../src/features/visitorPass/visitorPass.controller.js';
import repository from '../src/features/visitorPass/visitorPass.repository.js';
import service from '../src/features/visitorPass/visitorPass.service.js';
import VisitorPass from '../src/features/visitorPass/visitorPass.model.js';

const orgId = String(new mongoose.Types.ObjectId());

test('the pass list can be narrowed to each kind of pass', async (t) => {
  let match;
  t.mock.method(VisitorPass, 'aggregate', (pipeline) => {
    match = JSON.stringify(pipeline[0].$match);
    return { session: async () => [] };
  });
  await repository.findActivePassesByOrg(orgId, { purpose: 'OUTSIDE' });
  assert.match(match, /"passType":\{"\$in":\["CAB","DELIVERY","SERVICE"\]\}/);
  await repository.findActivePassesByOrg(orgId, { purpose: 'RESIDENT', search: 'karan' });
  assert.match(match, /"passType":"GUEST","villaId":\{"\$ne":null\}/);
  await repository.findActivePassesByOrg(orgId, { purpose: 'COMMUNITY' });
  assert.match(match, /"\$in":\["GUEST","ADMIN_GUEST"\]/);
  assert.match(match, /"villaId":null/);
  await repository.findActivePassesByOrg(orgId, {});
  assert.doesNotMatch(match, /passType/);
});

const create = async (t, permissions, body) => {
  t.mock.method(service, 'createPass', async (data) => data);
  let error = null;
  await controller.create(
    {
      user: { id: String(new mongoose.Types.ObjectId()), role: 'Desk', permissions },
      tenant: { orgId },
      body,
    },
    { success() {}, status() { return this; } },
    (err) => { error = err; }
  );
  return error?.statusCode ?? error?.status ?? (error ? String(error) : null);
};
const DESK = ['visitor:admin', 'visitor:community_passes'];

test('a group pass follows the Group tick, a community guest the Guest tick', async (t) => {
  const group = { passType: 'GUEST', isGroupPass: true };
  assert.equal(await create(t, [...DESK, 'visitor:group_visit'], group), null);
  assert.equal(await create(t, [...DESK, 'visitor:guest_pass'], group), 403);
  assert.equal(await create(t, [...DESK, 'visitor:guest_pass'], { passType: 'ADMIN_GUEST' }), null);
  assert.equal(await create(t, [...DESK, 'visitor:cab_auto'], { passType: 'ADMIN_GUEST' }), 403);
  assert.equal(await create(t, DESK, group), null);
});
