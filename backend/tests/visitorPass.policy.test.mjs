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
