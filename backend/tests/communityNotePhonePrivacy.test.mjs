import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../src/features/user/user.model.js';
import Role from '../src/features/role/role.model.js';
import Villa from '../src/features/villa/villa.model.js';
import CommunityNote from '../src/features/communityNote/communityNote.model.js';
import communityNoteController from '../src/features/communityNote/communityNote.controller.js';
import communityNoteService from '../src/features/communityNote/communityNote.services.js';
import communityNoteEvents from '../src/features/communityNote/communityNote.events.js';

const orgId = new mongoose.Types.ObjectId();
const people = {};
let server;

before(async () => {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri());
  assert.ok(Role && Villa);
  for (const name of ['asha', 'bala']) {
    const _id = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id, username: name, name, email: `${name}@test.local`, phone: `+91${name}` });
    await CommunityNote.create({ userId: _id, orgId, text: `Hello from ${name}`, isActive: true, expiresAt: new Date(Date.now() + 3600000) });
    people[name] = _id;
  }
});
after(async () => {
  await mongoose.disconnect();
  await server.stop();
});

/** What the app receives, as { name: [phone, card phone] }. */
const read = async (tenant) => {
  let body;
  const res = { status: () => res, json: (value) => (body = value) };
  await communityNoteController.getActiveNotes({ user: { id: String(people.asha) }, tenant: { orgId, ...tenant } }, res, (err) => {
    throw err;
  });
  return Object.fromEntries(body.data.map((n) => [n.userName, [n.phone, n.memberData.phone]]));
};

test('a resident gets their own number and nobody else’s', async () => {
  assert.deepEqual(await read({ permissions: ['directory:notes'] }), { asha: ['+91asha', '+91asha'], bala: ['', ''] });
});

test('security still gets every number', async () => {
  const seen = await read({ permissions: ['directory:notes', 'visitor:guard'], roleName: 'Security Guard' });
  assert.deepEqual(seen.bala, ['+91bala', '+91bala']);
});

test('a new note is announced to the community without a number', async () => {
  const announced = new Promise((resolve) => communityNoteEvents.once('note:created', resolve));
  const own = await communityNoteService.createNote({ userId: people.bala, orgId, text: 'Tennis at 6?' });
  assert.equal(own.phone, '+91bala');
  assert.doesNotMatch(JSON.stringify(await announced), /\+91bala/);
});
