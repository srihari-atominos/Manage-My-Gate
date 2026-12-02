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
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const visitorFaceProfileSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    visitorPassId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitorPass',
      required: true,
    },
    encryptedEmbeddings: {
      type: [encryptedEmbeddingSchema],
      validate: [(arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 2, 'Between 1 and 2 embeddings are allowed per pass.'],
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
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

visitorFaceProfileSchema.index({ orgId: 1, visitorPassId: 1 }, { unique: true });
visitorFaceProfileSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('VisitorFaceProfile', visitorFaceProfileSchema);
