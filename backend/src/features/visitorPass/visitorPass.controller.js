import path from 'path';
import visitorPassService from './visitorPass.service.js';
import visitorPassTokenService from '../visitorPassToken/visitorPassToken.service.js';
import visitorPassTokenRepository from '../visitorPassToken/visitorPassToken.repository.js';
import HttpError from '../../utils/httpError.utils.js';
import {
  assertPassAccess,
  assertPassTypePermission,
  assertResidentOwnsVilla,
  assertVisitorPermission,
  canCreateServicePass,
  getActorId,
  isVisitorManager,
  hasVisitorFeature,
  isGateOperator,
} from './visitorPass.policy.js';

export class VisitorPassController {
  /**
   * Upload a pass photo (e.g. Service & Staff pass photo).
   * Accessible to residents, gate guards, and managers.
   */
  async uploadPassPhoto(req, res, next) {
    try {
      assertVisitorPermission(['resident', 'gate', 'manager'], req.user);
      if (!req.file) {
        throw new HttpError(400, 'Pass photo is required (field name: photo).');
      }
      const filename = path.basename(req.file.path || req.file.filename);
      const photoUrl = `/uploads/visitors/${filename}`;
      res.success({ photoUrl, filename }, 'Pass photo uploaded successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a new VisitorPass.
   */
  async create(req, res, next) {
    try {
      const requestedType = String(req.body.passType || 'GUEST').trim().toUpperCase();
      if (requestedType === 'SERVICE') {
        if (!canCreateServicePass(req.user)) {
          throw new HttpError(403, 'Forbidden. You do not have permission to create a Service / Staff pass.');
        }
      } else {
        assertVisitorPermission(['resident', 'manager'], req.user);
      }
      // Groups and community guests travel under other names than the ones Role Builder ticks.
      const tickedType = req.body.isGroupPass === true ? 'GROUP' : requestedType === 'ADMIN_GUEST' ? 'GUEST' : requestedType;
      assertPassTypePermission(req.user, tickedType);
      if (req.body.orgId && String(req.body.orgId) !== String(req.tenant.orgId)) {
        throw new HttpError(403, 'Forbidden. Passes must be created in the active community.');
      }
      const canTargetAnyVilla = hasVisitorFeature(req.user, 'visitor:community_passes') ||
        (requestedType === 'SERVICE' && isGateOperator(req.user) && canCreateServicePass(req.user));
      if (!canTargetAnyVilla) {
        const requestedVillas = [
          req.body.villaId,
          ...(Array.isArray(req.body.targetDestinations)
            ? req.body.targetDestinations.map((d) => d?.villaId)
            : []),
        ].filter(Boolean);
        if (requestedVillas.length === 0) {
          assertResidentOwnsVilla(req.tenantMembership, req.body.villaId);
        } else {
          for (const vId of [...new Set(requestedVillas.map(String))]) {
            assertResidentOwnsVilla(req.tenantMembership, vId);
          }
        }
      }
      const createdById = getActorId(req.user);
      const data = await visitorPassService.createPass({
        ...req.body,
        orgId: req.tenant.orgId,
        createdById,
      });
      res.success(data, 'Visitor pass created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * The caller's current visitor configuration (allowed pass types and providers) read from their role
   * now, not from the login token. A role edited after login otherwise stays unseen until the next login.
   */
  async getMyConfig(req, res, next) {
    try {
      const membership = req.tenantMembership;
      const roleIds = [...(Array.isArray(membership?.roleIds) ? membership.roleIds : []), membership?.roleId]
        .filter(Boolean)
        .map(String);
      let visitorConfig = null;
      if (roleIds.length > 0) {
        const Role = (await import('../role/role.model.js')).default;
        const roles = await Role.find({ _id: { $in: [...new Set(roleIds)] } }).select('name visitorConfig').lean();
        const active = roles.find((r) => r.name === req.tenant?.role) || roles[0];
        visitorConfig = active?.visitorConfig || null;
      }
      res.success({ visitorConfig }, 'Visitor configuration retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Passes a guard phone keeps for offline verification: everything in this community that is usable
   * between now and the next 24 hours, with its gate codes. Only the fields needed to admit or refuse
   * at the gate are sent (no phone numbers or ID documents).
   */
  async getGateRoster(req, res, next) {
    try {
      assertVisitorPermission(['gate', 'manager'], req.user);
      const orgId = req.tenant.orgId;
      const now = new Date();
      const horizon = new Date(now.getTime() + 24 * 3600 * 1000);
      const rawSince = typeof req.query.since === 'string' ? req.query.since.trim() : '';
      const parsedSince = rawSince ? new Date(rawSince) : null;
      const isDelta = Boolean(parsedSince && !Number.isNaN(parsedSince.getTime()));

      const { VisitorPass } = await import('./visitorPass.model.js');
      const { VisitorPassToken } = await import('../visitorPassToken/visitorPassToken.model.js');
      const activeFilter = {
        orgId,
        status: { $in: ['PENDING', 'ACTIVE'] },
        'validity.endDate': { $gte: now },
        'validity.startDate': { $lte: horizon },
        ...(isDelta ? { updatedAt: { $gte: parsedSince } } : {}),
      };
      const passes = await VisitorPass.find(activeFilter)
        .select('passType status purpose visitorDetails.name vehicleDetails.number validity usageLimit createdById')
        .limit(3000)
        .lean();
      const removedPasses = isDelta
        ? await VisitorPass.find({
            orgId,
            updatedAt: { $gte: parsedSince },
            status: { $in: ['REVOKED', 'EXPIRED', 'COMPLETED', 'CANCELLED'] },
          })
            .select('_id')
            .limit(1000)
            .lean()
        : [];
      const tokens = await VisitorPassToken.find({ orgId, passId: { $in: passes.map((p) => p._id) } })
        .select('passId shortKey')
        .lean();
      const codesByPass = new Map();
      for (const t of tokens) {
        const key = String(t.passId);
        if (!codesByPass.has(key)) codesByPass.set(key, []);
        codesByPass.get(key).push(String(t.shortKey));
      }
      res.success(
        {
          generatedAt: now.toISOString(),
          delta: isDelta,
          removedPassIds: removedPasses.map((p) => String(p._id)),
          passes: passes.map((p) => ({
            passId: String(p._id),
            codes: codesByPass.get(String(p._id)) || [],
            passType: p.passType,
            status: p.status,
            purpose: p.purpose,
            visitorName: p.visitorDetails?.name || null,
            vehicleNumber: p.vehicleDetails?.number || null,
            hostId: p.createdById ? String(p.createdById) : null,
            validity: p.validity,
            usageLimit: p.usageLimit,
          })),
        },
        'Gate roster retrieved successfully'
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get a VisitorPass by ID.
   */
  async getById(req, res, next) {
    try {
      const { id } = req.params;
      const data = await visitorPassService.getPassById(id, req.tenant?.orgId);
      if (String(data.orgId) !== String(req.tenant.orgId)) {
        throw new HttpError(404, `Visitor pass with ID ${id} not found.`);
      }
      assertPassAccess(data, req.user);
      res.success(data, 'Visitor pass retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update the status of a VisitorPass (e.g. revoke or set to other status).
   */
  async updateStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const existing = await visitorPassService.getPassById(id, req.tenant?.orgId);
      if (String(existing.orgId) !== String(req.tenant.orgId)) {
        throw new HttpError(404, `Visitor pass with ID ${id} not found.`);
      }
      assertPassAccess(existing, req.user);
      // Gate staff may read any pass to verify it, but only its owner or a manager may change it.
      const isOwner = String(existing.createdById?._id || existing.createdById) === String(getActorId(req.user));
      const managesPasses = hasVisitorFeature(req.user, 'visitor:community_passes');
      if (!isOwner && !managesPasses) {
        throw new HttpError(403, 'Forbidden. Only the resident who issued this pass or a community manager can change it.');
      }
      let data;
      if (status === 'REVOKED') {
        data = await visitorPassService.revokePass(id, req.tenant?.orgId, null, {
          actorId: getActorId(req.user),
          reason: req.body.reason,
          canManagePasses: managesPasses,
        });
      } else {
        if (!managesPasses) {
          throw new HttpError(403, 'Forbidden. Only community managers can set a pass status other than revoked.');
        }
        data = await visitorPassService.updatePassStatus(id, status, req.tenant?.orgId, null, { actorId: getActorId(req.user), reason: req.body.reason });
      }

      res.success(data, `Visitor pass status updated to ${status} successfully`);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve paginated passes for an organization with full multi-filtering.
   */
  async getByOrgPaginated(req, res, next) {
    try {
      assertVisitorPermission(['resident', 'gate', 'manager'], req.user);
      const { orgId } = req.params;
      if (!req.tenant?.isPlatform && req.tenant?.orgId && String(req.tenant.orgId) !== String(orgId)) {
        throw new HttpError(403, 'Forbidden. Active workspace context does not match the requested community.');
      }
      const skip = parseInt(req.query.skip, 10) || 0;
      const limit = parseInt(req.query.limit, 10) || 10;
      const search = req.query.search;
      const villaId = req.query.villaId;
      const villaIds = typeof req.query.villaIds === 'string' && req.query.villaIds.trim()
        ? req.query.villaIds.split(',').map((id) => id.trim()).filter(Boolean)
        : undefined;
      const scope = req.query.scope; // 'COMMUNITY' or 'ALL'
      
      let statuses = ['PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED'];
      if (req.query.statuses) {
        statuses = req.query.statuses.split(',').map(s => s.trim().toUpperCase());
      } else if (req.query.status && req.query.status.toUpperCase() !== 'ALL') {
        statuses = [req.query.status.toUpperCase()];
      }

      const data = await visitorPassService.getActivePasses(orgId, {
        skip,
        limit,
        statuses,
        search,
        villaId,
        villaIds,
        scope,
        purpose: typeof req.query.purpose === 'string' ? req.query.purpose.toUpperCase() : undefined,
        ...(!isVisitorManager(req.user) ? { createdById: getActorId(req.user) } : {}),
      });
      res.success(data, 'Visitor passes retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
  /**
   * Retrieve a VisitorPass by its short code.
   */
  async getByCode(req, res, next) {
    try {
      const { code } = req.params;
      let passId;
      try {
        passId = await visitorPassTokenService.getPassIdByCode(code, null, req.tenant.orgId);
      } catch (err) {
        if (/^[0-9a-fA-F]{24}$/.test(code)) {
          passId = code;
        } else {
          throw err;
        }
      }
      const data = await visitorPassService.getPassById(passId, req.tenant.orgId);
      if (String(data.orgId) !== String(req.tenant.orgId)) {
        throw new HttpError(403, 'Forbidden. This pass belongs to another community.');
      }
      assertPassAccess(data, req.user);
      res.success(data, 'Visitor pass retrieved by code successfully');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieve the bearer-safe fields of a VisitorPass by its revocable short code.
   */
  async getPublicPass(req, res, next) {
    try {
      const token = req.params.token || req.params.code || req.params.id;
      let tokenDoc = null;
      try {
        tokenDoc = await visitorPassTokenRepository.findByCode(token);
      } catch (err) {
        // Do not fall back to a database ID: a public pass must use its revocable token.
      }
      if (!tokenDoc || !tokenDoc.passId) {
        return res.status(404).json({ success: false, message: 'Visitor pass not found or expired' });
      }
      const data = await visitorPassService.getPassById(tokenDoc.passId, tokenDoc.orgId);
      if (!data || data.status === 'REVOKED' || data.status === 'EXPIRED') {
        return res.status(404).json({ success: false, message: 'Visitor pass not found or expired' });
      }
      res.success({
        _id: data._id,
        shortKey: token,
        passType: data.passType,
        status: data.status,
        purpose: data.purpose,
        visitorDetails: {
          name: data.visitorDetails?.name,
          ...(data.visitorDetails?.photoUrl ? { photoUrl: data.visitorDetails.photoUrl } : {}),
        },
        vehicleDetails: {
          number: data.vehicleDetails?.number,
          ...(data.vehicleDetails?.arrivalMode ? { arrivalMode: data.vehicleDetails.arrivalMode } : {}),
        },
        serviceDetails: data.serviceDetails?.category ? { category: data.serviceDetails.category } : undefined,
        targetDestinations: Array.isArray(data.targetDestinations) && data.targetDestinations.length > 0
          ? data.targetDestinations.map((d) => ({ villaLabel: d.villaLabel }))
          : undefined,
        validity: {
          startDate: data.validity?.startDate,
          endDate: data.validity?.endDate,
          timeWindowStart: data.validity?.timeWindowStart,
          timeWindowEnd: data.validity?.timeWindowEnd,
          allowedDays: data.validity?.allowedDays,
        },
      }, 'Public visitor pass retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export default new VisitorPassController();
