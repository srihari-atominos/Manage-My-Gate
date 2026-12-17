import mongoose from 'mongoose';

/**
 * Remembers what each store showed on the last check, so a new store version is announced once.
 * One document per platform and application.
 */
const storeWatchSchema = new mongoose.Schema(
  {
    platform: { type: String, enum: ['android', 'ios'], required: true },
    applicationId: { type: String, required: true, trim: true },
    // The live version when watching started, or after the last announcement.
    baselineVersion: { type: String, default: null },
    baselineVersionCode: { type: Number, default: null },
    baselineSetAt: { type: Date, default: null },
    // A newer live version waiting out the hold period before it is announced.
    candidateVersion: { type: String, default: null },
    candidateVersionCode: { type: Number, default: null },
    candidateFirstSeenAt: { type: Date, default: null },
    lastCheckedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    // Stops two backend instances from checking the same platform at once.
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

storeWatchSchema.index({ platform: 1, applicationId: 1 }, { unique: true });

const StoreWatch = mongoose.models.StoreWatch || mongoose.model('StoreWatch', storeWatchSchema);
export default StoreWatch;
