import mongoose from 'mongoose';
import Complaint from './complaint.model.js';
import HttpError from '../../utils/httpError.utils.js';
import { PRIVATE_CATEGORIES, MATCH_THRESHOLD, similarityScore, clusterComplaints } from './complaint.similarity.js';

const FINISHED = ['Work Completed', 'Waiting For Resident Confirmation', 'Completed', 'Closed', 'Rejected', 'Cancelled'];
const LOOKBACK_DAYS = 14;
const openSince = () => ({ status: { $nin: FINISHED }, createdAt: { $gte: new Date(Date.now() - LOOKBACK_DAYS * 86400000) } });

class ComplaintClusterService {
  /** Open complaints by other residents that look like the one being typed. No names or unit numbers. */
  async findSimilar(orgId, userId, { title, category }) {
    if (!title || !category || PRIVATE_CATEGORIES.includes(category)) return [];
    const candidates = await Complaint.find({ orgId, category, residentId: { $ne: userId }, ...openSince() })
      .select('title category status meToo createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return candidates
      .map((c) => ({ c, score: similarityScore(title, c.title) }))
      .filter((m) => m.score >= MATCH_THRESHOLD)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ c }) => ({
        id: String(c._id),
        title: c.title,
        status: c.status,
        createdAt: c.createdAt,
        affectedCount: 1 + (c.meToo?.length || 0),
        joined: (c.meToo || []).some((m) => String(m.userId) === String(userId)),
      }));
  }

  async addMeToo(id, orgId, userId) {
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Complaint not found');
    const shareable = { _id: id, orgId, category: { $nin: PRIVATE_CATEGORIES }, status: { $nin: FINISHED } };
    // The filter makes a repeated tap a no-op, so one person is only counted once.
    await Complaint.updateOne(
      { ...shareable, residentId: { $ne: userId }, 'meToo.userId': { $ne: userId } },
      { $push: { meToo: { userId, at: new Date() } } }
    );
    const complaint = await Complaint.findOne(shareable).select('meToo residentId').lean();
    if (!complaint) throw new HttpError(404, 'Complaint not found');
    return { affectedCount: 1 + (complaint.meToo?.length || 0), joined: String(complaint.residentId) !== String(userId) };
  }

  async getClusters(orgId) {
    const open = await Complaint.find({ orgId, ...openSince() })
      .select('title category status complaintNumber residentId meToo createdAt')
      .sort({ createdAt: 1 })
      .limit(500)
      .lean();
    return clusterComplaints(open);
  }
}

export default new ComplaintClusterService();
