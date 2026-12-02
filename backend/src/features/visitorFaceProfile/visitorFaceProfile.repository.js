import mongoose from 'mongoose';
import VisitorFaceProfile from './visitorFaceProfile.model.js';

class VisitorFaceProfileRepository {
  async findByPassId(orgId, visitorPassId, session = null) {
    return VisitorFaceProfile.findOne({
      orgId: new mongoose.Types.ObjectId(orgId),
      visitorPassId: new mongoose.Types.ObjectId(visitorPassId),
    }).session(session);
  }

  async findActiveByOrg(orgId) {
    return VisitorFaceProfile.find({
      orgId: new mongoose.Types.ObjectId(orgId),
      status: 'Active',
      expiresAt: { $gt: new Date() },
    }).lean();
  }

  async upsertProfile(orgId, visitorPassId, data, session = null) {
    return VisitorFaceProfile.findOneAndUpdate(
      {
        orgId: new mongoose.Types.ObjectId(orgId),
        visitorPassId: new mongoose.Types.ObjectId(visitorPassId),
      },
      { $set: data },
      { upsert: true, new: true, runValidators: true, session }
    );
  }

  async deleteByPassId(orgId, visitorPassId, session = null) {
    return VisitorFaceProfile.findOneAndDelete({
      orgId: new mongoose.Types.ObjectId(orgId),
      visitorPassId: new mongoose.Types.ObjectId(visitorPassId),
    }).session(session);
  }
}

export default new VisitorFaceProfileRepository();
