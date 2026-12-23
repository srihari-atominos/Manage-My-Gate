// Starts a throwaway in-memory MongoDB for API tests, so they never touch a real database.
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet = null;

export async function startMemoryDb() {
  if (mongoose.connection.readyState === 1) return;
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = replSet.getUri();
  await mongoose.connect(replSet.getUri());
  // Collections created inside a transaction can clash; create them all up front.
  for (const model of Object.values(mongoose.models)) await model.createCollection().catch(() => {});
}

export async function stopMemoryDb() {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
  replSet = null;
}
