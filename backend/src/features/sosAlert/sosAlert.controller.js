import sosAlertService from './sosAlert.services.js';

const RESPOND_PERMISSIONS = new Set(['*', 'sos:respond', 'sos:manage', 'visitor:guard', 'visitor:admin']);

const userCanRespond = (req) => {
  const perms = req.tenantPermissions || [];
  return perms.some((p) => RESPOND_PERMISSIONS.has(p));
};

export class SosAlertController {
  async trigger(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const { emergencyType, description } = req.body || {};
      const result = await sosAlertService.triggerSos(orgId, userId, { emergencyType, description });
      res.status(result.alreadyActive ? 200 : 201).json({
        success: true,
        alreadyActive: result.alreadyActive,
        message: result.alreadyActive
          ? 'An active SOS alert is already in progress.'
          : 'SOS emergency alert dispatched to security guards and configured neighbors.',
        data: result.alert,
      });
    } catch (error) {
      next(error);
    }
  }

  async getActive(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const data = await sosAlertService.getActiveAlerts(orgId, userId, userCanRespond(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async list(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const { page, limit, status } = req.query;
      const result = await sosAlertService.listAlerts(orgId, userId, {
        page,
        limit,
        status,
        canRespond: userCanRespond(req),
      });
      res.status(200).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }

  async getById(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const data = await sosAlertService.getAlertById(
        orgId,
        req.params.id,
        userId,
        userCanRespond(req)
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async acknowledge(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const data = await sosAlertService.acknowledgeSos(orgId, req.params.id, userId);
      res.status(200).json({ success: true, message: 'SOS alert acknowledged.', data });
    } catch (error) {
      next(error);
    }
  }

  async resolve(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const { resolutionNotes } = req.body || {};
      const data = await sosAlertService.resolveSos(orgId, req.params.id, userId, resolutionNotes);
      res.status(200).json({ success: true, message: 'SOS alert resolved.', data });
    } catch (error) {
      next(error);
    }
  }

  async cancel(req, res, next) {
    try {
      const orgId = req.orgId || req.user?.orgId;
      const userId = req.user?.id || req.user?._id;
      const data = await sosAlertService.cancelSos(orgId, req.params.id, userId);
      res.status(200).json({ success: true, message: 'SOS alert cancelled.', data });
    } catch (error) {
      next(error);
    }
  }
}

export default new SosAlertController();
