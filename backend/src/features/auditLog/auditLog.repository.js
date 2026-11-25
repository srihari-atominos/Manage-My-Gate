import mongoose from 'mongoose';
import AuditLog from './auditLog.model.js';
import HttpError from '../../utils/httpError.utils.js';

export class AuditLogRepository {
  /**
   * Creates an audit log record
   */
  async create(logData) {
    const log = new AuditLog(logData);
    return await log.save();
  }

  /**
   * Retrieves paginated audit logs with populated actor username/email in a single query.
   * Strictly enforces a 30-day (1-month) maximum retention cutoff on read queries.
   */
  async findAllPaginated(orgId, page = 1, limit = 10, options = {}) {
    const isPlatform = options.isPlatformAdmin === true;
    if (!orgId || !mongoose.Types.ObjectId.isValid(orgId)) {
      if (!isPlatform) {
        return {
          logs: [],
          data: [],
          total: 0,
          page,
          limit,
          totalPages: 0,
        };
      }
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);
    const skip = (safePage - 1) * safeLimit;

    // Dynamic retention boundary (defaults to 30 days if not specified in options)
    const retentionDays = Number(options.retentionDays) > 0 ? Number(options.retentionDays) : 30;
    const dynamicCutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const matchQuery = {};
    if (orgId && mongoose.Types.ObjectId.isValid(orgId)) {
      matchQuery.targetId = new mongoose.Types.ObjectId(orgId);
    }

    // Date range validation if options are passed
    if (options.startDate || options.endDate) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;

      if (options.startDate) {
        if (!dateRegex.test(options.startDate) || isNaN(Date.parse(options.startDate))) {
          throw new HttpError(400, 'Invalid startDate format. Use YYYY-MM-DD or ISO 8601.');
        }
      }

      if (options.endDate) {
        if (!dateRegex.test(options.endDate) || isNaN(Date.parse(options.endDate))) {
          throw new HttpError(400, 'Invalid endDate format. Use YYYY-MM-DD or ISO 8601.');
        }
      }

      if (options.startDate && options.endDate) {
        const start = new Date(options.startDate);
        const end = new Date(options.endDate);
        if (start > end) {
          throw new HttpError(400, 'startDate cannot be after endDate.');
        }
        const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays > 365) {
          throw new HttpError(400, 'Date range cannot exceed 365 days.');
        }
      }
    }

    // Determine effective lower bound (never query older than active retention days)
    let effectiveStart = dynamicCutoff;
    if (options.startDate) {
      const requestedStart = new Date(options.startDate);
      effectiveStart = requestedStart > dynamicCutoff ? requestedStart : dynamicCutoff;
    }

    matchQuery.createdAt = { $gte: effectiveStart };

    if (options.endDate) {
      const requestedEnd = new Date(options.endDate);
      // If time not specified, include until end of the day
      if (options.endDate.length === 10) {
        requestedEnd.setHours(23, 59, 59, 999);
      }
      matchQuery.createdAt.$lte = requestedEnd;
    }

    const result = await AuditLog.aggregate([
      {
        $match: matchQuery,
      },
      {
        $lookup: {
          from: 'users',
          localField: 'actorId',
          foreignField: '_id',
          as: 'actor',
        },
      },
      {
        $unwind: {
          path: '$actor',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'organizations',
          localField: 'targetId',
          foreignField: '_id',
          as: 'targetOrg',
        },
      },
      {
        $unwind: {
          path: '$targetOrg',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $sort: { createdAt: -1, _id: -1 },
      },
      {
        $facet: {
          metadata: [{ $count: 'total' }],
          data: [
            { $skip: skip },
            { $limit: safeLimit },
            {
              $project: {
                _id: 1,
                action: 1,
                targetId: 1,
                metadata: 1,
                ipAddress: 1,
                createdAt: 1,
                updatedAt: 1,
                'actor._id': 1,
                'actor.username': 1,
                'actor.email': 1,
                'targetOrg._id': 1,
                'targetOrg.name': 1,
                'targetOrg.organizationType': 1,
              },
            },
          ],
        },
      },
    ]);

    const total = result[0]?.metadata[0]?.total || 0;
    const data = result[0]?.data || [];

    return {
      logs: data,
      data,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  /**
   * Instantly and physically purges any audit logs older than the specified cutoff (defaults to 30 days ago).
   */
  async purgeExpiredLogs(cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    return await AuditLog.deleteMany({ createdAt: { $lt: cutoffDate } });
  }

  /**
   * Ensures MongoDB TTL index exists on createdAt expiring at 30 days (2,592,000 seconds).
   */
  async ensureTTLIndex() {
    try {
      await AuditLog.collection.createIndex(
        { createdAt: 1 },
        { expireAfterSeconds: 30 * 24 * 60 * 60, name: 'audit_log_30_day_ttl', background: true }
      );
    } catch {
      // Ignore if index already exists or is building
    }
  }
}

export default new AuditLogRepository();
