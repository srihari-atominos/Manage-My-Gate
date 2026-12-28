import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import AmenityReservation from '../src/features/amenityManagement/reservations/amenityReservation.model.js';
import amenityPaymentService from '../src/features/amenityManagement/payments/amenityPayment.service.js';
import amenityAccessPassService from '../src/features/amenityManagement/passes/amenityAccessPass.service.js';
import amenityOutboxEventRepository from '../src/features/amenityManagement/outbox/amenityOutboxEvent.repository.js';

const reservation = (over = {}) => ({
  _id: 'r1', orgId: 'o1', residentId: 'u1', accessStatus: 'NOT_APPLICABLE',
  approvalStatus: 'APPROVED', bookingStatus: 'CONFIRMED', balanceAmount: 0,
  amountSchedule: { payAfterApproval: true }, ...over,
});

const setup = ({ claim = true } = {}) => {
  mock.restoreAll();
  mock.method(AmenityReservation, 'findOneAndUpdate', async () => (claim ? { ...reservation(), accessStatus: 'PASS_GENERATED' } : null));
  const issue = mock.method(amenityAccessPassService, 'issueAccessPass', async () => ({ pass: { _id: 'p1' }, rawToken: 't' }));
  const outbox = mock.method(amenityOutboxEventRepository, 'createEvent', async () => ({}));
  return { issue, outbox };
};

test('the pass is issued once the booking is approved and fully paid', async () => {
  const { issue, outbox } = setup();
  await amenityPaymentService._releaseHeldPass(reservation());
  assert.equal(issue.mock.callCount(), 1);
  assert.equal(outbox.mock.calls[0].arguments[0].eventType, 'GATE_PASS_ISSUED');
});

test('no pass while a balance is still owed', async () => {
  const { issue } = setup();
  await amenityPaymentService._releaseHeldPass(reservation({ balanceAmount: 250 }));
  assert.equal(issue.mock.callCount(), 0);
});

test('no pass while the booking is still awaiting approval', async () => {
  const { issue } = setup();
  await amenityPaymentService._releaseHeldPass(reservation({ approvalStatus: 'PENDING_REVIEW', bookingStatus: 'PENDING_APPROVAL' }));
  assert.equal(issue.mock.callCount(), 0);
});

test('bookings that are not pay-after-approval are left alone', async () => {
  const { issue } = setup();
  await amenityPaymentService._releaseHeldPass(reservation({ amountSchedule: { payAfterApproval: false } }));
  assert.equal(issue.mock.callCount(), 0);
});

test('a repeated payment cannot issue a second pass', async () => {
  const { issue } = setup({ claim: false });
  await amenityPaymentService._releaseHeldPass(reservation());
  assert.equal(issue.mock.callCount(), 0);
});
