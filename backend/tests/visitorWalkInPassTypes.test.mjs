import { beforeEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { validationResult } from 'express-validator';
import { walkInRequestRules } from '../src/features/visitorLog/visitorLog.validator.js';
import { buildWalkInDetails, openWalkInIdCard, saveWalkInIdCard } from '../src/features/visitorLog/visitorLog.walkInDetails.js';
import { WalkInIdCard } from '../src/features/visitorLog/walkInIdCard.model.js';
import VisitorLog from '../src/features/visitorLog/visitorLog.model.js';
import visitorLogController from '../src/features/visitorLog/visitorLog.controller.js';

const today = new Date().toISOString().slice(0, 10);
const villaId = '64b000000000000000000001';
const front = '64b0000000000000000000f1';
const back = '64b0000000000000000000b1';

const errorsFor = async (walkIn, snapshot = { phone: '+919876543210' }) => {
  const req = { body: { villaId, snapshot, ...(walkIn ? { walkIn } : {}) } };
  for (const rule of walkInRequestRules) await rule.run(req);
  return [...new Set(validationResult(req).array().map((e) => e.path))];
};

beforeEach(() => mock.restoreAll());

test('requests from apps without pass types still pass', async () => {
  assert.deepEqual(await errorsFor(null), []);
});

test('each pass type asks for its own details', async () => {
  assert.deepEqual(await errorsFor({ passType: 'GUEST', visitDate: today }), []);
  assert.deepEqual(await errorsFor({ passType: 'GROUP', visitDate: today }), ['walkIn.peopleCount']);
  assert.deepEqual(await errorsFor({ passType: 'GROUP', visitDate: today, peopleCount: 12 }), []);
  assert.deepEqual(await errorsFor({ passType: 'CAB', visitDate: today }), ['walkIn.provider']);
  assert.deepEqual(await errorsFor({ passType: 'CAB', visitDate: today, provider: 'Uber' }), []);
  assert.deepEqual(await errorsFor({ passType: 'DELIVERY', visitDate: today }), ['walkIn.provider', 'walkIn.dropOff']);
  assert.deepEqual(await errorsFor({ passType: 'SERVICE', visitDate: today }), ['walkIn.serviceCategory']);
  assert.deepEqual(await errorsFor({ passType: 'SPY', visitDate: today }), ['walkIn']);
});

test('the visit date is required and must be today', async () => {
  assert.deepEqual(await errorsFor({ passType: 'GUEST' }), ['walkIn.visitDate']);
  assert.deepEqual(await errorsFor({ passType: 'GUEST', visitDate: '2020-01-01' }), ['walkIn.visitDate']);
});

test('no visitor has to give a phone number, but a wrong one is refused', async () => {
  const guest = { passType: 'GUEST', visitDate: today };
  assert.deepEqual(await errorsFor(guest, { visitorName: 'Ravi' }), []);
  assert.deepEqual(await errorsFor(guest, { visitorName: 'Ravi', phone: '' }), []);
  assert.deepEqual(await errorsFor(guest, { phone: '12' }), ['snapshot.phone']);
});

test('a government ID is optional and checked by its kind', async () => {
  const guest = { passType: 'GUEST', visitDate: today };
  const good = {
    'Aadhaar Card': '1234 5678 9012', 'PAN Card': 'abcde1234f', 'Voter ID': 'ABC1234567',
    'Ration Card': 'WAP12345678', 'Driving License': 'KA01 20110012345',
  };
  for (const [idProofType, idProofNumber] of Object.entries(good)) {
    assert.deepEqual(await errorsFor(guest, { idProofType, idProofNumber }), [], idProofType);
    assert.deepEqual(await errorsFor(guest, { idProofType, idProofNumber: 'AB12' }), ['snapshot.idProofNumber'], idProofType);
  }
  // Any other ID goes by the name the guard wrote.
  assert.deepEqual(await errorsFor(guest, { idProofType: 'Passport', idProofNumber: 'A1234567' }), []);
  assert.deepEqual(await errorsFor(guest, { idProofType: 'x'.repeat(41), idProofNumber: 'A1234567' }), ['snapshot.idProofType']);
  // Older apps name no type.
  assert.deepEqual(await errorsFor(guest, { idProofNumber: '123456789012' }), []);
  assert.deepEqual(await errorsFor(guest, { idProofNumber: '1234' }), ['snapshot.idProofNumber']);

  const req = { body: { villaId, snapshot: { idProofType: 'PAN Card', idProofNumber: 'abcde 1234f' }, walkIn: guest } };
  for (const rule of walkInRequestRules) await rule.run(req);
  assert.equal(req.body.snapshot.idProofNumber, 'ABCDE1234F');
});

test('keeps only what the pass type uses, and the log schema stores all of it', async () => {
  mock.method(WalkInIdCard, 'countDocuments', async () => 2);
  const who = { orgId: 'org1', guardId: 'g1' };
  const everything = {
    visitDate: today, peopleCount: 5, provider: 'Ola', dropOff: 'DOORSTEP', orderNumber: '77',
    serviceCategory: 'Maid', agencyName: 'Helpers', agencyPhone: '99', aadhaarFrontId: front, aadhaarBackId: back,
  };
  const expected = {
    GUEST: [], GROUP: ['peopleCount'], CAB: ['provider'], DELIVERY: ['dropOff', 'orderNumber', 'provider'],
    SERVICE: ['aadhaarBackId', 'aadhaarFrontId', 'agencyName', 'agencyPhone', 'serviceCategory'],
  };
  for (const [passType, keys] of Object.entries(expected)) {
    const details = await buildWalkInDetails({ ...everything, passType }, who);
    const stored = new VisitorLog({ walkIn: details }).toObject().walkIn;
    assert.deepEqual(Object.keys(stored).sort(), [...keys, 'passType', 'visitDate'].sort(), passType);
  }
  assert.equal(await buildWalkInDetails(undefined, who), undefined);
});

test('refuses card images this guard did not upload', async () => {
  let asked;
  mock.method(WalkInIdCard, 'countDocuments', async (query) => { asked = query; return 1; });
  await assert.rejects(
    buildWalkInDetails({ passType: 'SERVICE', visitDate: today, serviceCategory: 'Maid', aadhaarFrontId: front, aadhaarBackId: back }, { orgId: 'org1', guardId: 'g1' }),
    /ID card photos again/
  );
  assert.equal(asked.orgId, 'org1');
  assert.equal(asked.uploadedById, 'g1');
});

test('saves a card image and reads it back only inside its own community', async () => {
  const image = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
  let saved;
  mock.method(WalkInIdCard, 'create', async (doc) => { saved = { ...doc, _id: new mongoose.Types.ObjectId(front) }; return saved; });
  mock.method(WalkInIdCard, 'findOne', async ({ orgId }) => (orgId === 'org1' ? saved : null));

  assert.deepEqual(await saveWalkInIdCard({ buffer: image }, { orgId: 'org1', guardId: 'g1' }), { id: front });
  const { stream, mime } = await openWalkInIdCard(front, 'org1');
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  assert.equal(mime, 'image/jpeg');
  assert.ok(Buffer.concat(chunks).equals(image));
  await assert.rejects(openWalkInIdCard(front, 'org2'), /not found/);
  await assert.rejects(saveWalkInIdCard({ buffer: Buffer.from('%PDF-1.4 not an image') }, { orgId: 'org1', guardId: 'g1' }), /JPEG, PNG or WebP/);

  const { removeAadhaarPhoto } = await import('../src/utils/staffAadhaarPhoto.utils.js');
  await removeAadhaarPhoto(saved.photoKey);
});

test('a resident can neither upload nor open a card image', async () => {
  const req = { user: { id: 'r1', role: 'Resident', permissions: ['visitor:resident'] }, tenant: { orgId: 'org1' }, params: { id: front } };
  for (const handler of ['uploadWalkInIdCard', 'serveWalkInIdCard']) {
    let error;
    await visitorLogController[handler](req, {}, (e) => { error = e; });
    assert.equal(error?.statusCode ?? error?.status, 403, handler);
  }
});
