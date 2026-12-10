import mongoose from 'mongoose';

const sosContactEntrySchema = new mongoose.Schema(
  {
    targetVillaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      required: true,
    },
    selectionMode: {
      type: String,
      enum: ['ALL_MEMBERS', 'SELECTED_MEMBERS'],
      default: 'ALL_MEMBERS',
      required: true,
    },
    memberIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { _id: false }
);

const sosContactSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    villaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      default: null,
    },
    entries: {
      type: [sosContactEntrySchema],
      default: [],
    },
    primaryCallPreference: {
      type: String,
      enum: ['SECURITY', 'NEIGHBOR'],
      default: 'SECURITY',
    },
    primaryNeighborUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

sosContactSchema.index({ orgId: 1, userId: 1 }, { unique: true });

export default mongoose.model('SosContact', sosContactSchema);
