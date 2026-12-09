import mongoose from 'mongoose';

const serverHealthSnapshotSchema = new mongoose.Schema(
  {
    diskTotalBytes: { type: Number, required: true },
    diskUsedBytes: { type: Number, required: true },
    diskFreeBytes: { type: Number, required: true },
    diskUsedPercent: { type: Number, required: true },
    cpuPercent: { type: Number, required: true },
    ramPercent: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false }
);

serverHealthSnapshotSchema.index({ createdAt: -1 });

export default mongoose.model('ServerHealthSnapshot', serverHealthSnapshotSchema);
