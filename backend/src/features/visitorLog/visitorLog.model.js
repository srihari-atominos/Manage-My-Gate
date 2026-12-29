import mongoose from 'mongoose';

const visitorLogSchema = new mongoose.Schema(
  {
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    passId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitorPass',
      index: true,
    },
    guardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    gateName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    residentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    batchId: {
      type: String,
      trim: true,
      maxlength: 64,
      index: true,
    },
    villaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      default: null,
      index: true,
    },
    resolvedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    entryType: {
      type: String,
      enum: ['PRE_APPROVED', 'WALK_IN'],
      required: true,
    },
    logStatus: {
      type: String,
      enum: ['PENDING', 'INSIDE', 'COMPLETED', 'REJECTED', 'LEFT_AT_GATE'],
      required: true,
      index: true,
    },
    snapshot: {
      visitorName: {
        type: String,
        trim: true,
      },
      phone: {
        type: String,
        trim: true,
      },
      idProofType: {
        type: String,
        trim: true,
      },
      idProofNumber: {
        type: String,
        trim: true,
      },
      vehicleNumber: {
        type: String,
        trim: true,
      },
      vehicleType: {
        type: String,
        trim: true,
      },
      purpose: {
        type: String,
        trim: true,
      },
      photoUrl: {
        type: String,
        trim: true,
      },
    },
    // What a walk-in's pass type adds to the snapshot. Missing on walk-ins from older apps.
    walkIn: {
      passType: { type: String, enum: ['GUEST', 'GROUP', 'CAB', 'DELIVERY', 'SERVICE'] },
      visitDate: { type: String, trim: true, maxlength: 10 },
      peopleCount: { type: Number, min: 2 },
      provider: { type: String, trim: true, maxlength: 60 },
      dropOff: { type: String, enum: ['DOORSTEP', 'LEAVE_AT_GATE'] },
      orderNumber: { type: String, trim: true, maxlength: 60 },
      serviceCategory: { type: String, trim: true, maxlength: 60 },
      agencyName: { type: String, trim: true, maxlength: 100 },
      // Service staff, and guests with an entry mode: approval creates a pass that works until then.
      validUntil: { type: Date },
      entryMode: { type: String, enum: ['SINGLE', 'MULTIPLE'] },
      agencyPhone: { type: String, trim: true, maxlength: 20 },
      aadhaarFrontId: { type: mongoose.Schema.Types.ObjectId, ref: 'WalkInIdCard' },
      aadhaarBackId: { type: mongoose.Schema.Types.ObjectId, ref: 'WalkInIdCard' },
    },
    // When the guard last asked the host again. Missing when they were asked once.
    lastAskedAt: {
      type: Date,
    },
    checkInTime: {
      type: Date,
    },
    // Set by the guard app per check-in; a resend (offline queue) returns the existing log.
    clientRequestId: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    // The guard verified this entry against the phone's saved pass list while the gate was offline.
    recordedOffline: {
      type: Boolean,
      default: false,
    },
    // Why the server would have refused this entry had it been online (e.g. pass revoked meanwhile).
    // The visitor was already let in, so the entry is kept and flagged for the admins instead.
    offlineConflict: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    checkOutTime: {
      type: Date,
    },
    // When the overstay alert went out, so it is sent only once.
    overstayAlertedAt: {
      type: Date,
      default: null,
    },
    actionHistory: [
      {
        action: { type: String, enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'CHECKED_IN', 'CHECKED_OUT', 'LEFT_AT_GATE', 'ASKED_AGAIN'], required: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        gateName: { type: String, trim: true, maxlength: 120 },
        reason: { type: String, trim: true, maxlength: 500 },
        occurredAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

visitorLogSchema.index(
  { orgId: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } }, name: 'idx_visitor_log_client_request_unique' }
);

// TTL Index: Automatically purge visitor logs older than 30 days (2,592,000 seconds)
visitorLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60, name: 'visitor_log_30_day_ttl' }
);

export const VisitorLog = mongoose.model('VisitorLog', visitorLogSchema);
export default VisitorLog;
