import mongoose from 'mongoose';

/**
 * One side of the Aadhaar card a guard photographed for a service / maid walk-in. The image itself is in the
 * private Aadhaar folder; this record says which community owns it and lets the daily purge find it.
 */
const walkInIdCardSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    uploadedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    photoKey: { type: String, required: true, trim: true, maxlength: 80 },
  },
  { timestamps: true }
);

// Not a TTL index: that would drop the record and leave the image behind.
walkInIdCardSchema.index({ createdAt: 1 });

export const WalkInIdCard = mongoose.model('WalkInIdCard', walkInIdCardSchema);
export default WalkInIdCard;
