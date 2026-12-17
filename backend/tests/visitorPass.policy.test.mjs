import test from 'node:test';
import assert from 'node:assert/strict';
import { assertPassTypePermission, canCreateResidentPass } from '../src/features/visitorPass/visitorPass.policy.js';

test('legacy role with visitor:resident and no granular permissions can create all pass types', () => {
  const actor = { id: 'u1', role: 'Resident Owner', permissions: ['visitor:resident'] };
  assert.equal(canCreateResidentPass(actor), true);
  for (const type of ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE']) {
    assert.doesNotThrow(() => assertPassTypePermission(actor, type));
  }
});

test('role with granular pass-type permissions can only create selected pass types', () => {
  const actor = {
    id: 'u2',
    role: 'Custom Resident',
    permissions: ['visitor:guest_pass', 'visitor:delivery'],
  };
  assert.equal(canCreateResidentPass(actor), true);
  assert.doesNotThrow(() => assertPassTypePermission(actor, 'GUEST'));
  assert.doesNotThrow(() => assertPassTypePermission(actor, 'DELIVERY'));

  assert.throws(() => assertPassTypePermission(actor, 'CAB'), /403|does not have permission/i);
  assert.throws(() => assertPassTypePermission(actor, 'GROUP'), /403|does not have permission/i);
  assert.throws(() => assertPassTypePermission(actor, 'SERVICE'), /403|does not have permission/i);
});

test('platform admin or wildcard permission bypasses granular pass-type restriction', () => {
  const wildcardActor = { id: 'u3', role: 'Community Admin', permissions: ['*'] };
  const platformActor = { id: 'u4', isPlatform: true, permissions: ['visitor:guest_pass'] };

  assert.doesNotThrow(() => assertPassTypePermission(wildcardActor, 'CAB'));
  assert.doesNotThrow(() => assertPassTypePermission(platformActor, 'SERVICE'));
});

import { canManageBlacklist as _blk, canViewSecurityLogs as _logs } from '../src/features/visitorPass/visitorPass.policy.js';
import test2 from 'node:test';
import assert2 from 'node:assert/strict';

test2('a role with only Community Pass cannot use the blocklist or gate logs', () => {
  const actor = { role: 'Custom', permissions: ['visitor:admin', 'visitor:community_passes'] };
  assert2.equal(_blk(actor), false);
  assert2.equal(_logs(actor), false);
});

test2('each ticked screen opens only itself', () => {
  assert2.equal(_blk({ permissions: ['visitor:admin', 'visitor:blocklist'] }), true);
  assert2.equal(_logs({ permissions: ['visitor:admin', 'visitor:blocklist'] }), false);
  assert2.equal(_logs({ permissions: ['visitor:admin', 'visitor:security_logs'] }), true);
});

test2('roles saved before the switches keep the access the parent grant gave', () => {
  assert2.equal(_blk({ permissions: ['visitor:admin'] }), true);
  assert2.equal(_logs({ permissions: ['visitor:guard'] }), true);
});

import { isVisitorManager as _mgr } from '../src/features/visitorPass/visitorPass.policy.js';

test2('Admin Console and Community Pass make a manager; blocklist or logs alone do not', () => {
  assert2.equal(_mgr({ permissions: ['visitor:admin', 'visitor:community_passes'] }), true);
  assert2.equal(_mgr({ permissions: ['visitor:admin', 'visitor:admin_console'] }), true);
  assert2.equal(_mgr({ permissions: ['visitor:admin', 'visitor:blocklist'] }), false);
  assert2.equal(_mgr({ permissions: ['visitor:admin', 'visitor:security_logs'] }), false);
  assert2.equal(_mgr({ role: 'Community Admin', permissions: ['visitor:guard', 'visitor:gate_console'] }), false);
});

test2('old roles and platform users stay managers', () => {
  assert2.equal(_mgr({ permissions: ['visitor:admin'] }), true);
  assert2.equal(_mgr({ isPlatform: true }), true);
});
