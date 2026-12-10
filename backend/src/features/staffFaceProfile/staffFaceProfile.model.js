import mongoose from 'mongoose';

const encryptedEmbeddingSchema = new mongoose.Schema(
  {
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
    cipherText: { type: String, required: true },
    keyVersion: { type: Number, default: 1 },
    detScore: { type: Number, default: 0 },
    blurVariance: { type: Number, default: 0 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const consentSchema = new mongoose.Schema(
  {
    given: { type: Boolean, required: true, validate: [(v) => v === true, 'Explicit consent is required.'] },
    timestamp: { type: Date, required: true },
    policyVersion: { type: String, required: true, trim: true },
    method: {
      type: String,
      required: true,
      enum: ['ADMIN_ASSISTED_IN_APP', 'STAFF_SELF_ENROLL'],
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { _id: false }
);

const staffFaceProfileSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization ID is required'],
      index: true,
    },
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Technician',
      required: [true, 'Technician ID is required'],
    },
    encryptedEmbeddings: {
      type: [encryptedEmbeddingSchema],
      validate: [(arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 3, 'Between 1 and 3 embeddings are allowed.'],
    },
    modelVersion: {
      type: String,
      required: true,
      trim: true,
      default: 'sface-2021dec-v1',
    },
    status: {
      type: String,
      enum: ['Active', 'Revoked'],
      default: 'Active',
    },
    consent: {
      type: consentSchema,
      required: true,
    },
    enrolledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    enrolledAt: {
      type: Date,
      default: Date.now,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

staffFaceProfileSchema.index({ orgId: 1, technicianId: 1 }, { unique: true });
staffFaceProfileSchema.index({ orgId: 1, status: 1, modelVersion: 1 });

export default mongoose.model('StaffFaceProfile', staffFaceProfileSchema);
