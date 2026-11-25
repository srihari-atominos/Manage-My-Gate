import auditLogService from './auditLog.services.js';
import auditLogSettingService from '../auditLogSetting/auditLogSetting.service.js';

export class AuditLogController {
  /**
   * Retrieves and returns paginated list of system audit logs
   */
  async getAll(req, res, next) {
    try {
      const isPlatform = req.tenant?.isPlatform === true;
      const orgId = (isPlatform && req.query.orgId) ? req.query.orgId : req.tenant?.orgId;
      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 10;
      const { startDate, endDate } = req.query;

      const retentionDays = await auditLogSettingService.getRetentionDays();
      const data = await auditLogService.getLogs(orgId, page, limit, {
        startDate,
        endDate,
        retentionDays,
        isPlatformAdmin: isPlatform,
      });
      res.success(data, 'Audit logs retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export default new AuditLogController();
