/**
 * DEMO DATA LEDGER  —  TEMPORARY / REMOVABLE
 * ------------------------------------------------------------------
 * Records every document the demo seeder inserts or modifies so that
 * `npm run demo:purge` can undo it exactly, touching nothing else.
 *
 * To remove the demo-data feature entirely, delete scripts/demo/ and
 * the demo:* entries in package.json. No application code imports it.
 * ------------------------------------------------------------------
 */
export const LEDGER_COLLECTION = 'demo_seed_ledger';

/** Record an inserted document (purge deletes it). */
export async function recordInsert(db, batchId, collection, docId) {
  await db.collection(LEDGER_COLLECTION).insertOne({
    batchId, op: 'insert', collection, docId, seededAt: new Date(),
  });
}

/** Record a field-level change to a pre-existing document (purge restores `before`). */
export async function recordUpdate(db, batchId, collection, docId, before) {
  await db.collection(LEDGER_COLLECTION).insertOne({
    batchId, op: 'update', collection, docId, before, seededAt: new Date(),
  });
}

export async function ledgerSummary(db) {
  return db.collection(LEDGER_COLLECTION).aggregate([
    { $group: { _id: { batchId: '$batchId', collection: '$collection', op: '$op' }, n: { $sum: 1 } } },
    { $sort: { '_id.collection': 1 } },
  ]).toArray();
}
