import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import blacklistService from '../src/features/blacklist/blacklist.service.js';
import blacklistRepository from '../src/features/blacklist/blacklist.repository.js';
import { BLACKLIST_PHOTO_URL_PATTERN } from '../src/features/blacklist/blacklist.validator.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'uploads', 'visitors');
const newPhotoName = () => `vis-${crypto.randomBytes(16).toString('hex')}.jpg`;

const stubRepository = (overrides = {}) => {
  const original = {
    findMatch: blacklistRepository.findMatch,
    create: blacklistRepository.create,
    deleteById: blacklistRepository.deleteById,
    isPhotoReferenced: blacklistRepository.isPhotoReferenced,
  };
  blacklistRepository.findMatch = async () => null;
  blacklistRepository.create = async (data) => ({ _id: 'b1', ...data });
  blacklistRepository.isPhotoReferenced = async () => false;
  Object.assign(blacklistRepository, overrides);
  return () => Object.assign(blacklistRepository, original);
};

const base = { orgId: '64b000000000000000000001', name: 'Robert Vance', reason: 'Harassed residents', createdById: 'u1' };

test('only paths produced by the visitor photo upload are accepted as a blocklist photo', () => {
  assert.equal(BLACKLIST_PHOTO_URL_PATTERN.test(`/uploads/visitors/${newPhotoName()}`), true);
  assert.equal(BLACKLIST_PHOTO_URL_PATTERN.test('https://example.com/a.jpg'), false);
  assert.equal(BLACKLIST_PHOTO_URL_PATTERN.test('/uploads/visitors/../../.env'), false);
  assert.equal(BLACKLIST_PHOTO_URL_PATTERN.test('/uploads/avatars/' + newPhotoName()), false);
});

test('a block with a photo that was never uploaded is rejected', async () => {
  const restore = stubRepository();
  try {
    await assert.rejects(
      () => blacklistService.createBlacklistEntry({ ...base, photoUrl: `/uploads/visitors/${newPhotoName()}` }),
      (err) => err.statusCode === 400 && /photo/i.test(err.message)
    );
  } finally {
    restore();
  }
});

test('a block keeps its uploaded photo, and unbanning deletes the file', async () => {
  fs.mkdirSync(dir, { recursive: true });
  const name = newPhotoName();
  const file = path.join(dir, name);
  fs.writeFileSync(file, Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
  const photoUrl = `/uploads/visitors/${name}`;
  const restore = stubRepository({ deleteById: async () => ({ _id: 'b1', photoUrl }) });
  try {
    const record = await blacklistService.createBlacklistEntry({ ...base, photoUrl });
    assert.equal(record.photoUrl, photoUrl);

    await blacklistService.removeBlacklistEntry('b1', base.orgId);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(fs.existsSync(file), false, 'photo file must be removed with the block');
  } finally {
    restore();
    fs.rmSync(file, { force: true });
  }
});

test('a block without a photo still works and stores no photo field', async () => {
  const restore = stubRepository();
  try {
    const record = await blacklistService.createBlacklistEntry({ ...base, photoUrl: '' });
    assert.equal('photoUrl' in record, false);
  } finally {
    restore();
  }
});
