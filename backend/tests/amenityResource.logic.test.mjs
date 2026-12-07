import test from 'node:test';
import assert from 'node:assert/strict';
import amenityResourceService from '../src/features/amenityManagement/resources/amenityResource.service.js';
import amenityResourceRepository from '../src/features/amenityManagement/resources/amenityResource.repository.js';
import amenityReservationRepository from '../src/features/amenityManagement/reservations/amenityReservation.repository.js';
import amenityFacilityRepository from '../src/features/amenityManagement/facilities/amenityFacility.repository.js';
import availabilityService from '../src/features/amenityManagement/domain/availability/availability.service.js';

const stub = (obj, name, fn) => {
  const orig = obj[name];
  obj[name] = fn;
  return () => { obj[name] = orig; };
};
const res = { _id: 'r1', orgId: 'o1', facilityId: 'f1', name: 'Drill', isActive: true, totalBulkStock: 5, isSerializedAsset: false };
const booking = (q, s, e) => ({ quantity: q, effectiveStartDateTime: new Date(s), effectiveEndDateTime: new Date(e) });

test('a resource with upcoming bookings cannot be deleted', async () => {
  const undo = [
    stub(amenityResourceRepository, 'findById', async () => res),
    stub(amenityReservationRepository, 'findFutureActiveReservations', async () => [booking(1, 1e12, 1e12 + 1)]),
  ];
  await assert.rejects(() => amenityResourceService.softDeleteResource('r1', 'o1'), (e) => e.statusCode === 409);
  undo.forEach((u) => u());
});

test('a resource with upcoming bookings cannot be deactivated', async () => {
  const undo = [
    stub(amenityResourceRepository, 'findById', async () => res),
    stub(amenityReservationRepository, 'findFutureActiveReservations', async () => [booking(1, 1e12, 1e12 + 1)]),
  ];
  await assert.rejects(() => amenityResourceService.updateResource('r1', 'o1', { isActive: false }), (e) => e.statusCode === 409);
  undo.forEach((u) => u());
});

test('stock cannot drop below the units already out at the same time', async () => {
  const upcoming = [booking(2, 1000, 5000), booking(2, 2000, 6000), booking(1, 5000, 7000)];
  const undo = [
    stub(amenityResourceRepository, 'findById', async () => res),
    stub(amenityReservationRepository, 'findFutureActiveReservations', async () => upcoming),
    stub(amenityResourceRepository, 'update', async (id, org, data) => ({ ...res, ...data })),
  ];
  await assert.rejects(() => amenityResourceService.updateResource('r1', 'o1', { totalBulkStock: 3 }), (e) => e.statusCode === 409);
  // peak is 4 (2+2 overlap); the 1-unit pickup at 5000 starts as a 2 returns
  const ok = await amenityResourceService.updateResource('r1', 'o1', { totalBulkStock: 4 });
  assert.equal(ok.totalBulkStock, 4);
  undo.forEach((u) => u());
});

test('a serialized asset needs a serial number', async () => {
  const undo = stub(amenityFacilityRepository, 'findById', async () => ({ _id: 'f1' }));
  await assert.rejects(
    () => amenityResourceService.createResource({ orgId: 'o1', facilityId: 'f1', name: 'Ladder', isSerializedAsset: true }),
    (e) => e.statusCode === 400
  );
  undo();
});

test('an item under maintenance cannot be booked', async () => {
  const undo = [
    stub(amenityFacilityRepository, 'findById', async () => ({ _id: 'f1', isActive: true, status: 'ACTIVE', archetype: 'INVENTORY_TOOLS' })),
    stub(amenityResourceRepository, 'findById', async () => ({ ...res, assetState: 'MAINTENANCE' })),
  ];
  const out = await availabilityService.checkAvailability({
    orgId: 'o1', facilityId: 'f1', resourceId: 'r1',
    startDateTime: new Date(Date.now() + 864e5), endDateTime: new Date(Date.now() + 2 * 864e5),
  });
  assert.equal(out.isAvailable, false);
  assert.match(out.reason, /maintenance/i);
  undo.forEach((u) => u());
});

test('a deleted default item is not brought back by listing', async () => {
  let created = false;
  const undo = [
    stub(amenityResourceRepository, 'findWithPagination', async () => ({ data: [], items: [], total: 0, page: 1, limit: 10, totalPages: 1 })),
    stub(amenityResourceRepository, 'existsAnyForFacility', async () => true),
    stub(amenityResourceRepository, 'create', async () => { created = true; return {}; }),
  ];
  const out = await amenityResourceService.listResources({ orgId: '64b000000000000000000001', facilityId: '64b000000000000000000002', page: 1 });
  assert.equal(created, false);
  assert.equal(out.items.length, 0);
  undo.forEach((u) => u());
});
