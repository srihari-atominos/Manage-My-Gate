import staffFaceProfileService from './staffFaceProfile.service.js';

class StaffFaceProfileController {
  async enroll(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const actorId = req.user.id || req.user._id;
      const { technicianId } = req.params;
      const { consentPolicyVersion, consentMethod } = req.body;

      const data = await staffFaceProfileService.enrollFace({
        orgId,
        technicianId,
        file: req.file,
        consentPolicyVersion,
        consentMethod: consentMethod || 'ADMIN_ASSISTED_IN_APP',
        actorId,
        requestId: req.requestId || req.headers['x-request-id'] || '',
      });

      res.success(data, 'Staff face enrolled successfully');
    } catch (error) {
      next(error);
    }
  }

  async identify(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const guardId = req.user.id || req.user._id;

      const data = await staffFaceProfileService.identifyFace({
        orgId,
        file: req.file,
        guardId,
        requestId: req.requestId || req.headers['x-request-id'] || '',
      });

      res.success(data, data.matched ? 'Staff face identified' : 'Face identification completed');
    } catch (error) {
      next(error);
    }
  }

  async getStatus(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const { technicianId } = req.params;
      const data = await staffFaceProfileService.getEnrollmentStatus(orgId, technicianId);
      res.success(data, 'Face enrollment status retrieved');
    } catch (error) {
      next(error);
    }
  }

  async remove(req, res, next) {
    try {
      const orgId = req.tenant.orgId;
      const actorId = req.user.id || req.user._id;
      const { technicianId } = req.params;
      const data = await staffFaceProfileService.deleteFaceProfile(orgId, technicianId, actorId);
      res.success(data, 'Staff face profile deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export default new StaffFaceProfileController();
