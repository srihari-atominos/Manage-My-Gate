import visitorFaceProfileService from './visitorFaceProfile.service.js';
import { checkIsAdmin } from '../../middlewares/rbac.middleware.js';

class VisitorFaceProfileController {
  async validate(req, res, next) {
    try {
      const data = await visitorFaceProfileService.validateFacePhoto({
        file: req.file,
        requestId: req.requestId || req.headers['x-request-id'] || '',
      });
      res.success(data, 'Visitor face photo is valid');
    } catch (error) {
      next(error);
    }
  }

  async enroll(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const actorId = req.user.id || req.user._id;
      const actorPermissions = req.tenant?.permissions || req.user?.permissions || [];
      const isAdmin = await checkIsAdmin(req);
      const { passId } = req.params;
      const { consentPolicyVersion } = req.body;

      const data = await visitorFaceProfileService.enrollPassFace({
        orgId,
        passId,
        file: req.file,
        consentPolicyVersion,
        actorId,
        actorPermissions,
        isAdmin,
        requestId: req.requestId || req.headers['x-request-id'] || '',
      });

      res.success(data, 'Visitor face enrolled for this pass');
    } catch (error) {
      next(error);
    }
  }

  async verify(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const guardId = req.user.id || req.user._id;
      const { passId } = req.params;

      const data = await visitorFaceProfileService.verifyPassFace({
        orgId,
        passId,
        file: req.file,
        guardId,
        requestId: req.requestId || req.headers['x-request-id'] || '',
      });

      res.success(data, data.matched ? 'Visitor face verified for pass' : 'Visitor face verification completed');
    } catch (error) {
      next(error);
    }
  }

  async gateIdentify(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const guardId = req.user.id || req.user._id;
      const data = await visitorFaceProfileService.gateIdentifyFace({
        orgId,
        file: req.file,
        guardId,
        requestId: req.requestId || req.headers['x-request-id'] || '',
        challengeToken: typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.slice(0, 300) : '',
      });
      res.success(data, data.matched ? 'Gate face matched' : 'No matching visitor or staff face found');
    } catch (error) {
      next(error);
    }
  }

  async getStatus(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const actorId = req.user.id || req.user._id;
      const actorPermissions = req.tenant?.permissions || req.user?.permissions || [];
      const isAdmin = await checkIsAdmin(req);
      const { passId } = req.params;

      const data = await visitorFaceProfileService.getPassFaceStatus(
        orgId,
        passId,
        actorId,
        actorPermissions,
        isAdmin
      );
      res.success(data, 'Visitor face enrollment status retrieved');
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const actorId = req.user.id || req.user._id;
      const actorPermissions = req.tenant?.permissions || req.user?.permissions || [];
      const isAdmin = await checkIsAdmin(req);
      const { passId } = req.params;

      const data = await visitorFaceProfileService.deletePassFace(
        orgId,
        passId,
        actorId,
        actorPermissions,
        isAdmin
      );
      res.success(data, 'Visitor face profile deleted');
    } catch (error) {
      next(error);
    }
  }
}

export default new VisitorFaceProfileController();
