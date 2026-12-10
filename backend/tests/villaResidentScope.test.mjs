import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { getResidentScopeUserId } from '../src/features/villa/villa.controller.js';
import villaRepository from '../src/features/villa/villa.repository.js';

test('getResidentScopeUserId scopes residents with villas:read to their own user ID', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const req = {
    user: { id: userId, role: 'Resident Owner', roleScope: 'UNIT', permissions: ['villas:read'] },
    tenant: { role: 'Resident Owner', permissions: ['villas:read'], isPlatform: false },
  };
  assert.equal(getResidentScopeUserId(req), userId);
});

test('getResidentScopeUserId returns null for community admins and platform admins', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const adminReq = {
    user: { id: userId, role: 'Community Admin', roleScope: 'GLOBAL' },
    tenant: { role: 'Community Admin', permissions: ['villas:read', 'villas:create', 'villas:update'], isPlatform: false },
  };
  assert.equal(getResidentScopeUserId(adminReq), null);

  const platformReq = {
    user: { id: userId, isPlatform: true, role: 'Platform Super Admin' },
    tenant: { role: 'Platform Super Admin', permissions: ['*'], isPlatform: true },
  };
  assert.equal(getResidentScopeUserId(platformReq), null);
});

test('VillaRepository._buildResidentScopeMatch includes resident, primary, owner, and membership unit IDs', () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const unitId = new mongoose.Types.ObjectId().toString();
  const clause = villaRepository._buildResidentScopeMatch(userId, [unitId]);
  assert.ok(Array.isArray(clause.$or));
  assert.equal(clause.$or.length, 4);
  assert.equal(String(clause.$or[0]['residents.userId']), userId);
  assert.equal(String(clause.$or[1].primaryResidentId), userId);
  assert.equal(String(clause.$or[2].ownerId), userId);
  assert.equal(String(clause.$or[3]._id.$in[0]), unitId);
});
