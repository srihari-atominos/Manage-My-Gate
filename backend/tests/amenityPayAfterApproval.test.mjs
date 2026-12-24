import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAmountSchedule, paymentPolicyOf } from '../src/features/amenityManagement/domain/payments/amountSchedule.js';

const pricing = { baseAmount: 1000, taxAmount: 0, depositAmount: 500, totalAmount: 1500 };
const facility = (over = {}) => ({ requiresApproval: true, paymentPolicy: { mode: 'FULL' }, ...over });

test('default still collects everything when booking', () => {
  const s = computeAmountSchedule(facility(), pricing);
  assert.equal(s.dueNowAmount, 1500);
  assert.equal(s.payAfterApproval, false);
});

test('pay after approval takes nothing at booking but keeps the full amount owed', () => {
  const s = computeAmountSchedule(facility({ paymentPolicy: { mode: 'FULL', collectWhen: 'AFTER_APPROVAL' } }), pricing);
  assert.equal(s.dueNowAmount, 0);
  assert.equal(s.payAfterApproval, true);
  assert.equal(s.priceAmount + s.depositAmount, 1500);
});

test('pay after approval with an advance defers the advance and deposit too', () => {
  const s = computeAmountSchedule(
    facility({ paymentPolicy: { mode: 'ADVANCE', advanceType: 'PERCENT', advanceValue: 50, collectWhen: 'AFTER_APPROVAL' } }),
    pricing
  );
  assert.equal(s.dueNowAmount, 0);
  assert.equal(s.advanceAmount, 500);
});

test('the setting is ignored when the facility needs no approval', () => {
  const s = computeAmountSchedule(
    facility({ requiresApproval: false, paymentPolicy: { mode: 'FULL', collectWhen: 'AFTER_APPROVAL' } }),
    pricing
  );
  assert.equal(s.dueNowAmount, 1500);
  assert.equal(s.payAfterApproval, false);
});

test('unknown collectWhen values fall back to paying when booking', () => {
  assert.equal(paymentPolicyOf({ paymentPolicy: { collectWhen: 'whenever' } }).collectWhen, 'AT_BOOKING');
});
