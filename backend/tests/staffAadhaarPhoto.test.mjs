import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  hashAadhaar,
  encryptAadhaar,
  decryptAadhaar,
} from '../src/utils/aadhaar.utils.js';
import {
  assertValidAadhaarPhoto,
  buildStaffAadhaarPhotoUrl,
  verifyAadhaarPhotoSignature,
  MAX_AADHAAR_PHOTO_BYTES,
} from '../src/utils/staffAadhaarPhoto.utils.js';
import Technician from '../src/features/technician/technician.model.js';

describe('Staff Aadhaar Security & Photo Signing', () => {
  it('hashes deterministically and encrypts/decrypts Aadhaar round-trip', () => {
    const raw = '1234 5678 9012';
    const h1 = hashAadhaar(raw);
    const h2 = hashAadhaar('123456789012');
    assert.equal(h1, h2);
    assert.equal(h1.length, 64);

    const enc = encryptAadhaar(raw);
    assert.ok(enc && !enc.includes('123456789012'));
    assert.equal(decryptAadhaar(enc), '123456789012');
  });

  it('validates Aadhaar card image magic bytes and size limit', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(assertValidAadhaarPhoto({ buffer: jpegBuf }), 'jpg');

    const fakePdf = Buffer.from('%PDF-1.4 fake document content');
    assert.throws(() => assertValidAadhaarPhoto({ buffer: fakePdf }), /JPEG, PNG or WebP/);

    const oversized = Buffer.alloc(MAX_AADHAAR_PHOTO_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    assert.throws(() => assertValidAadhaarPhoto({ buffer: oversized }), /under 5 MB/);
  });

  it('generates short-lived HMAC-signed URLs and rejects tampered or expired signatures', () => {
    const id = new mongoose.Types.ObjectId().toString();
    const key = 'abcdef0123456789abcdef0123456789.jpg';
    const url = buildStaffAadhaarPhotoUrl({ _id: id, aadhaarPhotoKey: key }, 300);
    assert.ok(url);

    const parsed = new URL(`http://localhost${url}`);
    const v = parsed.searchParams.get('v');
    const exp = parsed.searchParams.get('exp');
    const sig = parsed.searchParams.get('sig');

    assert.equal(verifyAadhaarPhotoSignature(id, v, exp, sig), true);
    assert.equal(verifyAadhaarPhotoSignature(id, 'other.jpg', exp, sig), false);
    assert.equal(verifyAadhaarPhotoSignature(id, v, String(Math.floor(Date.now() / 1000) - 10), sig), false);
  });

  it('strips aadhaarPhotoKey, aadhaarHash, and aadhaarEncrypted from Technician JSON output', () => {
    const doc = new Technician({
      orgId: new mongoose.Types.ObjectId(),
      name: 'Ramesh',
      aadhaarNumber: '123456789012',
      aadhaarHash: 'secret-hash',
      aadhaarEncrypted: 'iv:tag:cipher',
      aadhaarMasked: 'XXXX XXXX 9012',
      aadhaarPhotoKey: 'abc123.jpg',
    });
    const json = doc.toJSON();
    assert.equal(json.hasAadhaarPhoto, true);
    assert.equal(json.aadhaarPhotoKey, undefined);
    assert.equal(json.aadhaarHash, undefined);
    assert.equal(json.aadhaarEncrypted, undefined);
    assert.equal(json.aadhaarMasked, 'XXXX XXXX 9012');
  });
});
