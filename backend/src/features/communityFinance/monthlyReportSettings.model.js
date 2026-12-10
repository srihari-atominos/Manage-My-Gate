import mongoose from 'mongoose';

// What the automatic monthly report contains and who receives it, per community.
const schema = new mongoose.Schema(
  {
    orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    enabled: { type: Boolean, default: true },
    // ALL_ADMINS: every community admin. SELECTED: only the chosen admins plus extra emails.
    recipientMode: { type: String, enum: ['ALL_ADMINS', 'SELECTED'], default: 'ALL_ADMINS' },
    recipientUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    extraEmails: [{ type: String, lowercase: true, trim: true }],
    formats: { type: [{ type: String, enum: ['pdf', 'xlsx'] }], default: ['pdf'] },
    include: {
      summary: { type: Boolean, default: true }, // collected / spent / left over / still to collect
      topDefaulters: { type: Boolean, default: true }, // five homes owing the most, in the email
      outstandingDues: { type: Boolean, default: true }, // full "who owes" list inside the PDF / Excel
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.models.MonthlyReportSettings || mongoose.model('MonthlyReportSettings', schema);
