import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { isAzureBlobEnabled, optimizeImageBufferIfNeeded, toBlobKey } from '../src/services/blobStorage.service.js';
import { syncMulterUploadToAzure } from '../src/middlewares/azureUploadSync.middleware.js';

test('toBlobKey normalizes upload paths and prevents path traversal', () => {
  assert.equal(toBlobKey('visitors', '../../secret/photo.jpg'), 'visitors/photo.jpg');
  assert.equal(toBlobKey('/uploads/avatars/user-1.png'), 'avatars/user-1.png');
  assert.equal(toBlobKey('/public/uploads/notices/doc.pdf'), 'notices/doc.pdf');
});

test('isAzureBlobEnabled is false in test mode and syncMulterUploadToAzure passes through cleanly', async () => {
  assert.equal(isAzureBlobEnabled(), false);
  let nextCalled = false;
  const middleware = syncMulterUploadToAzure('visitors');
  await middleware({ file: { path: '/tmp/a.jpg', filename: 'a.jpg' } }, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('optimizeImageBufferIfNeeded resizes oversized JPEGs and skips non-images', async () => {
  const pdfBuf = Buffer.from('%PDF-1.4 sample');
  const pdfOut = await optimizeImageBufferIfNeeded(pdfBuf, 'application/pdf');
  assert.equal(pdfOut, pdfBuf);

  const largeJpeg = await sharp({
    create: { width: 2400, height: 1800, channels: 3, background: { r: 120, g: 180, b: 220 } },
  })
    .jpeg({ quality: 100 })
    .toBuffer();

  const optimized = await optimizeImageBufferIfNeeded(largeJpeg, 'image/jpeg');
  const meta = await sharp(optimized).metadata();
  assert.equal(meta.width, 1600);
  assert.ok(optimized.length < largeJpeg.length);
});
