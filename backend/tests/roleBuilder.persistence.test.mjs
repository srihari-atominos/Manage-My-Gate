import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { syncPermissions } from '../src/utils/permissionSync.util.js';
import roleService from '../src/features/role/role.services.js';
import rolePermissionService from '../src/features/rolePermission/rolePermission.services.js';
import Role from '../src/features/role/role.model.js';
import RolePermission from '../src/features/rolePermission/rolePermission.model.js';
import Permission from '../src/features/permission/permission.model.js';
import { canCreateResidentPass } from '../src/features/visitorPass/visitorPass.policy.js';

const ORG = new mongoose.Types.ObjectId();
let replSet;

const namesOf = async (role) =>
  (await rolePermissionService.getPermissionsByRoleId(role._id, ORG)).map((p) => p.name).sort();

test.before(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await syncPermissions();
});

test.after(async () => {
  await mongoose.disconnect();
  await replSet?.stop();
});

test('visitor changes made to built-in roles survive a server restart', async () => {
  const owner = await Role.create({ name: 'Resident Owner', orgId: ORG, isTenantRole: true, roleScope: 'UNIT' });
  const guard = await Role.create({ name: 'Security Guard', orgId: ORG });
  await syncPermissions(); // first start seeds roles that have no permissions yet
  assert.ok((await namesOf(owner)).includes('visitor:cab_auto'));

  const ownerEdit = (await namesOf(owner)).filter((n) => !['visitor:cab_auto', 'visitor:delivery'].includes(n));
  ownerEdit.push('notices:polls');
  await roleService.updateRole(String(owner._id), { permissions: ownerEdit });
  const guardEdit = (await namesOf(guard)).filter((n) => n !== 'visitor:security_logs');
  await roleService.updateRole(String(guard._id), { permissions: guardEdit });

  await syncPermissions(); // restart / deploy

  assert.deepEqual(await namesOf(owner), [...ownerEdit].sort());
  assert.deepEqual(await namesOf(guard), [...guardEdit].sort());
});

test('a permission introduced by a new release still reaches existing default roles', async () => {
  const owner = await Role.findOne({ name: 'Resident Owner', orgId: ORG });
  // Simulate the database of an older release, which did not have this permission at all.
  const perm = await Permission.findOne({ name: 'visitor:group_visit' });
  await RolePermission.deleteMany({ permissionId: perm._id });
  await Permission.deleteOne({ _id: perm._id });
  await rolePermissionService.clearCache(String(owner._id), ORG);

  await syncPermissions();
  await rolePermissionService.clearCache(String(owner._id), ORG);

  const names = await namesOf(owner);
  assert.ok(names.includes('visitor:group_visit'));
  assert.ok(!names.includes('visitor:cab_auto'), 'earlier edit must stay');
});

test('turning Resident Pass off really removes the ability to create resident passes', async () => {
  const owner = await Role.findOne({ name: 'Resident Owner', orgId: ORG });
  // The mobile Role Builder clears visitor:resident but leaves the pass-type ticks in the request.
  const edit = (await namesOf(owner)).filter((n) => n !== 'visitor:resident');
  assert.ok(edit.includes('visitor:guest_pass'));
  const saved = await roleService.updateRole(String(owner._id), { permissions: edit });

  assert.equal(canCreateResidentPass({ role: owner.name, permissions: saved.permissions }), false);
  await syncPermissions();
  assert.equal(canCreateResidentPass({ role: owner.name, permissions: await namesOf(owner) }), false);
});
