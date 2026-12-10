import mongoose from 'mongoose';

const communityEventSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    location: { type: String, trim: true, maxlength: 200, default: '' },
    startDateTime: { type: Date, required: true },
    endDateTime: { type: Date, required: true },
    /** Seats for people going (the resident plus their guests). 0 means no limit. */
    capacity: { type: Number, default: 0, min: 0, max: 100000 },
    maxGuestsPerRsvp: { type: Number, default: 4, min: 0, max: 20 },
    status: { type: String, enum: ['PUBLISHED', 'CANCELLED'], default: 'PUBLISHED' },
    cancelReason: { type: String, trim: true, maxlength: 300, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
communityEventSchema.index({ orgId: 1, status: 1, startDateTime: 1 });

export const CommunityEvent =
  mongoose.models.CommunityEvent || mongoose.model('CommunityEvent', communityEventSchema);

const eventRsvpSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'CommunityEvent', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    response: { type: String, enum: ['GOING', 'MAYBE', 'NOT_GOING'], required: true },
    guests: { type: Number, default: 0, min: 0, max: 20 },
  },
  { timestamps: true }
);
eventRsvpSchema.index({ eventId: 1, userId: 1 }, { unique: true });
eventRsvpSchema.index({ orgId: 1, userId: 1 });

export const EventRsvp = mongoose.models.EventRsvp || mongoose.model('EventRsvp', eventRsvpSchema);
export default CommunityEvent;
