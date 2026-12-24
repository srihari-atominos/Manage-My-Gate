/** DEMO DATA STATUS — TEMPORARY / REMOVABLE. Shows what is currently seeded. */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { ledgerSummary, LEDGER_COLLECTION } from './demoLedger.mjs';

dotenv.config();
await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const rows = await ledgerSummary(db);
const total = await db.collection(LEDGER_COLLECTION).countDocuments();

if (!total) console.log('\nNo demo data seeded (demo_seed_ledger is empty).\n');
else {
  console.log(`\nDemo data currently seeded — ${total} tracked records\n${'='.repeat(50)}`);
  for (const r of rows) console.log(`  ${r._id.collection.padEnd(24)} ${String(r.n).padStart(3)}  ${r._id.op}`);
  console.log('='.repeat(50));
  console.log('Remove with: npm run demo:purge\n');
}
await mongoose.disconnect();
