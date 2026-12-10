import mongoose from 'mongoose';

const sosAlertSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    residentName: {
      type: String,
      required: true,
      trim: true,
    },
    residentPhone: {
      type: String,
      trim: true,
      default: '',
    },
    guardContactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    primaryCallPhone: {
      type: String,
      trim: true,
      default: '',
    },
    primaryCallName: {
      type: String,
      trim: true,
      default: '',
    },
    primaryCallTarget: {
      type: String,
      enum: ['SECURITY', 'NEIGHBOR'],
      default: 'SECURITY',
    },
    villaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      default: null,
    },
    villaNumber: {
      type: String,
      trim: true,
      default: '',
    },
    blockOrBuilding: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyType: {
      type: String,
      enum: ['GENERAL', 'MEDICAL', 'FIRE', 'SECURITY'],
      default: 'GENERAL',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    notifiedNeighborIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    callDispatchSummary: {
      attempted: { type: Number, default: 0 },
      succeeded: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
      provider: { type: String, default: 'msg91' },
      skipped: { type: Boolean, default: false },
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedByName: {
      type: String,
      trim: true,
      default: '',
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedByName: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

sosAlertSchema.index({ orgId: 1, status: 1, createdAt: -1 });
sosAlertSchema.index({ orgId: 1, triggeredBy: 1, createdAt: -1 });

export default mongoose.model('SosAlert', sosAlertSchema);
