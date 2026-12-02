import mongoose from 'mongoose';
import StaffFaceProfile from './staffFaceProfile.model.js';

class StaffFaceProfileRepository {
  async findByTechnicianId(orgId, technicianId, session = null) {
    return StaffFaceProfile.findOne({
      orgId: new mongoose.Types.ObjectId(orgId),
      technicianId: new mongoose.Types.ObjectId(technicianId),
    }).session(session);
  }

  async findActiveByOrg(orgId, modelVersion) {
    const query = {
      orgId: new mongoose.Types.ObjectId(orgId),
      status: 'Active',
    };
    if (modelVersion) {
      query.modelVersion = modelVersion;
    }
    return StaffFaceProfile.find(query)
      .select('technicianId encryptedEmbeddings modelVersion')
      .lean();
  }

  async upsertProfile(orgId, technicianId, data, session = null) {
    return StaffFaceProfile.findOneAndUpdate(
      {
        orgId: new mongoose.Types.ObjectId(orgId),
        technicianId: new mongoose.Types.ObjectId(technicianId),
      },
      { $set: data },
      { upsert: true, new: true, runValidators: true, session }
    );
  }

  async deleteByTechnicianId(orgId, technicianId, session = null) {
    return StaffFaceProfile.findOneAndDelete({
      orgId: new mongoose.Types.ObjectId(orgId),
      technicianId: new mongoose.Types.ObjectId(technicianId),
    }).session(session);
  }
}

export default new StaffFaceProfileRepository();
