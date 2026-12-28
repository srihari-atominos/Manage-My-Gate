import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/test';
process.env.JWT_SECRET ||= 'x'.repeat(40);

const staffUnitAssociationService = (await import('../src/features/staffUnitAssociation/staffUnitAssociation.service.js')).default;
const staffUnitAssociationRepository = (await import('../src/features/staffUnitAssociation/staffUnitAssociation.repository.js')).default;
const staffUnitAssociationEvents = (await import('../src/features/staffUnitAssociation/staffUnitAssociation.events.js')).default;
const villaService = (await import('../src/features/villa/villa.services.js')).default;
const technicianService = (await import('../src/features/technician/technician.service.js')).default;

const ORG_A = '507f1f77bcf86cd799439011';
const USER_A = '507f1f77bcf86cd799439033';
const VILLA_1 = '507f1f77bcf86cd799439055';
const VILLA_2 = '507f1f77bcf86cd799439066';
const VILLA_3 = '507f1f77bcf86cd799439077';
const TECH_1 = '507f1f77bcf86cd799439088';

const fakeSession = () => ({
  _inTx: false,
  startTransaction() { this._inTx = true; },
  async commitTransaction() { this._inTx = false; },
  async abortTransaction() { this._inTx = false; },
  inTransaction() { return this._inTx; },
  async endSession() {},
});

test('createAssociation associates one staff member with multiple villas transactionally and dedupes', async () => {
  mock.restoreAll();
  mock.method(staffUnitAssociationService, 'resolveUserAuthorizedUnitIds', async () => ({
    unitIds: [VILLA_1, VILLA_2],
    units: [],
  }));
  mock.method(villaService, 'getUnitById', async (id) => ({
    _id: id,
    orgId: ORG_A,
    unitNumber: id === VILLA_1 ? '101' : '102',
    status: 'Occupied',
  }));
  mock.method(technicianService, 'getTechnicianById', async () => ({
    _id: TECH_1,
    orgId: ORG_A,
    name: 'Ravi',
    department: 'Housekeeping',
    staffCategory: 'UNIT',
    status: 'Active',
    isDeleted: false,
    userId: 'u-tech-1',
  }));
  mock.method(staffUnitAssociationRepository, 'findActive', async () => null);
  mock.method(staffUnitAssociationRepository, 'findPending', async () => null);
  // Simulate no conflict with external units (batch villas excluded)
  let checkedExclude = null;
  mock.method(staffUnitAssociationService, 'checkScheduleConflict', async (_t, _o, _s, excl) => {
    checkedExclude = excl;
    return { hasConflict: false };
  });
  mock.method(mongoose, 'startSession', async () => fakeSession());
  let seq = 0;
  mock.method(staffUnitAssociationRepository, 'create', async (doc) => ({ ...doc, _id: `assoc-${++seq}` }));
  mock.method(staffUnitAssociationRepository, 'findById', async (id) => ({ _id: id, status: 'Pending' }));
  const emitted = [];
  mock.method(staffUnitAssociationEvents, 'emit', (name, payload) => emitted.push({ name, villaId: payload.villaId }));

  const result = await staffUnitAssociationService.createAssociation(
    USER_A,
    ORG_A,
    {
      villaIds: [VILLA_1, VILLA_2, VILLA_1], // duplicate VILLA_1 must be deduped
      technicianId: TECH_1,
      roleOrTrade: 'Maid',
      accessSchedule: { days: ['Mon'], timeWindow: { start: '08:00', end: '10:00' } },
    },
    false
  );

  assert.equal(result.count, 2);
  assert.equal(result.associations.length, 2);
  assert.deepEqual(checkedExclude, [VILLA_1, VILLA_2]);
  assert.deepEqual(emitted, [
    { name: 'staff_associated_to_unit', villaId: VILLA_1 },
    { name: 'staff_associated_to_unit', villaId: VILLA_2 },
  ]);
});

test('createAssociation rejects entire batch if any selected villa is unauthorized', async () => {
  mock.restoreAll();
  mock.method(staffUnitAssociationService, 'resolveUserAuthorizedUnitIds', async () => ({
    unitIds: [VILLA_1],
    units: [],
  }));
  const createSpy = mock.method(staffUnitAssociationRepository, 'create', async () => ({}));

  await assert.rejects(
    () =>
      staffUnitAssociationService.createAssociation(
        USER_A,
        ORG_A,
        { villaIds: [VILLA_1, VILLA_3], technicianId: TECH_1 },
        false
      ),
    /Forbidden/
  );
  assert.equal(createSpy.mock.callCount(), 0);
});

test('createAssociation rejects entire batch if any selected villa already has active association', async () => {
  mock.restoreAll();
  mock.method(staffUnitAssociationService, 'resolveUserAuthorizedUnitIds', async () => ({
    unitIds: [VILLA_1, VILLA_2],
    units: [],
  }));
  mock.method(villaService, 'getUnitById', async (id) => ({
    _id: id,
    orgId: ORG_A,
    unitNumber: id === VILLA_1 ? '101' : '102',
    status: 'Occupied',
  }));
  mock.method(technicianService, 'getTechnicianById', async () => ({
    _id: TECH_1,
    orgId: ORG_A,
    staffCategory: 'UNIT',
    status: 'Active',
    isDeleted: false,
  }));
  mock.method(staffUnitAssociationRepository, 'findActive', async (_o, villaId) =>
    villaId === VILLA_2 ? { _id: 'existing' } : null
  );
  mock.method(staffUnitAssociationRepository, 'findPending', async () => null);
  const createSpy = mock.method(staffUnitAssociationRepository, 'create', async () => ({}));

  await assert.rejects(
    () =>
      staffUnitAssociationService.createAssociation(
        USER_A,
        ORG_A,
        { villaIds: [VILLA_1, VILLA_2], technicianId: TECH_1 },
        false
      ),
    /already actively associated with 102/
  );
  assert.equal(createSpy.mock.callCount(), 0);
});

test('checkScheduleConflict skips all excludeVillaIds while flagging outside conflicts', async () => {
  mock.restoreAll();
  mock.method(staffUnitAssociationRepository, 'findActiveOrPendingByTechnician', async () => [
    {
      _id: 'a1',
      villaId: { _id: VILLA_1, unitNumber: '101' },
      accessSchedule: { days: ['mon'], timeWindow: { start: '08:00', end: '10:00' } },
    },
    {
      _id: 'a2',
      villaId: { _id: VILLA_3, unitNumber: '103' },
      accessSchedule: { days: ['mon'], timeWindow: { start: '09:00', end: '11:00' } },
    },
  ]);

  const conflict = await staffUnitAssociationService.checkScheduleConflict(
    TECH_1,
    ORG_A,
    { days: ['Mon'], timeWindow: { start: '08:00', end: '10:00' } },
    [VILLA_1, VILLA_2]
  );
  assert.equal(conflict.hasConflict, true);
  assert.match(conflict.conflictMessage, /103/);

  const noConflict = await staffUnitAssociationService.checkScheduleConflict(
    TECH_1,
    ORG_A,
    { days: ['Mon'], timeWindow: { start: '08:00', end: '10:00' } },
    [VILLA_1, VILLA_3]
  );
  assert.equal(noConflict.hasConflict, false);
});
