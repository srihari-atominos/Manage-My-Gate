import sosContactService from './sosContact.services.js';

export class SosContactController {
  async getMyContacts(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const data = await sosContactService.getContacts(orgId, userId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async listSelectableVillas(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const { page, limit, search } = req.query;
      const result = await sosContactService.listSelectableVillas(orgId, { page, limit, search });
      res.status(200).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }

  async upsertMyContacts(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const { entries, primaryCallPreference, primaryNeighborUserId } = req.body;
      const data = await sosContactService.upsertContacts(orgId, userId, entries, {
        primaryCallPreference,
        primaryNeighborUserId,
      });
      res.status(200).json({
        success: true,
        message: 'SOS neighbor contacts updated successfully.',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new SosContactController();
