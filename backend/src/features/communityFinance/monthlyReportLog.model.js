import mongoose from 'mongoose';

// One row per community per month. The unique index is the guard against sending the report twice
// (server restart on the 1st, two instances running the cron, a manual re-run).
const monthlyReportLogSchema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    month: { type: String, required: true }, // YYYY-MM of the month being reported
    sentAt: { type: Date, default: null },
    recipients: { type: Number, default: 0 },
    status: { type: String, enum: ['SENDING', 'SENT', 'FAILED'], default: 'SENDING' },
    error: { type: String, default: null },
  },
  { timestamps: true }
);
monthlyReportLogSchema.index({ orgId: 1, month: 1 }, { unique: true });

export default mongoose.models.MonthlyFinanceReportLog || mongoose.model('MonthlyFinanceReportLog', monthlyReportLogSchema);
