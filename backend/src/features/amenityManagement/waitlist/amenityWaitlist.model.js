import mongoose from 'mongoose';

/**
 * A resident queueing for a time that is fully booked. When the time frees up the first resident in line
 * is OFFERED it for a short priority window (nobody else can hold that time meanwhile), then it moves on.
 */
const amenityWaitlistSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    facilityId: { type: mongoose.Schema.Types.ObjectId, ref: 'AmenityFacility', required: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, ref: 'AmenityResource', default: null },
    residentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, default: null },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    headcount: { type: Number, default: 1, min: 1 },
    quantity: { type: Number, default: 1, min: 1 },
    status: {
      type: String,
      enum: ['WAITING', 'OFFERED', 'CLAIMED', 'EXPIRED', 'CANCELLED'],
      default: 'WAITING',
    },
    offeredAt: { type: Date, default: null },
    offerExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

amenityWaitlistSchema.index({ orgId: 1, facilityId: 1, status: 1, startDateTime: 1 });
amenityWaitlistSchema.index({ orgId: 1, residentId: 1, status: 1 });
// Finished entries are kept 30 days for support questions, then removed
amenityWaitlistSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60, partialFilterExpression: { status: { $in: ['CLAIMED', 'EXPIRED', 'CANCELLED'] } } });

export const AmenityWaitlist =
  mongoose.models.AmenityWaitlist || mongoose.model('AmenityWaitlist', amenityWaitlistSchema);
export default AmenityWaitlist;
