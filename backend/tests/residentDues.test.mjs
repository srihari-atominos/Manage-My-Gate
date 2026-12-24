import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import Invoice from '../src/features/invoice/invoice.model.js';
import Villa from '../src/features/villa/villa.model.js';
import User from '../src/features/user/user.model.js';
import villaService from '../src/features/villa/villa.services.js';
import {
  getResidentDues,
  getDuesForUnitResident,
  buildNoDuesCertificate,
} from '../src/features/villa/residentDues.service.js';

const id = () => new mongoose.Types.ObjectId();

test('move-out dues', async (t) => {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  // Index builds lock a collection and would make the first transaction fail.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  t.after(async () => {
    await mongoose.disconnect();
    await replSet.stop();
  });

  const orgId = id();
  const userId = id();
  await User.collection.insertOne({ _id: userId, name: 'Test Resident' });
  const villa = await Villa.collection.insertOne({
    orgId, unitNumber: 'A-101', status: 'Occupied',
    residents: [{ userId, residencyType: 'Tenant' }], history: [],
  });
  const villaId = villa.insertedId;

  // Raw inserts: only the fields the dues query reads.
  const bill = async (fields) => (await Invoice.collection.insertOne({
    _id: id(), invoiceNumber: String(id()), orgId, communityId: orgId, unitId: villaId,
    targetUserId: userId, status: 'UNPAID', isDeleted: false, carryForwardHistory: [],
    assessmentId: id(), billingPeriodString: '2026-10', ...fields,
  })).insertedId;

  const dues = () => getResidentDues({ villaId, userId, orgId });

  const first = await bill({ outstandingAmount: 1000, status: 'OVERDUE' });
  await bill({ outstandingAmount: 2500, carryForwardHistory: [{ invoiceId: first, amount: 1000 }] });
  await bill({ outstandingAmount: 300, status: 'CANCELLED' });
  await bill({ outstandingAmount: 400, isDeleted: true });
  await bill({ outstandingAmount: 700, targetUserId: id() });

  await t.test('counts a carried-forward amount once and skips cancelled, deleted and other users', async () => {
    assert.equal((await dues()).totalOutstanding, 2500);
  });

  await t.test('keeps an amount carried into another unit', async () => {
    const source = await bill({ outstandingAmount: 50 });
    const other = await bill({ outstandingAmount: 50, unitId: id(), carryForwardHistory: [{ invoiceId: source, amount: 50 }] });
    assert.equal((await dues()).totalOutstanding, 2550);
    await Invoice.collection.deleteMany({ _id: { $in: [source, other] } });
  });

  await t.test('blocks removal and the certificate while money is owed', async () => {
    await assert.rejects(villaService.removeResident(villaId, userId, orgId), { statusCode: 409 });
    await assert.rejects(villaService.removeResident(villaId, userId, orgId, { acknowledgeDues: true }), { statusCode: 409 });
    await assert.rejects(buildNoDuesCertificate(villaId, userId, orgId), { statusCode: 409 });
    assert.equal((await Villa.findById(villaId).lean()).residents.length, 1);
  });

  await t.test('allows an explained override and records it', async () => {
    await villaService.removeResident(villaId, userId, orgId, { acknowledgeDues: true, reason: 'Settled from deposit', actorId: id() });
    const after = await Villa.findById(villaId).lean();
    assert.equal(after.residents.length, 0);
    assert.equal(after.history[0].duesAtMoveOut, 2500);
    assert.equal(after.history[0].duesOverrideReason, 'Settled from deposit');
  });

  await t.test('issues a PDF to a former resident once paid, and not to strangers or other communities', async () => {
    await Invoice.collection.updateMany({ targetUserId: userId }, { $set: { status: 'PAID', outstandingAmount: 0 } });
    const { buffer, filename } = await buildNoDuesCertificate(villaId, userId, orgId);
    assert.equal(buffer.subarray(0, 4).toString(), '%PDF');
    assert.match(filename, /^NDC-\d{8}-/);
    await assert.rejects(getDuesForUnitResident(villaId, id(), orgId), { statusCode: 404 });
    await assert.rejects(getDuesForUnitResident(villaId, userId, id()), { statusCode: 404 });
  });
});
