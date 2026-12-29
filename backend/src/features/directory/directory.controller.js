import directoryService from './directory.services.js';
import { isVerifiedCommunityAdmin } from '../../middlewares/rbac.middleware.js';
import { getActorId, isGateOperator } from '../visitorPass/visitorPass.policy.js';

/** Security at the gate and those who run the community. */
export const seesEveryone = (req) =>
  isVerifiedCommunityAdmin(req, req.tenant?.orgId) || isGateOperator(req.tenant);

export const directoryController = {
  async getDirectory(req, res, next) {
    try {
      const orgId = req.tenant?.orgId;
      const { role, search, page, limit } = req.query;

      const result = await directoryService.getDirectory({
        orgId,
        role,
        search,
        page,
        limit,
        viewerId: getActorId(req.user),
        seesEveryone: seesEveryone(req),
      });

      return res.status(200).json({
        success: true,
        data: result.items,
        pagination: {
          totalRecords: result.totalRecords,
          currentPage: result.currentPage,
          totalPages: result.totalPages,
          limit: result.limit,
        },
      });
    } catch (err) {
      next(err);
    }
  },
};

export default directoryController;
