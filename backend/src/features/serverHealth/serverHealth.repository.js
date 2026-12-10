import ServerHealthSnapshot from './serverHealth.model.js';

class ServerHealthRepository {
  async saveSnapshot(data, session = null) {
    const doc = new ServerHealthSnapshot(data);
    return session ? doc.save({ session }) : doc.save();
  }

  async getRecentSnapshots(days = 14) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return ServerHealthSnapshot.find({ createdAt: { $gte: since } })
      .sort({ createdAt: 1 })
      .lean();
  }
}

export default new ServerHealthRepository();
