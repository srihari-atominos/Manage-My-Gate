import VisitorPass from './visitorPass.model.js';
import mongoose from 'mongoose';
import HttpError from '../../utils/httpError.utils.js';

export class VisitorPassRepository {
  /**
   * Create a new VisitorPass.
   * @param {Object} passData - The data to create the pass.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The created pass document.
   */
  async create(passData, session) {
    const pass = new VisitorPass(passData);
    return await pass.save(session ? { session } : undefined);
  }

  /**
   * Find a VisitorPass by its ID.
   * @param {string} id - The ID of the pass.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object|null>} The pass document, or null if not found.
   */
  async findById(id, orgId = null, session = null) {
    let resolvedOrgId = orgId;
    let resolvedSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || (orgId.id && orgId.client) || orgId?.inTransaction)) {
      resolvedSession = orgId;
      resolvedOrgId = null;
    }
    if (!resolvedOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const query = { _id: id, orgId: resolvedOrgId };
    return await VisitorPass.findOne(query).session(resolvedSession || null);
  }

  /**
   * Find a VisitorPass by unique client reference (idempotency key).
   * @param {string} orgId
   * @param {string} createdById
   * @param {string} clientReference
   * @param {import('mongoose').ClientSession} [session]
   * @returns {Promise<Object|null>}
   */
  async findByClientReference(orgId, createdById, clientReference, session = null) {
    if (!orgId || !createdById || !clientReference) return null;
    return await VisitorPass.findOne({ orgId, createdById, clientReference }).session(session || null);
  }

  /**
   * Find a VisitorPass with the unit and host resolved, for screens that show who is visiting whom.
   * @param {string} id - The ID of the pass.
   * @param {string} orgId - The organization ID.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object|null>} The pass document, or null if not found.
   */
  async findByIdWithParties(id, orgId = null, session = null) {
    let resolvedOrgId = orgId;
    let resolvedSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || (orgId.id && orgId.client) || orgId?.inTransaction)) {
      resolvedSession = orgId;
      resolvedOrgId = null;
    }
    if (!resolvedOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const query = { _id: id, orgId: resolvedOrgId };
    return await VisitorPass.findOne(query)
      .populate('villaId', 'unitNumber blockOrBuilding')
      .populate('createdById', 'name')
      .populate('targetDestinations.villaId', 'unitNumber blockOrBuilding')
      .populate('targetDestinations.residentId', 'name')
      .session(resolvedSession || null);
  }

  /**
   * Update the status of a VisitorPass.
   * @param {string} id - The ID of the pass.
   * @param {string} status - The new status value (PENDING, ACTIVE, REVOKED, EXPIRED).
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object|null>} The updated pass document.
   */
  async updateStatus(id, orgId = null, status, session = null, currentStatusCondition = null, historyItem = null) {
    let resolvedOrgId = orgId;
    let resolvedStatus = status;
    let resolvedSession = session;
    if (typeof orgId === 'string' && ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'].includes(orgId)) {
      resolvedStatus = orgId;
      resolvedOrgId = null;
      resolvedSession = status;
    }
    const query = { _id: id };
    if (resolvedOrgId) query.orgId = resolvedOrgId;
    if (currentStatusCondition) query.status = currentStatusCondition;
    return await VisitorPass.findOneAndUpdate(
      query,
      { $set: { status: resolvedStatus }, ...(historyItem ? { $push: { statusHistory: historyItem } } : {}) },
      { returnDocument: 'after', runValidators: true, ...(resolvedSession ? { session: resolvedSession } : {}) }
    );
  }

  /**
   * Update VisitorPass properties.
   * @param {string} id - The ID of the pass.
   * @param {string} orgId - The organization ID.
   * @param {Object} updateData - The update parameters.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object|null>} The updated pass document.
   */
  async update(id, orgId = null, updateData, session = null) {
    let resolvedOrgId = orgId;
    let resolvedUpdate = updateData;
    let resolvedSession = session;
    if (orgId && (orgId.$set || orgId.$push || orgId.$unset || !updateData)) {
      resolvedUpdate = orgId;
      resolvedOrgId = null;
      resolvedSession = updateData;
    }
    if (!resolvedOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    const query = { _id: id, orgId: resolvedOrgId };
    return await VisitorPass.findOneAndUpdate(
      query,
      resolvedUpdate,
      { returnDocument: 'after', runValidators: true, ...(resolvedSession ? { session: resolvedSession } : {}) }
    );
  }

  /**
   * Marks PENDING/ACTIVE passes whose validity has ended as EXPIRED, recording the transition.
   * @param {string} orgId - The organization ID.
   * @param {Date} [now] - The reference instant.
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<Object>} The update result.
   */
  async expireEndedPasses(orgId, now = new Date(), session = null) {
    return VisitorPass.updateMany(
      {
        orgId: new mongoose.Types.ObjectId(orgId),
        status: { $in: ['PENDING', 'ACTIVE'] },
        'validity.endDate': { $lt: now },
      },
      [
        {
          // $status still refers to the pre-update value inside this stage.
          $set: {
            statusHistory: {
              $concatArrays: [
                { $ifNull: ['$statusHistory', []] },
                [{ fromStatus: '$status', toStatus: 'EXPIRED', reason: 'Validity period ended', occurredAt: now }],
              ],
            },
            status: 'EXPIRED',
          },
        },
      ],
      { updatePipeline: true, ...(session ? { session } : {}) }
    );
  }

  /** Atomically consumes one pass use, preventing replayed QR scans from admitting twice. */
  async consumeForEntry(id, orgId = null, session = null) {
    let resolvedOrgId = orgId;
    let resolvedSession = session;
    if (orgId && (orgId.constructor?.name === 'ClientSession' || (orgId.id && orgId.client) || orgId?.inTransaction)) {
      resolvedSession = orgId;
      resolvedOrgId = null;
    }
    if (!resolvedOrgId) {
      throw new HttpError(400, 'orgId is required');
    }
    return VisitorPass.findOneAndUpdate(
      { _id: id, orgId: resolvedOrgId, status: { $in: ['PENDING', 'ACTIVE'] },
        $expr: {
          $lt: [
            { $ifNull: ['$usageLimit.currentUses', 0] },
            { $ifNull: ['$usageLimit.maxUses', 1] },
          ],
        },
      },
      [
        {
          $set: {
            status: { $cond: [{ $eq: ['$status', 'PENDING'] }, 'ACTIVE', '$status'] },
            'usageLimit.currentUses': { $add: [{ $ifNull: ['$usageLimit.currentUses', 0] }, 1] },
          },
        },
      ],
      // Mongoose 9 rejects pipeline (array) updates unless explicitly opted in.
      { returnDocument: 'after', updatePipeline: true, ...(resolvedSession ? { session: resolvedSession } : {}) }
    );
  }

  /**
   * Paginated aggregation to retrieve passes in an organization with multi-filtering and deep lookups.
   * @param {string} orgId - The organization ID.
   * @param {Object} [options={}] - Query options (skip, limit, statuses, search, villaId, scope).
   * @param {import('mongoose').ClientSession} [session] - Optional Mongoose session.
   * @returns {Promise<{ data: Object[], totalRecords: number }>} Paginated list of passes and total count.
   */
  async findActivePassesByOrg(orgId, options = {}, session = null) {
    const opts =
      typeof options === 'object' && !Array.isArray(options)
        ? options
        : {
            skip: arguments[1] || 0,
            limit: arguments[2] || 10,
            statuses: arguments[3] || ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'],
          };

    const {
      skip = 0,
      limit = 10,
      statuses = ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'],
      search,
      villaId,
      villaIds,
      scope,
      purpose,
      createdById,
    } = opts;

    const matchStage = {
      orgId: new mongoose.Types.ObjectId(orgId),
    };

    const andConditions = [];

    if (statuses && statuses.length > 0) {
      matchStage.status = { $in: statuses };
    }

    if (createdById && mongoose.Types.ObjectId.isValid(createdById)) {
      const actorObjId = new mongoose.Types.ObjectId(createdById);
      andConditions.push({
        $or: [
          { createdById: actorObjId },
          { 'targetDestinations.residentId': actorObjId },
        ],
      });
    }

    // The three kinds an admin picks from when making a pass.
    const forCommunity = { $or: [{ villaId: null }, { passType: 'ADMIN_GUEST' }] };
    if (purpose === 'OUTSIDE') {
      andConditions.push({ passType: { $in: ['CAB', 'DELIVERY', 'SERVICE'] } });
    } else if (purpose === 'COMMUNITY') {
      andConditions.push({ passType: { $in: ['GUEST', 'ADMIN_GUEST'] } }, forCommunity);
    } else if (purpose === 'RESIDENT') {
      andConditions.push({ passType: 'GUEST', villaId: { $ne: null } });
    }

    if (scope === 'COMMUNITY') {
      andConditions.push({
        $or: [
          { villaId: { $exists: false } },
          { villaId: null },
          { passType: 'ADMIN_GUEST' },
        ],
      });
    } else if (Array.isArray(villaIds) && villaIds.length > 0) {
      const validIds = villaIds
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      if (validIds.length > 0) {
        andConditions.push({
          $or: [
            { villaId: { $in: validIds } },
            { 'targetDestinations.villaId': { $in: validIds } },
          ],
        });
      }
    } else if (villaId && mongoose.Types.ObjectId.isValid(villaId)) {
      const vObjId = new mongoose.Types.ObjectId(villaId);
      andConditions.push({
        $or: [
          { villaId: vObjId },
          { 'targetDestinations.villaId': vObjId },
        ],
      });
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      andConditions.push({
        $or: [
          { 'visitorDetails.name': searchRegex },
          { 'visitorDetails.phone': searchRegex },
          { 'vehicleDetails.number': searchRegex },
          { 'targetDestinations.villaLabel': searchRegex },
          { 'targetDestinations.residentName': searchRegex },
          { purpose: searchRegex },
        ],
      });
    }

    if (andConditions.length === 1) {
      Object.assign(matchStage, andConditions[0]);
    } else if (andConditions.length > 1) {
      matchStage.$and = andConditions;
    }

    const pipeline = [
      { $match: matchStage },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: 'villas',
          localField: 'villaId',
          foreignField: '_id',
          as: 'villaId',
        },
      },
      {
        $unwind: {
          path: '$villaId',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'createdById',
          foreignField: '_id',
          pipeline: [
            {
              $project: {
                name: 1,
                firstName: 1,
                lastName: 1,
                email: 1,
                phone: 1,
                role: 1,
              },
            },
          ],
          as: 'createdById',
        },
      },
      {
        $unwind: {
          path: '$createdById',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $facet: {
          metadata: [{ $count: 'totalRecords' }],
          data: [
            { $skip: skip },
            { $limit: limit },
          ],
        },
      },
    ];

    const result = await VisitorPass.aggregate(pipeline).session(session || null);
    const data = result[0]?.data || [];
    const totalRecords = result[0]?.metadata[0]?.totalRecords || 0;
    return { data, totalRecords };
  }
}

export default new VisitorPassRepository();

