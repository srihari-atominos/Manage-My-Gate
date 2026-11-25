import auditLogSettingService from './auditLogSetting.service.js';

export class AuditLogSettingController {
  async getSettings(req, res, next) {
    try {
      const data = await auditLogSettingService.getSettings();
      res.success(data, 'Audit log settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async updateSettings(req, res, next) {
    try {
      const data = await auditLogSettingService.updateSettings(req.body, req.user);
      res.success(data, 'Audit log settings updated successfully');
    } catch (error) {
      next(error);
    }
  }

  async purgeNow(req, res, next) {
    try {
      const result = await auditLogSettingService.triggerPurge();
      res.success(
        { deletedCount: result?.deletedCount || 0 },
        `Successfully purged ${result?.deletedCount || 0} expired audit log(s).`
      );
    } catch (error) {
      next(error);
    }
  }
}

export default new AuditLogSettingController();
