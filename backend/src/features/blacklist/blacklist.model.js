import mongoose, { Schema } from 'mongoose';

const blacklistSchema = new Schema(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    phone: {
      type: String,
      trim: true
    },
    idProofNumber: {
      type: String,
      trim: true,
      uppercase: true,
      index: true
    },
    plate: {
      type: String,
      trim: true,
      uppercase: true,
      index: true
    },
    reason: {
      type: String,
      required: true,
      trim: true
    },
    // Photo of the blocked person so guards can recognise them. It is an uploaded visitor photo
    // (/uploads/visitors/vis-<hex>.<ext>), never an arbitrary URL.
    photoUrl: {
      type: String,
      trim: true
    },
    // Encrypted face embedding of photoUrl, used only to WARN guards about a look-alike. Never auto-blocks.
    faceEmbedding: {
      type: Schema.Types.Mixed,
      select: false
    },
    createdById: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

export const Blacklist = mongoose.model('Blacklist', blacklistSchema);
export default Blacklist;
