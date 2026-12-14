import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canCreateResidentPass,
  isGateOperator,
  isVisitorManager,
  hasVisitorFeature,
} from '../src/features/visitorPass/visitorPass.policy.js';
import roleService, { dropImpliedVisitorAdmin } from '../src/features/role/role.services.js';

test('a custom role is not a gate operator just because its name contains "guard" or "security"', () => {
  const auditor = { id: 'u1', role: 'Security Auditor', permissions: ['directory:read'] };
  const guardian = { id: 'u2', role: 'Guardian Angels Club', permissions: ['notices:active_board'] };
  assert.equal(isGateOperator(auditor), false);
  assert.equal(isGateOperator(guardian), false);
});

test('a role the Role Builder gave visitor:guard is a gate operator whatever its name', () => {
  assert.equal(isGateOperator({ id: 'u3', role: 'Night Watch', permissions: ['visitor:guard'] }), true);
});

test('a custom role is not a resident just because its name contains "owner" or "tenant"', () => {
  const rep = { id: 'u4', role: 'Owner Relations', permissions: ['billing:dashboard'] };
  assert.equal(canCreateResidentPass(rep), false);
});

test('clearing visitor:resident takes pass creation away from a role named Resident', () => {
  const resident = { id: 'u5', role: 'Resident Owner', permissions: ['villas:read', 'amenities:discover'] };
  assert.equal(canCreateResidentPass(resident), false);
});

test('old sessions with no permission list still fall back to the role name', () => {
  assert.equal(isGateOperator({ id: 'u6', role: 'Security Guard' }), true);
  assert.equal(canCreateResidentPass({ id: 'u7', role: 'Resident Tenant', permissions: [] }), true);
});

test('custom role names still never grant visitor management', () => {
  assert.equal(isVisitorManager({ role: 'Visitor Manager', permissions: ['directory:read'] }), false);
});

test('unit-scoped roles cannot be given the admin-only Amenity Master permission', () => {
  const amenityMaster = { _id: 'p1', name: 'amenities:amenities' };
  const delivery = { _id: 'p2', name: 'visitor:delivery' };
  assert.throws(
    () => roleService.assertTenantPermissionsAllowed(true, [delivery, amenityMaster]),
    (err) => err.statusCode === 400 && /amenities:amenities/.test(err.message)
  );
  assert.doesNotThrow(() => roleService.assertTenantPermissionsAllowed(true, [delivery]));
  assert.doesNotThrow(() => roleService.assertTenantPermissionsAllowed(false, [amenityMaster]));
});

test('new per-screen visitor permissions are seeded and granted by the default roles', async () => {
  const { default: perms } = await import('../src/config/permissions.json', { with: { type: 'json' } });
  const { DEFAULT_ROLE_PERMISSIONS: defaults } = await import('../src/features/organization/defaultRolePermissions.js');
  const actions = perms.find((p) => p.feature === 'visitor').actions;
  for (const a of ['admin_console', 'community_passes', 'blocklist', 'security_logs', 'gate_console']) {
    assert.ok(actions.includes(a), `permissions.json lists visitor:${a}`);
  }
  const text = JSON.stringify(defaults);
  assert.ok(text.includes('visitor:gate_console') && text.includes('visitor:blocklist'));
});

test('each visitor switch controls its own manager action', () => {
  const desk = { role: 'Desk', permissions: ['visitor:admin', 'visitor:admin_console'] };
  assert.equal(hasVisitorFeature(desk, 'visitor:blocklist'), false);
  assert.equal(hasVisitorFeature(desk, 'visitor:community_passes'), false);
  const blocker = { role: 'Desk', permissions: ['visitor:admin', 'visitor:blocklist'] };
  assert.equal(hasVisitorFeature(blocker, 'visitor:blocklist'), true);
  assert.equal(hasVisitorFeature(blocker, 'visitor:community_passes'), false);
});

test('roles saved before the switches keep their manager access, and guards gain none', () => {
  assert.equal(hasVisitorFeature({ role: 'Desk', permissions: ['visitor:admin'] }, 'visitor:blocklist'), true);
  assert.equal(hasVisitorFeature({ role: 'Guard', permissions: ['visitor:guard'] }, 'visitor:blocklist'), false);
});

test('gate console plus gate logs does not make a guard a visitor admin', () => {
  const named = (...names) => names.map((name) => ({ name }));
  const kept = (list) => dropImpliedVisitorAdmin(list).map((p) => p.name);
  const guard = named('visitor:guard', 'visitor:admin', 'visitor:gate_console', 'visitor:security_logs');
  assert.ok(!kept(guard).includes('visitor:admin'));
  assert.ok(kept([...guard, ...named('visitor:blocklist')]).includes('visitor:admin'));
  assert.ok(kept(named('visitor:admin')).includes('visitor:admin'));
});
