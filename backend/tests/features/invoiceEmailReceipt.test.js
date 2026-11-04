import { test, describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const { default: Invoice } = await import('../../src/features/invoice/invoice.model.js');
const { default: Payment } = await import('../../src/features/payment/payment.model.js');
const { default: Organization } = await import('../../src/features/organization/organization.model.js');
const { default: Villa } = await import('../../src/features/villa/villa.model.js');
const { default: invoiceService } = await import('../../src/features/invoice/invoice.services.js');
const { sendInvoiceEmail, setEmailSender } = await import('../../src/features/invoice/invoice.email.js');

const DB_URI = (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mmg').replace(/\/[^/?]+(\?|$)/, '/mmg_receipt_test$1');
let dbReady = false;

const deliveredEmails = [];

before(async () => {
  try {
    await mongoose.connect(DB_URI, { serverSelectionTimeoutMS: 3000 });
    await mongoose.connection.db.dropDatabase();
    for (const model of Object.values(mongoose.models)) {
      await model.createCollection().catch(() => {});
      await model.ensureIndexes().catch(() => {});
    }
    dbReady = true;
  } catch {
    dbReady = false;
  }

  setEmailSender(async (orgId, to, subject, htmlBody, options) => {
    deliveredEmails.push({ orgId, to, subject, htmlBody, options });
    return true;
  });
});

after(async () => {
  setEmailSender();
  if (dbReady) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
});

beforeEach(() => {
  deliveredEmails.length = 0;
});

describe('Invoice Receipt PDF Email Attachment & Download Flow', () => {
  test('sendInvoiceEmail attaches official receipt PDF upon payment completion', async (t) => {
    if (!dbReady) return t.skip('MongoDB not available');

    const orgId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const villaId = new mongoose.Types.ObjectId();
    const assessmentId = new mongoose.Types.ObjectId();

    await Organization.create({
      _id: orgId,
      name: 'Asian Gardens',
      organizationType: 'Residential',
      address: '253A/108, MTH road, Villivakkam',
      city: 'Chennai',
      state: 'Tamil Nadu',
      country: 'India',
      authenticationMethod: 'EXISTING_SYSTEM',
      billingSettings: {
        bankAccount: 'INDIAN BANK 2397',
      },
    });

    // Mock userService for test
    const { default: userService } = await import('../../src/features/user/user.services.js');
    userService.getUserById = async (id) => ({
      _id: id,
      name: 'Guru',
      email: 'guru@asiangardens.com',
    });

    await Villa.create({
      _id: villaId,
      orgId,
      unitNumber: '106',
      blockOrBuilding: 'A1',
      ownerId: userId,
    });

    const invoice = await Invoice.create({
      orgId,
      communityId: orgId,
      targetUserId: userId,
      unitId: villaId,
      assessmentId,
      invoiceNumber: 'INV-2586',
      billingPeriodString: '2026-11',
      currentCharge: 1650,
      totalDue: 1750,
      totalAmount: 1750,
      paidAmount: 1750,
      outstandingAmount: 0,
      lateFeeAmount: 100,
      status: 'PAID',
      dueDate: new Date(Date.now() + 9 * 86400000),
      paid_at: new Date(),
      offlineReference: 'dfc85b1f27b349d4a02c9667055765cb',
    });

    const payment = await Payment.create({
      orgId,
      userId,
      invoiceId: invoice._id,
      residentId: userId,
      villaId,
      referenceId: invoice._id,
      referenceType: 'Invoice',
      domain: 'INVOICE',
      amount: 1750,
      status: 'success',
      paymentCategory: 'ONLINE',
      paymentMethod: 'ONLINE',
      receiptNumber: '2331',
      gateway: 'razorpay',
      gatewayTransactionId: 'dfc85b1f27b349d4a02c9667055765cb',
      idempotencyKey: `PAY:${invoice._id}:2331`,
    });

    const res = await sendInvoiceEmail('receipt', invoice._id, { payment });
    assert.equal(res, 'sent', 'Billing email must be sent successfully');

    assert.equal(deliveredEmails.length, 1, 'Exactly one receipt email delivered');
    const email = deliveredEmails[0];

    assert.equal(email.to, 'guru@asiangardens.com');
    assert.match(email.subject, /Payment received/);
    assert.match(email.htmlBody, /official payment receipt \(PDF\) is attached/);

    // Verify PDF attachment
    assert.ok(email.options?.attachments, 'Email must have attachments array');
    assert.equal(email.options.attachments.length, 1, 'Must have 1 attached PDF');

    const attachment = email.options.attachments[0];
    assert.equal(attachment.filename, 'Receipt_2331.pdf');
    assert.equal(attachment.contentType, 'application/pdf');
    assert.ok(Buffer.isBuffer(attachment.content), 'Attachment content must be a Buffer');

    const pdfMagic = attachment.content.subarray(0, 5).toString('ascii');
    assert.equal(pdfMagic, '%PDF-', 'Attachment must be a genuine PDF document');
  });

  test('getInvoicePdfBuffer enforces resident owner and admin authorization', async (t) => {
    if (!dbReady) return t.skip('MongoDB not available');

    const orgId = new mongoose.Types.ObjectId();
    const ownerUserId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();
    const adminUserId = new mongoose.Types.ObjectId();
    const villaId = new mongoose.Types.ObjectId();
    const assessmentId = new mongoose.Types.ObjectId();

    const invoice = await Invoice.create({
      orgId,
      communityId: orgId,
      targetUserId: ownerUserId,
      unitId: villaId,
      assessmentId,
      invoiceNumber: 'INV-AUTH-TEST',
      billingPeriodString: '2026-11',
      currentCharge: 1200,
      totalDue: 1200,
      totalAmount: 1200,
      outstandingAmount: 1200,
      status: 'UNPAID',
      dueDate: new Date(Date.now() + 5 * 86400000),
    });

    // 1. Unrelated resident should be rejected with 403 Forbidden
    await assert.rejects(
      async () => {
        await invoiceService.getInvoicePdfBuffer(invoice._id, { _id: otherUserId, role: 'Resident' }, orgId);
      },
      (err) => err.statusCode === 403,
      'Unrelated user must be rejected with 403'
    );

    // 2. Invoice owner should be permitted
    const ownerResult = await invoiceService.getInvoicePdfBuffer(
      invoice._id,
      { _id: ownerUserId, role: 'Resident' },
      orgId
    );
    assert.ok(Buffer.isBuffer(ownerResult.buffer));
    assert.equal(ownerResult.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(ownerResult.filename, 'Invoice_INV-AUTH-TEST_Receipt.pdf');

    // 3. Admin user should be permitted
    const adminResult = await invoiceService.getInvoicePdfBuffer(
      invoice._id,
      { _id: adminUserId, role: 'Community Admin' },
      orgId
    );
    assert.ok(Buffer.isBuffer(adminResult.buffer));
    assert.equal(adminResult.filename, 'Invoice_INV-AUTH-TEST_Receipt.pdf');
  });
});
