import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import walletService from '../src/features/wallet/wallet.service.js';
import walletRepository from '../src/features/wallet/wallet.repository.js';
import { addMoney } from '../src/features/wallet/wallet.controller.js';
import Payment from '../src/features/payment/payment.model.js';
import paymentService from '../src/features/payment/payment.service.js';
import unifiedPaymentService from '../src/features/payment/unifiedPayment.service.js';
import rechargeHandler from '../src/features/payment/settlement/WalletRechargeSettlementHandler.js';

const newId = () => new mongoose.Types.ObjectId().toString();

async function withStubs(stubs, run) {
  const originals = stubs.map(([target, name]) => [target, name, target[name]]);
  for (const [target, name, value] of stubs) target[name] = value;
  try {
    await run();
  } finally {
    for (const [target, name, value] of originals) target[name] = value;
  }
}

/** Fails the test if anything tries to move money. */
const forbidBalanceChanges = () => {
  const fail = async () => assert.fail('the wallet balance must not change here');
  return [
    [walletRepository, 'updateBalance', fail],
    [walletRepository, 'createRazorpayTransaction', fail],
    [walletRepository, 'createTransaction', fail],
  ];
};

describe('wallet top-up verification', () => {
  const userId = newId();
  const orgId = newId();
  const topUp = (overrides = {}) => ({
    _id: newId(),
    userId,
    orgId,
    referenceType: 'WalletRecharge',
    type: 'Payment',
    amount: 500,
    status: 'success',
    gatewayOrderId: 'order_real_1',
    gatewayTransactionId: 'pay_real_1',
    ...overrides,
  });
  const verify = (data) => walletService.verifyPaymentSignature(userId, orgId, data);
  const stubs = (record) => [
    [Payment, 'findById', async () => record],
    [Payment, 'findOne', async () => record],
    ...forbidBalanceChanges(),
  ];

  it('rejects a made-up order with a mock signature instead of crediting the requested amount', async () => {
    await withStubs(stubs(null), async () => {
      await assert.rejects(
        () => verify({
          amount: 100000,
          razorpay_order_id: 'order_mock_attacker',
          razorpay_payment_id: 'pay_attacker',
          razorpay_signature: 'sig_mock_attacker',
        }),
        (err) => err.statusCode === 404
      );
    });
  });

  it('rejects an invoice payment, another user\'s top-up, and another community\'s top-up', async () => {
    for (const record of [
      topUp({ referenceType: 'Invoice' }),
      topUp({ userId: newId() }),
      topUp({ orgId: newId() }),
      topUp({ type: 'Refund' }),
    ]) {
      await withStubs(stubs(record), async () => {
        await assert.rejects(() => verify({ paymentId: record._id }), (err) => err.statusCode === 404);
      });
    }
  });

  it('does not credit again when an already settled top-up is replayed with a new payment id', async () => {
    const record = topUp();
    const existing = { _id: newId(), amount: 500 };
    const looked = [];
    await withStubs(
      [
        ...stubs(record),
        [paymentService, 'verifyPaymentSignature', async () => ({ alreadySettled: true })],
        [walletRepository, 'findTransactionByRazorpayPaymentId', async (id) => { looked.push(id); return existing; }],
        [walletRepository, 'getWallet', async () => ({ balance: 500 })],
      ],
      async () => {
        for (const fake of ['pay_new_1', 'pay_new_2', undefined]) {
          const result = await verify({ paymentId: record._id, razorpay_payment_id: fake });
          assert.equal(result.balance, 500);
        }
      }
    );
    // The lookup uses the id stored on the server's payment record, never the one in the request.
    assert.deepEqual(looked, ['pay_real_1', 'pay_real_1', 'pay_real_1']);
  });
});

describe('wallet admin credit', () => {
  it('is refused for a custom role that merely contains the word admin', async () => {
    for (const role of ['Gym Admin', 'Superintendent', 'Facility Admin Assistant']) {
      let error;
      await addMoney(
        { tenant: { orgId: newId() }, tenantRole: role, user: { id: newId() }, body: { amount: 1000 }, query: {} },
        { status: () => ({ json: () => assert.fail('must not succeed') }) },
        (err) => { error = err; }
      );
      assert.equal(error?.statusCode, 403, role);
    }
  });
});

describe('refunds', () => {
  it('passes the community through so the refund is no longer rejected', async () => {
    let received;
    await withStubs([[unifiedPaymentService, 'processRefund', async (args) => { received = args; return {}; }]], async () => {
      await paymentService.processRefund('payment-1', 50, {}, { orgId: 'org-1', walletAlreadyDebited: true });
    });
    assert.equal(received.orgId, 'org-1');
    assert.equal(received.walletAlreadyDebited, true);
  });

  it('does not debit the wallet a second time for a wallet-to-card refund', async () => {
    await withStubs([[walletService, 'debitWallet', async () => assert.fail('debited twice')]], async () => {
      const result = await rechargeHandler.refund(
        { _id: newId(), userId: newId(), orgId: newId() },
        { _id: newId(), amount: -100, metadata: { walletAlreadyDebited: true } },
        null
      );
      assert.equal(result.alreadyDebited, true);
    });
  });

  it('never turns an invalid amount into a refund', async () => {
    const orgId = newId();
    await withStubs(
      [
        [Payment, 'findById', async () => ({ _id: newId(), orgId, status: 'success', amount: 500, gateway: 'razorpay' })],
        [Payment, 'find', async () => []],
      ],
      async () => {
        for (const amount of [0, 'abc', -5, 501]) {
          await assert.rejects(
            () => unifiedPaymentService.processRefund({ paymentId: newId(), orgId, amount }),
            (err) => err.statusCode === 400,
            String(amount)
          );
        }
      }
    );
  });
});
