import mongoose from 'mongoose';
import SosAlert from './sosAlert.model.js';

export class SosAlertRepository {
  async create(alertData, session = null) {
    const doc = new SosAlert(alertData);
    await doc.save({ session });
    return doc.toObject();
  }

  async findById(id, orgId, session = null) {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const query = SosAlert.findOne({ _id: id, orgId });
    if (session) query.session(session);
    return await query.lean();
  }

  async findRecentActiveByUser(orgId, userId, sinceDate) {
    return await SosAlert.findOne({
      orgId,
      triggeredBy: userId,
      status: { $in: ['ACTIVE', 'ACKNOWLEDGED'] },
      createdAt: { $gte: sinceDate },
    })
      .sort({ createdAt: -1 })
      .lean();
  }

  async findActiveByOrg(orgId) {
    return await SosAlert.find({
      orgId,
      status: { $in: ['ACTIVE', 'ACKNOWLEDGED'] },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
  }

  async findActiveForResident(orgId, userId) {
    return await SosAlert.find({
      orgId,
      status: { $in: ['ACTIVE', 'ACKNOWLEDGED'] },
      $or: [{ triggeredBy: userId }, { notifiedNeighborIds: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
  }

  async updateById(id, orgId, updateData, session = null) {
    const options = { new: true, runValidators: true };
    if (session) options.session = session;
    return await SosAlert.findOneAndUpdate({ _id: id, orgId }, { $set: updateData }, options).lean();
  }

  /**
   * Paginated list of SOS alerts using Mongoose $facet aggregation.
   */
  async findPaginated(orgId, { page = 1, limit = 20, status, scopeUserId } = {}) {
    const match = { orgId: new mongoose.Types.ObjectId(orgId) };
    if (status) match.status = status;
    if (scopeUserId) {
      const uid = new mongoose.Types.ObjectId(scopeUserId);
      match.$or = [{ triggeredBy: uid }, { notifiedNeighborIds: uid }];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [result] = await SosAlert.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limitNum }],
          totalCount: [{ $count: 'count' }],
        },
      },
    ]);

    const data = result?.data || [];
    const totalRecords = result?.totalCount?.[0]?.count || 0;
    return {
      data,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.max(1, Math.ceil(totalRecords / limitNum)),
        totalRecords,
        limit: limitNum,
      },
    };
  }
}

export default new SosAlertRepository();
