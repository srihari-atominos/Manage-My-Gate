import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    action: {
      type: String,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Map,
      of: mongoose.Schema.Types.Mixed,
      required: false,
    },
    ipAddress: {
      type: String,
      required: false,
      default: 'System Event',
    },
  },
  {
    timestamps: true,
  }
);

auditLogSchema.index({ targetId: 1, createdAt: -1 });

// TTL Index: Automatically purge audit logs older than 30 days (2,592,000 seconds)
auditLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60, name: 'audit_log_30_day_ttl' }
);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
