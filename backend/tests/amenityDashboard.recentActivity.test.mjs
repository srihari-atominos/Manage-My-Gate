import test from 'node:test';
import assert from 'node:assert/strict';
import { toBookingRow } from '../src/features/amenityDashboard/amenityDashboard.service.js';

test('toBookingRow populates residentName, flatNumber, amenityName, start, and end for recentActivities', () => {
  const row = toBookingRow({
    _id: '665000000000000000000001',
    reservationNumber: 'RES-2026-001',
    facilityId: { _id: '665000000000000000000002', name: 'Swimming Pool', timezone: 'Asia/Kolkata' },
    residentId: { _id: '665000000000000000000003', name: 'Naveen Kumar', username: 'naveen' },
    unitId: { _id: '665000000000000000000004', unitNumber: '102', block: 'A' },
    requestedStartDateTime: new Date('2026-12-06T04:30:00.000Z'),
    requestedEndDateTime: new Date('2026-12-06T05:30:00.000Z'),
    bookingStatus: 'CONFIRMED',
    accessStatus: 'PASS_GENERATED',
    paymentStatus: 'PAID',
    createdAt: new Date('2026-12-06T04:00:00.000Z'),
  });

  assert.equal(row.residentName, 'Naveen Kumar');
  assert.equal(row.flatNumber, '102');
  assert.equal(row.building, 'A');
  assert.equal(row.amenityName, 'Swimming Pool');
  assert.equal(row.start, '10:00');
  assert.equal(row.end, '11:00');
  assert.equal(row.bookingId, 'RES-2026-001');
});
