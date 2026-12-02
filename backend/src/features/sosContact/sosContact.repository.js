import SosContact from './sosContact.model.js';

export class SosContactRepository {
  /**
   * Find the SOS neighbor contact configuration for a user in an organization.
   */
  async findByUser(orgId, userId, session = null) {
    const query = SosContact.findOne({ orgId, userId })
      .populate('entries.targetVillaId', 'unitNumber blockOrBuilding floor residents')
      .populate('entries.memberIds', 'name phone avatar')
      .populate('primaryNeighborUserId', 'name phone avatar');
    if (session) query.session(session);
    return await query.lean();
  }

  /**
   * Upsert the SOS neighbor contact configuration for a user in an organization.
   */
  async upsertByUser(
    orgId,
    userId,
    villaId,
    entries,
    { primaryCallPreference = 'SECURITY', primaryNeighborUserId = null } = {},
    session = null
  ) {
    const options = {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    };
    if (session) options.session = session;

    return await SosContact.findOneAndUpdate(
      { orgId, userId },
      {
        $set: {
          villaId: villaId || null,
          entries,
          primaryCallPreference: primaryCallPreference === 'NEIGHBOR' ? 'NEIGHBOR' : 'SECURITY',
          primaryNeighborUserId: primaryNeighborUserId || null,
        },
      },
      options
    )
      .populate('entries.targetVillaId', 'unitNumber blockOrBuilding floor residents')
      .populate('entries.memberIds', 'name phone avatar')
      .populate('primaryNeighborUserId', 'name phone avatar')
      .lean();
  }
}

export default new SosContactRepository();
