import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.JWT_SECRET ||= 'x'.repeat(40);

const signer = await import('../src/utils/uploadUrlSigner.util.js');
const { requireSignedUpload } = await import('../src/middlewares/uploadSignature.middleware.js');
const { responseHandler } = await import('../src/middlewares/responseHandler.middleware.js');

const DAY = 86400 * 1000;

test('signature verifies, expires, and is bound to kind and filename', () => {
  const q = new URLSearchParams(signer.buildUploadSignature('avatars', 'a.jpg'));
  const exp = q.get('exp'); const sig = q.get('sig');
  assert.equal(signer.verifyUploadSignature('avatars', 'a.jpg', exp, sig), true);
  assert.equal(signer.verifyUploadSignature('avatars', 'b.jpg', exp, sig), false);
  assert.equal(signer.verifyUploadSignature('visitors', 'a.jpg', exp, sig), false);
  assert.equal(signer.verifyUploadSignature('avatars', 'a.jpg', Number(exp) + 1, sig), false);
  assert.equal(signer.verifyUploadSignature('avatars', 'a.jpg', exp, 'z'.repeat(32)), false);
  assert.equal(signer.verifyUploadSignature('avatars', 'a.jpg', exp, sig, Date.now() + 4 * DAY), false);
});

test('the same file gets the same URL all day (cache friendly)', () => {
  const t = Date.UTC(2026, 11, 24, 1);
  assert.equal(signer.buildUploadSignature('notices', 'n.png', t), signer.buildUploadSignature('notices', 'n.png', t + 20 * 3600 * 1000));
});

test('signUploadUrlsInJson signs relative, public and absolute URLs and replaces stale queries', () => {
  const json = JSON.stringify({
    a: '/uploads/avatars/x.jpg',
    b: 'https://h.example.com/public/uploads/notices/y.png?exp=1&sig=old',
    c: 'uploads/complaints/z.pdf',
    d: '/uploads/amenities/keep.jpg',
    e: '/uploads/issueReports/private.png',
    f: 'not an upload',
  });
  const out = JSON.parse(signer.signUploadUrlsInJson(json));
  assert.match(out.a, /^\/uploads\/avatars\/x\.jpg\?exp=\d+&sig=[0-9a-f]{32}$/);
  assert.match(out.b, /^https:\/\/h\.example\.com\/public\/uploads\/notices\/y\.png\?exp=\d+&sig=[0-9a-f]{32}$/);
  assert.ok(!out.b.includes('sig=old'));
  assert.match(out.c, /^uploads\/complaints\/z\.pdf\?exp=/);
  assert.equal(out.d, '/uploads/amenities/keep.jpg');
  assert.equal(out.e, '/uploads/issueReports/private.png');
  assert.equal(out.f, 'not an upload');
});

test('parseProtectedUploadPath', () => {
  assert.deepEqual(signer.parseProtectedUploadPath('/avatars/a.jpg'), { kind: 'avatars', filename: 'a.jpg' });
  assert.deepEqual(signer.parseProtectedUploadPath('/uploads/Visitors/v.jpg'), { kind: 'visitors', filename: 'v.jpg' });
  assert.equal(signer.parseProtectedUploadPath('/amenities/a.jpg'), null);
  assert.equal(signer.parseProtectedUploadPath('/avatars/sub/a.jpg').filename, null);
});

test('end to end: API response signs URLs, static guard serves only signed requests', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uploads-'));
  fs.mkdirSync(path.join(dir, 'avatars')); fs.mkdirSync(path.join(dir, 'amenities'));
  fs.writeFileSync(path.join(dir, 'avatars', 'me.jpg'), 'IMG');
  fs.writeFileSync(path.join(dir, 'amenities', 'pool.jpg'), 'POOL');

  const app = express();
  app.use(responseHandler);
  app.use('/uploads', (req, res, next) => requireSignedUpload(decodeURIComponent(req.path), req, res, next));
  app.use('/uploads', express.static(dir));
  app.get('/me', (req, res) => res.success({ avatar: '/uploads/avatars/me.jpg' }));
  const server = http.createServer(app).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const body = await (await fetch(`${base}/me`)).json();
    const signed = body.data.avatar;
    assert.match(signed, /\?exp=\d+&sig=/);

    assert.equal((await fetch(`${base}/uploads/avatars/me.jpg`)).status, 404);
    assert.equal((await fetch(`${base}/uploads/avatars/me.jpg?exp=1&sig=${'0'.repeat(32)}`)).status, 404);
    assert.equal((await fetch(`${base}/uploads/%61vatars/..%2f..%2fx`)).status, 404);
    const ok = await fetch(`${base}${signed}`);
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), 'IMG');
    assert.equal((await fetch(`${base}/uploads/amenities/pool.jpg`)).status, 200);
  } finally {
    server.close();
  }
});
