import test from 'node:test';
import assert from 'node:assert/strict';
import { QUEUE_NAMES, enqueueJob, registerJobHandler } from '../src/queues/jobQueue.service.js';

test('enqueueJob executes registered inline handler when BullMQ is disabled in test mode', async () => {
  let received = null;
  registerJobHandler(QUEUE_NAMES.PDF_REPORTS, 'generate-invoice-pdf', async (payload) => {
    received = payload;
  });

  const res = await enqueueJob(QUEUE_NAMES.PDF_REPORTS, 'generate-invoice-pdf', { invoiceId: 'INV-1001' });
  assert.equal(res.inline, true);
  assert.equal(res.queue, QUEUE_NAMES.PDF_REPORTS);

  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(received, { invoiceId: 'INV-1001' });
});
