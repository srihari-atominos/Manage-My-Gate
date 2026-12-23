import mongoose from 'mongoose';
import noticeRepository from './noticeBoard.repository.js';
import noticeEvents from './noticeBoard.events.js';
import HttpError from '../../utils/httpError.utils.js';
import audienceService from '../audience/audience.service.js';
import noticeVersionService from '../noticeVersion/noticeVersion.service.js';
import auditLogService from '../auditLog/auditLog.services.js';
import { deleteUploadedFiles, purgeOlderFilesInDir } from '../../utils/uploadCleanup.utils.js';

const toBoolean = (value, defaultValue = false) => {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return Boolean(value);
};

export class NoticeBoardService {
  /**
   * Retrieves a notice by ID.
   */
  async getNoticeById(id, session = null, userId = null, orgId = null, currentUser = null) {
    const notice = await noticeRepository.findById(id, orgId, session);
    if (!notice) {
      throw new HttpError(404, `Notice with ID ${id} not found.`);
    }

    if (orgId && notice.orgId.toString() !== orgId.toString()) {
      throw new HttpError(403, 'Forbidden. Notice belongs to another community.');
    }

    // Automatically check expiry if it is Published but current time is past expiryDate
    if (notice.status === 'Published' && notice.expiryDate <= new Date()) {
      notice.status = 'Expired';
      await notice.save({ session });
    }

    // Audience eligibility verification (Community Admin and Super Admin always have access)
    const adminRoleNames = [
      'Community Admin',
      'Admin',
      'Super Admin',
      'Platform Super Admin',
      'SuperAdmin',
      'Facility Manager',
      'Manager',
    ];
    const cleanRole = (r) => (r || '').trim().toLowerCase().replace(/[_-]/g, ' ');

    let isCallerAdmin = false;

    const userObj = currentUser || (typeof userId === 'object' && userId !== null ? userId : null);
    if (userObj) {
      const callerRole = cleanRole(userObj.role);
      const callerRoles = Array.isArray(userObj.roles) ? userObj.roles.map(cleanRole) : [];
      isCallerAdmin =
        userObj.isPlatform === true ||
        adminRoleNames.some(
          (ar) => cleanRole(ar) === callerRole || callerRole.includes('admin') || callerRole.includes('super')
        ) ||
        callerRoles.some((r) =>
          adminRoleNames.some((ar) => cleanRole(ar) === r || r.includes('admin') || r.includes('super'))
        );
    } else if (typeof currentUser === 'string') {
      const callerRole = cleanRole(currentUser);
      isCallerAdmin = adminRoleNames.some(
        (ar) => cleanRole(ar) === callerRole || callerRole.includes('admin') || callerRole.includes('super')
      );
    }

    const resolvedUserIdStr =
      typeof userId === 'object' && userId !== null
        ? (userId._id || userId.id || userId.userId)?.toString()
        : userId
        ? userId.toString()
        : userObj
        ? (userObj._id || userObj.id || userObj.userId)?.toString()
        : null;

    // Check if the caller is the author of this notice
    const isNoticeAuthor = Boolean(
      resolvedUserIdStr && notice.createdBy && notice.createdBy.toString() === resolvedUserIdStr
    );

    // If not determined via currentUser object, check live OrgMembership in database
    if (!isCallerAdmin && resolvedUserIdStr && mongoose.isValidObjectId(resolvedUserIdStr)) {
      try {
        const OrgMembership = mongoose.model('OrgMembership');
        const filter = { userId: resolvedUserIdStr, status: 'Active' };
        const activeOrgId = orgId || notice.orgId;
        if (activeOrgId) {
          filter.orgId = activeOrgId;
        }
        const memberships = await OrgMembership.find(filter)
          .populate('roleId')
          .populate('roleIds')
          .lean();

        for (const m of memberships) {
          const names = [
            m.roleId?.name,
            ...(Array.isArray(m.roleIds) ? m.roleIds.map((r) => r?.name) : []),
          ].filter(Boolean);

          if (
            names.some(
              (n) =>
                adminRoleNames.some((ar) => cleanRole(ar) === cleanRole(n)) ||
                cleanRole(n).includes('admin') ||
                cleanRole(n).includes('super')
            )
          ) {
            isCallerAdmin = true;
            break;
          }
        }
      } catch (err) {
        // Fallback check on User model if OrgMembership lookup fails
        try {
          const User = mongoose.model('User');
          const u = await User.findById(resolvedUserIdStr).select('role roles isPlatform').lean();
          if (u) {
            const callerRole = cleanRole(u.role);
            const callerRoles = Array.isArray(u.roles) ? u.roles.map(cleanRole) : [];
            isCallerAdmin =
              u.isPlatform === true ||
              adminRoleNames.some(
                (ar) => cleanRole(ar) === callerRole || callerRole.includes('admin') || callerRole.includes('super')
              ) ||
              callerRoles.some((r) =>
                adminRoleNames.some((ar) => cleanRole(ar) === r || r.includes('admin') || r.includes('super'))
              );
          }
        } catch (e) {
          // ignore
        }
      }
    }

    // Draft notices are strictly accessible to Community Admins and the Notice Author
    if (notice.status === 'Draft' && !isCallerAdmin && !isNoticeAuthor) {
      throw new HttpError(403, 'Draft notices are restricted to community administrators');
    }

    if (!isCallerAdmin && !isNoticeAuthor && resolvedUserIdStr && (orgId || notice.orgId) && notice.targetAudience) {
      const isEligible = await audienceService.checkEligibility(
        resolvedUserIdStr,
        notice.targetAudience,
        orgId || notice.orgId,
        session
      );
      if (!isEligible) {
        throw new HttpError(403, 'Access denied: You are not eligible to view this notice.');
      }
    }

    return notice;
  }

  /**
   * Creates a new notice.
   */
  async createNotice(noticeData, userId, orgId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Normalize and sanitize inputs
      const data = {
        ...noticeData,
        orgId,
        createdBy: userId,
        title: (noticeData.title || '').trim(),
        description: (noticeData.description || '').trim(),
        category: noticeData.category || 'General',
        priority: noticeData.priority || 'Medium',
        image: noticeData.image || '',
        scheduleDate: noticeData.scheduleDate && !isNaN(new Date(noticeData.scheduleDate).getTime()) ? new Date(noticeData.scheduleDate) : null,
        expiryDate: noticeData.expiryDate && !isNaN(new Date(noticeData.expiryDate).getTime()) ? new Date(noticeData.expiryDate) : null,
      };

      // Validate Target Audience if provided
      if (noticeData.targetAudience) {
        data.targetAudience = await audienceService.validateTarget(noticeData.targetAudience, orgId, session);
      }

      // Governance rules: isCritical is strictly controlled by admin enablement
      data.isCritical = toBoolean(noticeData.isCritical, false);
      if (!data.isCritical && data.priority === 'Critical') {
        data.priority = 'Medium';
      }
      data.isPinned = toBoolean(noticeData.isPinned, false);
      data.requiresAcknowledgement = toBoolean(noticeData.requiresAcknowledgement, false);
      if (data.requiresAcknowledgement) {
        if (noticeData.acknowledgementDeadline) {
          data.acknowledgementDeadline = new Date(noticeData.acknowledgementDeadline);
        }
      } else {
        data.acknowledgementDeadline = null;
      }
      data.allowComments = toBoolean(noticeData.allowComments, true);
      data.allowReactions = toBoolean(noticeData.allowReactions, true);
      data.currentVersion = 1;

      // Set initial status to Published if not specified
      if (!data.status) {
        data.status = 'Published';
      }

      // If scheduled, check if scheduleDate is past. If yes, auto-publish
      if (data.status === 'Scheduled' && data.scheduleDate && data.scheduleDate <= new Date()) {
        data.status = 'Published';
      }

      // Check if it's already expired on creation
      if (data.status === 'Published' && new Date(data.expiryDate) <= new Date()) {
        data.status = 'Expired';
      }

      // Create the notice
      const notice = await noticeRepository.createNotice(data, session);

      // Handle single-pinned notice business rule
      if (notice.isPinned && notice.status === 'Published') {
        await noticeRepository.unpinAllExcept(orgId, notice._id, session);
      }

      await session.commitTransaction();

      // Emit event
      noticeEvents.emit('NOTICE_CREATED', notice);

      // Log audit event
      try {
        await auditLogService.logEvent({
          actorId: userId,
          action: 'NOTICE_CREATED',
          targetId: orgId,
          metadata: {
            noticeId: notice._id.toString(),
            title: notice.title,
            status: notice.status,
            isCritical: notice.isCritical,
            requiresAcknowledgement: notice.requiresAcknowledgement,
          },
        });
      } catch (auditErr) {
        // silent fallback for audit logs
      }

      return notice;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Get all notices with pagination, filters, search, and sorting.
   */
  async getAllNotices(orgId, userId, page = 1, limit = 10, queryParams = {}, restrictToPublished = false) {
    const skip = (page - 1) * limit;
    const currentDate = new Date();

    // 1. Auto-publish scheduled notices whose dates have passed
    const Notice = mongoose.model('Notice');
    await Notice.updateMany(
      { orgId: new mongoose.Types.ObjectId(orgId), status: 'Scheduled', scheduleDate: { $lte: currentDate } },
      { status: 'Published' }
    );

    // 2. Automatically treat past-due notices as expired
    await noticeRepository.updateExpiredNotices(orgId, currentDate);

    // 3. Build filters
    const filters = {};

    // Apply audience feed filter for the user ONLY if they are restricted to published notices (residents)
    let audienceOr = null;
    if (restrictToPublished && userId && orgId) {
      const audienceFilter = await audienceService.buildFeedFilter(userId, orgId);
      if (audienceFilter.$or && audienceFilter.$or.length > 0) {
        audienceOr = audienceFilter.$or;
      }
    }

    if (restrictToPublished) {
      filters.status = 'Published';
    } else if (queryParams.status) {
      // If client requests All or ALL, don't filter by status
      if (queryParams.status.toUpperCase() !== 'ALL') {
        const statusVal = queryParams.status.trim();
        if (statusVal.toUpperCase() === 'ACTIVE') {
          filters.status = { $in: [/published/i, /active/i] };
        } else {
          filters.status = { $regex: new RegExp(`^${statusVal}$`, 'i') };
        }
      }
    }

    if (queryParams.category && queryParams.category.toUpperCase() !== 'ALL') {
      filters.category = { $regex: new RegExp(`^${queryParams.category.trim()}$`, 'i') };
    }

    if (queryParams.priority && queryParams.priority.toUpperCase() !== 'ALL') {
      filters.priority = { $regex: new RegExp(`^${queryParams.priority.trim()}$`, 'i') };
    }

    if (queryParams.isPinned !== undefined && queryParams.isPinned !== '') {
      filters.isPinned = queryParams.isPinned === 'true';
    }

    if (queryParams.isBookmarked === 'true') {
      filters.bookmarkedBy = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    }

    if (queryParams.readStatus === 'Read') {
      filters.readBy = typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;
    } else if (queryParams.readStatus === 'Unread') {
      filters.readBy = { $ne: typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId };
    }

    let searchOr = null;
    if (queryParams.search) {
      searchOr = [
        { title: { $regex: queryParams.search.trim(), $options: 'i' } },
        { description: { $regex: queryParams.search.trim(), $options: 'i' } }
      ];
    }

    if (audienceOr && searchOr) {
      filters.$and = [
        { $or: audienceOr },
        { $or: searchOr }
      ];
    } else if (audienceOr) {
      filters.$or = audienceOr;
    } else if (searchOr) {
      filters.$or = searchOr;
    }

    // 4. Define sorting logic
    let sort = { isPinned: -1, createdAt: -1 }; // default sorting: pinned first, then newest
    if (queryParams.sortBy) {
      const order = queryParams.sortOrder === 'asc' ? 1 : -1;
      if (queryParams.sortBy === 'expiryDate') {
        sort = { expiryDate: order, createdAt: -1 };
      } else if (queryParams.sortBy === 'priority') {
        sort = { priority: order, createdAt: -1 };
      } else if (queryParams.sortBy === 'createdAt') {
        sort = { createdAt: order };
      }
    }

    // 5. Query repository
    const { data, totalRecords } = await noticeRepository.getNotices(orgId, skip, limit, filters, sort);
    const totalPages = Math.ceil(totalRecords / limit);

    // 6. Bulk fetch acknowledgements for the current user
    const reqAckNoticeIds = data.filter(n => n.requiresAcknowledgement).map(n => n._id);
    let userAcks = [];
    if (reqAckNoticeIds.length > 0 && userId) {
      const NoticeAcknowledgement = mongoose.model('NoticeAcknowledgement');
      userAcks = await NoticeAcknowledgement.find({
        noticeId: { $in: reqAckNoticeIds },
        userId: typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId
      }).lean();
    }
    const ackMap = userAcks.reduce((acc, ack) => {
      acc[ack.noticeId.toString()] = ack;
      return acc;
    }, {});

    // 7. Map results to inject user-specific flags
    const mappedData = data.map(notice => {
      const readByList = notice.readBy || [];
      const bookmarkedByList = notice.bookmarkedBy || [];
      
      const mappedNotice = {
        ...notice,
        isReadByUser: readByList.some(uid => uid.toString() === userId.toString()),
        isBookmarkedByUser: bookmarkedByList.some(uid => uid.toString() === userId.toString()),
        readerCount: readByList.length,
        isCritical: notice.isCritical || false,
        requiresAcknowledgement: notice.requiresAcknowledgement || false,
        acknowledgementDeadline: notice.acknowledgementDeadline || null,
        allowComments: notice.allowComments !== false,
        allowReactions: notice.allowReactions !== false,
        currentVersion: notice.currentVersion || 1,
      };

      if (mappedNotice.requiresAcknowledgement) {
        const ack = ackMap[notice._id.toString()];
        if (ack) {
          mappedNotice.hasAcknowledged = true;
          mappedNotice.userAcknowledgement = ack;
        } else {
          mappedNotice.hasAcknowledged = false;
        }
      }

      return mappedNotice;
    });

    return {
      data: mappedData,
      pagination: {
        totalRecords,
        currentPage: page,
        totalPages: totalPages || 1,
        limit,
      },
    };
  }

  /**
   * Updates an existing notice.
   */
  async updateNotice(id, updateData, userId, orgId, currentUser = null) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const notice = await this.getNoticeById(id, session, userId, orgId, currentUser || userId);

      // Verify that this notice belongs to the active organization
      if (notice.orgId.toString() !== orgId.toString()) {
        throw new HttpError(403, 'Forbidden. Notice does not belong to this organization.');
      }

      // Preserve previous version before applying update
      await noticeVersionService.createVersion(notice, userId, session);

      // Normalize and sanitize inputs
      const data = {
        ...updateData,
        updatedBy: userId,
        currentVersion: (notice.currentVersion || 1) + 1,
      };
      if (Array.isArray(updateData.images) && updateData.images.length === 0 && !updateData.image) {
        data.image = '';
      }

      if (updateData.targetAudience) {
        data.targetAudience = await audienceService.validateTarget(updateData.targetAudience, orgId, session);
      }

      // Governance rules: isCritical is strictly controlled by admin enablement
      if (updateData.requiresAcknowledgement !== undefined) {
        data.requiresAcknowledgement = toBoolean(updateData.requiresAcknowledgement, false);
        if (data.requiresAcknowledgement) {
          if (updateData.acknowledgementDeadline) {
            data.acknowledgementDeadline = new Date(updateData.acknowledgementDeadline);
          }
        } else {
          data.acknowledgementDeadline = null;
        }
      }
      if (updateData.isCritical !== undefined) {
        data.isCritical = toBoolean(updateData.isCritical, false);
        if (!data.isCritical && (data.priority === 'Critical' || (!data.priority && notice.priority === 'Critical'))) {
          data.priority = 'Medium';
        }
      }
      if (updateData.isPinned !== undefined) {
        data.isPinned = toBoolean(updateData.isPinned, false);
      }
      if (updateData.allowComments !== undefined) {
        data.allowComments = toBoolean(updateData.allowComments, true);
      }
      if (updateData.allowReactions !== undefined) {
        data.allowReactions = toBoolean(updateData.allowReactions, true);
      }

      if (data.title !== undefined) data.title = (data.title || '').trim();
      if (data.description !== undefined) data.description = (data.description || '').trim();
      if (data.scheduleDate !== undefined) {
        data.scheduleDate = data.scheduleDate && !isNaN(new Date(data.scheduleDate).getTime()) ? new Date(data.scheduleDate) : null;
      }
      if (data.expiryDate !== undefined) {
        data.expiryDate = data.expiryDate && !isNaN(new Date(data.expiryDate).getTime()) ? new Date(data.expiryDate) : null;
      }

      // If scheduled, check if scheduleDate is past. If yes, auto-publish
      const targetStatus = data.status || notice.status;
      const targetScheduleDate = data.scheduleDate !== undefined ? data.scheduleDate : notice.scheduleDate;
      if (targetStatus === 'Scheduled' && targetScheduleDate && targetScheduleDate <= new Date()) {
        data.status = 'Published';
      }

      // Check if updating expiryDate alters status
      const targetExpiry = data.expiryDate ? new Date(data.expiryDate) : notice.expiryDate;
      const finalStatus = data.status || notice.status;
      if (finalStatus === 'Published' && targetExpiry <= new Date()) {
        data.status = 'Expired';
      }

      // Handle single-pinned notice business rule
      const willBePinned = data.isPinned !== undefined ? data.isPinned : notice.isPinned;
      const willBePublished = data.status ? data.status === 'Published' : notice.status === 'Published';
      if (willBePinned && willBePublished) {
        await noticeRepository.unpinAllExcept(orgId, notice._id, session);
      }

      const updatedNotice = await noticeRepository.updateNotice(id, orgId, data, session);
      await session.commitTransaction();

      // Emit event
      if (notice.status !== 'Published' && updatedNotice.status === 'Published') {
        noticeEvents.emit('NOTICE_PUBLISHED', updatedNotice);
      } else {
        noticeEvents.emit('NOTICE_UPDATED', updatedNotice);
      }

      // Log audit event
      try {
        await auditLogService.logEvent({
          actorId: userId,
          action: 'NOTICE_UPDATED',
          targetId: orgId,
          metadata: {
            noticeId: updatedNotice._id.toString(),
            version: updatedNotice.currentVersion,
            title: updatedNotice.title,
          },
        });
      } catch (auditErr) {
        // silent fallback for audit logs
      }

      return updatedNotice;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Deletes a notice by ID.
   */
  async deleteNotice(id, orgId, userId = null) {
    const notice = await this.getNoticeById(id);

    // Verify that this notice belongs to the active organization
    if (notice.orgId.toString() !== orgId.toString()) {
      throw new HttpError(403, 'Forbidden. Notice does not belong to this organization.');
    }

    const deleted = await noticeRepository.deleteNotice(id);

    // Emit event
    noticeEvents.emit('NOTICE_DELETED', { id, orgId, userId });

    return deleted;
  }

  /**
   * Toggle the pinned status of a notice.
   */
  async togglePinNotice(id, isPinned, userId, orgId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const notice = await this.getNoticeById(id, session);

      // Verify organization
      if (notice.orgId.toString() !== orgId.toString()) {
        throw new HttpError(403, 'Forbidden. Notice does not belong to this organization.');
      }

      if (notice.status !== 'Published' && isPinned) {
        throw new HttpError(400, 'Only published notices can be pinned.');
      }

      // If pinning, unpin all other notices in the organization first
      if (isPinned) {
        await noticeRepository.unpinAllExcept(orgId, notice._id, session);
      }

      const updatedNotice = await noticeRepository.updateNotice(
        id,
        orgId,
        { isPinned, updatedBy: userId },
        session
      );

      await session.commitTransaction();

      // Emit event
      noticeEvents.emit('NOTICE_PINNED_TOGGLED', updatedNotice);

      return updatedNotice;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Mark a notice as read by a user.
   */
  async markNoticeAsRead(id, userId, orgId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const notice = await this.getNoticeById(id, session);

      // Verify organization
      if (notice.orgId.toString() !== orgId.toString()) {
        throw new HttpError(403, 'Forbidden. Notice does not belong to this organization.');
      }

      // Add to readBy array if not already present
      const isAlreadyRead = notice.readBy.some(uid => uid.toString() === userId.toString());
      if (!isAlreadyRead) {
        notice.readBy.push(userId);
        await notice.save({ session });
      }

      await session.commitTransaction();

      // Emit event
      noticeEvents.emit('NOTICE_READ', { id, userId });

      return {
        ...notice.toObject(),
        isReadByUser: true,
        isBookmarkedByUser: notice.bookmarkedBy.some(uid => uid.toString() === userId.toString()),
        readerCount: notice.readBy.length,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Bookmark or unbookmark a notice.
   */
  async bookmarkNotice(id, userId, orgId, isBookmarked) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const notice = await this.getNoticeById(id, session);

      // Verify organization
      if (notice.orgId.toString() !== orgId.toString()) {
        throw new HttpError(403, 'Forbidden. Notice does not belong to this organization.');
      }

      const userIndex = notice.bookmarkedBy.findIndex(uid => uid.toString() === userId.toString());

      if (isBookmarked) {
        if (userIndex === -1) {
          notice.bookmarkedBy.push(userId);
          await notice.save({ session });
        }
      } else {
        if (userIndex !== -1) {
          notice.bookmarkedBy.splice(userIndex, 1);
          await notice.save({ session });
        }
      }

      await session.commitTransaction();

      // Emit event
      noticeEvents.emit('NOTICE_BOOKMARKED', { id, userId, isBookmarked });

      return {
        ...notice.toObject(),
        isReadByUser: notice.readBy.some(uid => uid.toString() === userId.toString()),
        isBookmarkedByUser: isBookmarked,
        readerCount: notice.readBy.length,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Fetch notice statistics and trends.
   */
  async getNoticeStats(orgId) {
    const currentDate = new Date();
    // Auto-publish scheduled notices whose dates have passed
    const Notice = mongoose.model('Notice');
    await Notice.updateMany(
      { orgId: new mongoose.Types.ObjectId(orgId), status: 'Scheduled', scheduleDate: { $lte: currentDate } },
      { status: 'Published' }
    );
    await noticeRepository.updateExpiredNotices(orgId, currentDate);

    const matchQuery = { orgId: new mongoose.Types.ObjectId(orgId) };

    const activeCount = await noticeRepository.countDocuments(orgId, { status: 'Published' });
    const draftCount = await noticeRepository.countDocuments(orgId, { status: 'Draft' });
    const expiredCount = await noticeRepository.countDocuments(orgId, { status: 'Expired' });
    const scheduledCount = await noticeRepository.countDocuments(orgId, { status: 'Scheduled' });
    const archivedCount = await noticeRepository.countDocuments(orgId, { status: 'Archived' });
    const urgentCount = await noticeRepository.countDocuments(orgId, { status: 'Published', priority: { $in: ['High', 'Critical'] } });
    const totalCount = await noticeRepository.countDocuments(orgId, {});
    const pinnedCount = await noticeRepository.countDocuments(orgId, { isPinned: true });

    // Category breakdown
    const categoryStats = await Notice.aggregate([
      { $match: { orgId: new mongoose.Types.ObjectId(orgId) } },
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);

    const categories = { General: 0, Maintenance: 0, Events: 0, Emergency: 0, Meetings: 0 };
    categoryStats.forEach(stat => {
      if (categories[stat._id] !== undefined) {
        categories[stat._id] = stat.count;
      }
    });

    // Recent Activity (newest 5 notices)
    const recentNotices = await Notice.find({ orgId: new mongoose.Types.ObjectId(orgId) })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('createdBy', 'username name');

    const recentActivity = recentNotices.map(notice => ({
      id: notice._id,
      title: notice.title,
      category: notice.category,
      priority: notice.priority,
      status: notice.status,
      createdAt: notice.createdAt,
      creatorName: notice.createdBy?.username || notice.createdBy?.name || 'Someone'
    }));

    // Trends over last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyTrends = await Notice.aggregate([
      {
        $match: {
          orgId: new mongoose.Types.ObjectId(orgId),
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const trends = [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const monthLabel = `${monthNames[d.getMonth()]} ${y}`;
      
      const matched = monthlyTrends.find(t => t._id.year === y && t._id.month === m);
      trends.push({
        label: monthLabel,
        count: matched ? matched.count : 0
      });
    }

    return {
      kpis: {
        totalNotices: totalCount,
        activeNotices: activeCount,
        draftNotices: draftCount,
        expiredNotices: expiredCount,
        scheduledNotices: scheduledCount,
        archivedNotices: archivedCount,
        urgentNotices: urgentCount,
        pinnedNotices: pinnedCount
      },
      categories,
      recentActivity,
      trends
    };
  }

  /**
   * Automatically transitions scheduled notices to Published once their scheduleDate arrives.
   * Concurrent-safe: uses atomic conditional findOneAndUpdate.
   */
  async processScheduledNotices(now = new Date()) {
    const Notice = mongoose.model('Notice');
    const scheduledNotices = await Notice.find({
      status: 'Scheduled',
      scheduleDate: { $lte: now }
    });

    const publishedNotices = [];
    for (const notice of scheduledNotices) {
      try {
        const updated = await Notice.findOneAndUpdate(
          { _id: notice._id, status: 'Scheduled', scheduleDate: { $lte: now } },
          { $set: { status: 'Published' } },
          { new: true }
        );

        if (updated) {
          if (updated.isPinned) {
            await noticeRepository.unpinAllExcept(updated.orgId, updated._id);
          }
          noticeEvents.emit('NOTICE_PUBLISHED', updated);
          publishedNotices.push(updated);
        }
      } catch (err) {
        // Continue processing other scheduled notices
      }
    }

    return {
      processedCount: publishedNotices.length,
      notices: publishedNotices
    };
  }

  /**
   * Automatically transitions published notices to Expired once their expiryDate passes.
   * Concurrent-safe: uses atomic conditional findOneAndUpdate and clears pin status.
   */
  async processExpiredNotices(now = new Date()) {
    const Notice = mongoose.model('Notice');
    const expiredCandidates = await Notice.find({
      status: 'Published',
      expiryDate: { $lte: now }
    });

    const expiredNotices = [];
    for (const notice of expiredCandidates) {
      try {
        const updated = await Notice.findOneAndUpdate(
          { _id: notice._id, status: 'Published', expiryDate: { $lte: now } },
          { $set: { status: 'Expired', isPinned: false } },
          { new: true }
        );

        if (updated) {
          noticeEvents.emit('NOTICE_EXPIRED', updated);
          expiredNotices.push(updated);
        }
      } catch (err) {
        // Continue processing other expired notices
      }
    }

    return {
      expiredCount: expiredNotices.length,
      notices: expiredNotices
    };
  }

  /**
   * Scans critical notices with upcoming or passed acknowledgement deadlines.
   * Emits reminder events for unacknowledged eligible recipients.
   */
  async processAcknowledgementDeadlines(now = new Date()) {
    const Notice = mongoose.model('Notice');
    const twentyFourHoursLater = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const criticalNotices = await Notice.find({
      status: 'Published',
      requiresAcknowledgement: true,
      acknowledgementDeadline: { $exists: true, $ne: null, $lte: twentyFourHoursLater }
    });

    const remindedNotices = [];
    for (const notice of criticalNotices) {
      noticeEvents.emit('NOTICE_ACKNOWLEDGEMENT_REMINDER', {
        noticeId: notice._id,
        orgId: notice.orgId,
        notice,
        deadline: notice.acknowledgementDeadline,
        isPastDeadline: new Date(notice.acknowledgementDeadline) <= now
      });
      remindedNotices.push(notice);
    }

    return {
      remindedCount: remindedNotices.length,
      notices: remindedNotices
    };
  }

  /**
   * Deletes notice image/PDF files from public/uploads/notices/ 30 days after
   * a notice is deleted, expired, or archived (keeping active notices untouched).
   */
  async purgeExpiredNoticeAttachments(cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    let noticesProcessed = 0;
    let filesDeleted = 0;

    while (true) {
      const batch = await noticeRepository.findClosedWithAttachmentsBefore(cutoffDate, 200);
      if (!batch.length) break;

      const urls = [];
      const ids = [];
      for (const doc of batch) {
        ids.push(doc._id);
        if (doc.image) urls.push(doc.image);
        if (Array.isArray(doc.images)) {
          for (const img of doc.images) {
            if (img?.url) urls.push(img.url);
            else if (img?.filename) urls.push(img.filename);
          }
        }
        if (Array.isArray(doc.attachments)) {
          urls.push(...doc.attachments);
        }
      }

      const { deletedCount } = await deleteUploadedFiles(urls, 'public/uploads/notices');
      await noticeRepository.clearAttachmentsByIds(ids);

      noticesProcessed += ids.length;
      filesDeleted += deletedCount;
      if (batch.length < 200) break;
    }

    const { deletedCount: orphanedDeleted } = await purgeOlderFilesInDir(
      'public/uploads/notices',
      cutoffDate,
      async (filename) => await noticeRepository.isAttachmentFilenameReferenced(filename)
    );

    return {
      noticesProcessed,
      filesDeleted: filesDeleted + orphanedDeleted,
    };
  }
}

export default new NoticeBoardService();

