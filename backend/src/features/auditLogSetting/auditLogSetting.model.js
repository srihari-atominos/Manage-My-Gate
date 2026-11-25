import mongoose from 'mongoose';

const auditLogSettingSchema = new mongoose.Schema(
  {
    retentionDays: {
      type: Number,
      required: true,
      default: 30,
      min: 1,
      max: 3650,
    },
    autoDeleteEnabled: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

export const AuditLogSetting = mongoose.model('AuditLogSetting', auditLogSettingSchema);
export default AuditLogSetting;
