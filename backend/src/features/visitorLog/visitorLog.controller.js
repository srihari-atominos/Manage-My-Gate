import { DEFAULT_OVERSTAY_MINUTES, getOverstayLimits, updateOverstayLimits } from './visitorLog.overstay.js';
import { getWalkInSettings, updateWalkInSettings } from './visitorLog.walkInSettings.js';
import path from 'path';
import visitorLogService from './visitorLog.service.js';
import visitorPassTokenService from '../visitorPassToken/visitorPassToken.service.js';
import HttpError from '../../utils/httpError.utils.js';

const DAY_MS = 24 * 60 * 60 * 1000;
import { assertVisitorPermission, getActorId } from '../visitorPass/visitorPass.policy.js';
import { openWalkInIdCard, saveWalkInIdCard } from './visitorLog.walkInDetails.js';

export class VisitorLogController {
  /**
   * Upload real-time visitor photo taken at the gate.
   */
  async uploadVisitorPhoto(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      if (!req.file) {
        throw new HttpError(400, 'Visitor photo is required (field name: photo).');
      }
      const filename = path.basename(req.file.path || req.file.filename);
      const photoUrl = `/uploads/visitors/${filename}`;
      res.success({ photoUrl, filename }, 'Visitor photo uploaded successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  /** One side of a service / maid walk-in's Aadhaar card. Its id goes into the walk-in request. */
  async uploadWalkInIdCard(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      const data = await saveWalkInIdCard(req.file, { orgId: req.tenant.orgId, guardId: getActorId(req.user) });
      res.success(data, 'Aadhaar card photo saved', 201);
    } catch (error) {
      next(error);
    }
  }

  async serveWalkInIdCard(req, res, next) {
    try {
      assertVisitorPermission(['manager', 'security_logs'], req.user);
      const { stream, mime } = await openWalkInIdCard(req.params.id, req.tenant.orgId);
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, private');
      stream.on('error', next);
      stream.pipe(res);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Log entry for a pre-approved visitor pass.
   */
  async logPreApproved(req, res, next) {
    try {
      let { passId, code } = req.body;
      if (!passId && code) {
        passId = await visitorPassTokenService.getPassIdByCode(code, null, req.tenant.orgId);
      }
      const data = await visitorLogService.logPreApprovedEntry(passId, req.user, {
        orgId: req.tenant.orgId,
        gateName: req.body.gateName,
        faceVerificationToken: req.body.faceVerificationToken,
        clientRequestId: req.body.clientRequestId,
        offline: req.body.offline === true,
        occurredAt: req.body.occurredAt,
      });
      res.success(data, 'Pre-approved visitor check-in logged successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Initiate a walk-in check-in request.
   */
  async initiateWalkIn(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      let residentId = req.body.residentId;
      if (residentId && !/^[0-9a-fA-F]{24}$/.test(residentId)) {
        residentId = undefined;
      }
      const data = await visitorLogService.initiateWalkInRequest({
        ...req.body,
        orgId: req.tenant.orgId,
        ...(residentId ? { residentId } : {}),
        ...(req.body.villaId && /^[0-9a-fA-F]{24}$/.test(req.body.villaId) ? { villaId: req.body.villaId } : {}),
        ...(Array.isArray(req.body.destinations) ? { destinations: req.body.destinations } : {}),
      }, req.user);
      res.success(data, 'Walk-in visitor check-in request initiated', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resolve a pending walk-in check-in request.
   */
  async resolveWalkIn(req, res, next) {
    try {
      const { id } = req.params;
      const { action } = req.body;
      const data = await visitorLogService.resolveWalkInRequest(id, action, req.user);
      res.success(data, `Walk-in visitor check-in request resolved as ${action} successfully`);
    } catch (error) {
      next(error);
    }
  }

  /** Alerts the host again about a walk-in they have not answered, or have denied. */
  async askAgain(req, res, next) {
    try {
      res.success(await visitorLogService.askAgain(req.params.id, req.user), 'The resident was asked again');
    } catch (error) {
      next(error);
    }
  }

  async getOverstaySettings(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      if (!req.tenant?.orgId) throw new HttpError(403, 'Tenant context is required');
      res.success(await getOverstayLimits(req.tenant.orgId), 'Overstay limits retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateOverstaySettings(req, res, next) {
    try {
      assertVisitorPermission(['manager'], req.user);
      if (!req.tenant?.orgId) throw new HttpError(403, 'Tenant context is required');
      // Only known visitor types are written, whatever else the body carries.
      const changes = Object.fromEntries(
        Object.keys(DEFAULT_OVERSTAY_MINUTES)
          .filter((key) => req.body[key] !== undefined)
          .map((key) => [key, Number(req.body[key])])
      );
      res.success(await updateOverstayLimits(req.tenant.orgId, changes), 'Overstay limits updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async getWalkInSettings(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      if (!req.tenant?.orgId) throw new HttpError(403, 'Tenant context is required');
      res.success(await getWalkInSettings(req.tenant.orgId), 'Walk-in settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateWalkInSettings(req, res, next) {
    try {
      assertVisitorPermission(['manager'], req.user);
      if (!req.tenant?.orgId) throw new HttpError(403, 'Tenant context is required');
      const allowed = ['maxDestinations', 'multiVillaApprovalMode'];
      const changes = Object.fromEntries(
        allowed
          .filter((key) => req.body?.[key] !== undefined)
          .map((key) => [key, req.body[key]])
      );
      res.success(await updateWalkInSettings(req.tenant.orgId, changes), 'Walk-in settings updated successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Check out all active INSIDE logs in a multi-villa walk-in batch.
   */
  async checkoutBatch(req, res, next) {
    try {
      const { batchId } = req.params;
      const { gateName, reason } = req.body || {};
      const data = await visitorLogService.checkoutBatch(batchId, req.user, {
        orgId: req.tenant.orgId,
        gateName,
        reason,
      });
      res.success(data, 'Walk-in batch checked out successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Record visitor checkout.
   */
  async checkout(req, res, next) {
    try {
      const { id } = req.params;
      // The guard app sends checkout without a body, and Express 5 leaves req.body undefined then.
      const { gateName, reason } = req.body || {};
      const data = await visitorLogService.checkout(id, req.user, {
        orgId: req.tenant.orgId,
        gateName,
        reason,
      });
      res.success(data, 'Visitor checked out successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Step-by-step gate timeline for one pass (resident sees only their own).
   */
  async getPassTimeline(req, res, next) {
    try {
      const orgId = req.tenant?.orgId;
      if (!orgId) throw new HttpError(403, 'Tenant context is required');
      const data = await visitorLogService.getPassTimeline(orgId, req.params.passId, req.user);
      res.success(data, 'Pass timeline retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get active entry logs (visitors currently inside).
   */
  async getInside(req, res, next) {
    try {
      const isPlatform = Boolean(req.tenant?.isPlatform);
      const tenantOrgId = req.tenant?.orgId;
      if (!isPlatform && req.params.orgId && String(req.params.orgId) !== String(tenantOrgId)) {
        throw new HttpError(403, 'Forbidden. Active workspace context does not match the requested community.');
      }
      const orgId = isPlatform && req.params.orgId ? req.params.orgId : tenantOrgId;
      if (!isPlatform && !orgId) {
        throw new HttpError(403, 'Tenant context is required');
      }
      const data = await visitorLogService.getActiveLogsInside(orgId, req.user);
      res.success(data, 'Active logs retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get pending walk-in check-in requests.
   */
  async getPending(req, res, next) {
    try {
      const isPlatform = Boolean(req.tenant?.isPlatform);
      const tenantOrgId = req.tenant?.orgId;
      if (!isPlatform && req.params.orgId && String(req.params.orgId) !== String(tenantOrgId)) {
        throw new HttpError(403, 'Forbidden. Active workspace context does not match the requested community.');
      }
      const orgId = isPlatform && req.params.orgId ? req.params.orgId : tenantOrgId;
      if (!isPlatform && !orgId) {
        throw new HttpError(403, 'Tenant context is required');
      }
      const data = await visitorLogService.getPendingApprovals(orgId, req.user);
      res.success(data, 'Pending approvals retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get the gate's walk-in board: walk-ins raised since `since` (default: last 24 hours), any status.
   */
  async getWalkInBoard(req, res, next) {
    try {
      const isPlatform = Boolean(req.tenant?.isPlatform);
      const tenantOrgId = req.tenant?.orgId;
      if (!isPlatform && req.params.orgId && String(req.params.orgId) !== String(tenantOrgId)) {
        throw new HttpError(403, 'Forbidden. Active workspace context does not match the requested community.');
      }
      const orgId = isPlatform && req.params.orgId ? req.params.orgId : tenantOrgId;
      if (!isPlatform && !orgId) {
        throw new HttpError(403, 'Tenant context is required');
      }
      const now = Date.now();
      const requested = req.query.since ? new Date(req.query.since).getTime() : now - DAY_MS;
      // Never reach back further than a week, whatever the client asks for.
      const since = new Date(Math.max(Number.isNaN(requested) ? now - DAY_MS : requested, now - 7 * DAY_MS));
      const data = await visitorLogService.getWalkInBoard(orgId, req.user, since);
      res.success(data, 'Walk-in board retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get paginated visitor logs history for an organization.
   */
  async getHistory(req, res, next) {
    try {
      const isPlatform = Boolean(req.tenant?.isPlatform);
      const tenantOrgId = req.tenant?.orgId;
      if (!isPlatform && req.params.orgId && String(req.params.orgId) !== String(tenantOrgId)) {
        throw new HttpError(403, 'Forbidden. Active workspace context does not match the requested community.');
      }
      const orgId = isPlatform && req.params.orgId ? req.params.orgId : tenantOrgId;
      if (!isPlatform && !orgId) {
        throw new HttpError(403, 'Tenant context is required');
      }
      const limit = parseInt(req.query.limit, 10) || 10;
      let skip = parseInt(req.query.skip, 10);
      if (isNaN(skip)) {
        const page = parseInt(req.query.page, 10) || 1;
        skip = Math.max(0, (page - 1) * limit);
      }
      
      const filter = {};
      if (req.query.status && req.query.status.toLowerCase() !== 'all') {
        filter.logStatus = req.query.status.toUpperCase();
      }
      if (req.query.entryType && req.query.entryType.toLowerCase() !== 'all') {
        filter.entryType = req.query.entryType.toUpperCase();
      }
      // The caller sends exact instants, so a day is its own calendar day and not the server's.
      const createdAt = {};
      for (const [name, operator] of [['from', '$gte'], ['to', '$lt']]) {
        if (!req.query[name]) continue;
        const instant = new Date(String(req.query[name]));
        if (Number.isNaN(instant.getTime())) throw new HttpError(400, `"${name}" must be a valid date.`);
        createdAt[operator] = instant;
      }
      if (Object.keys(createdAt).length > 0) filter.createdAt = createdAt;

      const data = await visitorLogService.getHistoryLogs(orgId, skip, limit, filter, req.user);
      res.success(data, 'Visitor logs history retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export default new VisitorLogController();


