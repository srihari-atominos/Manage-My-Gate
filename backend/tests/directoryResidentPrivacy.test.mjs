import { after, before, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../src/features/user/user.model.js';
import Role from '../src/features/role/role.model.js';
import Villa from '../src/features/villa/villa.model.js';
import OrgMembership from '../src/features/orgMembership/orgMembership.model.js';
import directoryController from '../src/features/directory/directory.controller.js';
import directoryRepository from '../src/features/directory/directory.repository.js';
import directoryService from '../src/features/directory/directory.services.js';

const orgId = new mongoose.Types.ObjectId();
const people = {};
const roles = {};
let server;

const add = async (name, roleName, { home, ...fields } = {}) => {
  const _id = new mongoose.Types.ObjectId();
  const newRole = !roles[roleName];
  const roleId = (roles[roleName] ??= new mongoose.Types.ObjectId());
  const villaId = home ? new mongoose.Types.ObjectId() : null;
  // Straight into the collections: this is about what the directory reads, not about how accounts are made.
  if (newRole) await Role.collection.insertOne({ _id: roleId, name: roleName, orgId });
  if (villaId) await Villa.collection.insertOne({ _id: villaId, unitNumber: home, orgId });
  await User.collection.insertOne({ _id, username: name, name, email: `${name}@test.local`, phone: `+91${name}`, status: 'Active', villaId, ...fields });
  await OrgMembership.collection.insertOne({ userId: _id, orgId, roleId, villaId, status: 'Active' });
  people[name] = _id;
};

before(async () => {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  await add('asha', 'Resident Owner', { home: 'A-1' });
  await add('bala', 'Resident Owner', { home: 'A-2', shareProfileInDirectory: true });
  await add('chitra', 'Household Staff', { home: 'A-3' });
  await add('devi', 'Maintenance Staff');
  await add('esh', 'Security Guard');
  await add('farah', 'Community Admin', { showPhoneInDirectory: false });
});
after(async () => {
  await mongoose.disconnect();
  await server.stop();
});
beforeEach(() => mock.restoreAll());

const names = async (options) => {
  const { items, totalRecords } = await directoryRepository.getPaginatedDirectory({ orgId, ...options });
  assert.equal(totalRecords, items.length);
  return items.map((m) => m.name).sort();
};

test('a resident sees neighbours who agreed, themselves, and the people who serve the community', async () => {
  assert.deepEqual(await names({ viewerId: people.asha }), ['asha', 'bala', 'devi', 'esh', 'farah']);
  assert.deepEqual(await names({ viewerId: people.bala }), ['bala', 'devi', 'esh', 'farah']);
});

test('searching by name, number, email or home does not give a hidden resident away', async () => {
  for (const search of ['asha', '+91asha', 'asha@test.local', 'A-1', 'chitra']) {
    assert.deepEqual(await names({ viewerId: people.bala, search }), [], search);
  }
});

test('security and admins see everybody with their number and email', async () => {
  const { items } = await directoryRepository.getPaginatedDirectory({ orgId, viewerId: people.esh, seesEveryone: true });
  assert.equal(items.length, 6);
  for (const member of items) {
    assert.ok(member.phone && member.email, member.name);
    assert.equal(member.showPhoneInDirectory, true);
  }
});

test('who sees everybody comes from the verified role, and nobody does by default', async () => {
  const asked = [];
  mock.method(directoryService, 'getDirectory', async (options) => { asked.push(options); return { items: [] }; });
  const res = { status: () => ({ json() {} }) };
  const call = (role, permissions) =>
    directoryController.getDirectory(
      // The token's own claims and the query are the caller's word, and must not count.
      { user: { id: 'u1', role: 'Community Admin', permissions: ['*'] }, tenantRole: role, tenant: { orgId: 'org1', role, permissions }, query: { seesEveryone: 'true' } },
      res,
      assert.fail
    );
  await call('Resident Owner', ['directory:read', 'visitor:resident']);
  await call('Security Guard', ['directory:read', 'visitor:guard']);
  await call('Community Admin', ['directory:read']);
  assert.deepEqual(asked.map((o) => o.seesEveryone), [false, true, true]);
  assert.equal(asked[0].viewerId, 'u1');
});
