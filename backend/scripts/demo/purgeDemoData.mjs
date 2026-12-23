/**
 * DEMO DATA PURGE  —  TEMPORARY / REMOVABLE
 * ==================================================================
 * Reverses everything seedDemoData.mjs did, using demo_seed_ledger:
 *   - op:'insert' -> the document is deleted
 *   - op:'update' -> the recorded prior field values are restored
 * Nothing outside the ledger is ever touched.
 *
 *   npm run demo:purge              remove the demo batch
 *   npm run demo:purge -- --dry     show what would happen, change nothing
 * ==================================================================
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { LEDGER_COLLECTION } from './demoLedger.mjs';

dotenv.config();
const DRY = process.argv.includes('--dry');

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;

  const entries = await db.collection(LEDGER_COLLECTION).find({}).sort({ seededAt: -1 }).toArray();
  if (!entries.length) {
    console.log('\nNothing to purge — demo_seed_ledger is empty.\n');
    return mongoose.disconnect();
  }

  console.log(`\n${DRY ? 'DRY RUN — no changes will be made' : 'Purging demo data'}`);
  console.log('='.repeat(50));

  let deleted = 0, restored = 0, missing = 0;
  const perCollection = {};

  for (const e of entries) {
    const tally = (k) => { perCollection[e.collection] ??= { del: 0, res: 0 }; perCollection[e.collection][k]++; };

    if (e.op === 'insert') {
      const exists = await db.collection(e.collection).findOne({ _id: e.docId }, { projection: { _id: 1 } });
      if (!exists) { missing++; continue; }
      if (!DRY) {
        // Raw driver: bypasses Mongoose soft-delete/guard hooks so demo rows
        // are genuinely removed rather than flagged.
        await db.collection(e.collection).deleteOne({ _id: e.docId });
      }
      deleted++; tally('del');
    } else if (e.op === 'update') {
      const unset = {}, set = {};
      for (const [k, v] of Object.entries(e.before || {})) {
        if (v === null) unset[k] = ''; else set[k] = v;
      }
      if (!DRY) {
        const ops = {};
        if (Object.keys(set).length) ops.$set = set;
        if (Object.keys(unset).length) ops.$unset = unset;
        if (Object.keys(ops).length) await db.collection(e.collection).updateOne({ _id: e.docId }, ops);
      }
      restored++; tally('res');
    }
  }

  for (const [col, c] of Object.entries(perCollection).sort()) {
    console.log(`  ${col.padEnd(24)} ${c.del ? `${c.del} deleted` : ''}${c.res ? `${c.res} restored` : ''}`);
  }

  if (!DRY) await db.collection(LEDGER_COLLECTION).deleteMany({});

  console.log('='.repeat(50));
  console.log(`${DRY ? 'would delete' : 'deleted'} ${deleted}   ${DRY ? 'would restore' : 'restored'} ${restored}   already-gone ${missing}`);
  console.log(DRY ? '\nRe-run without --dry to apply.\n' : '\nDemo data removed. Ledger cleared.\n');

  await mongoose.disconnect();
}

main().catch(async (e) => { console.error('\nPURGE FAILED:', e.message); await mongoose.disconnect(); process.exit(1); });
