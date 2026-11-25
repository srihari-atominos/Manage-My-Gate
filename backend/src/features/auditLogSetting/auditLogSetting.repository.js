import AuditLogSetting from './auditLogSetting.model.js';

export class AuditLogSettingRepository {
  /**
   * Retrieves the system-wide audit log retention settings or creates default.
   */
  async getSettings() {
    let settings = await AuditLogSetting.findOne().sort({ createdAt: -1 });
    if (!settings) {
      settings = await AuditLogSetting.create({
        retentionDays: 30,
        autoDeleteEnabled: true,
      });
    }
    return settings;
  }

  /**
   * Updates the audit log retention settings.
   */
  async updateSettings(updateData) {
    let settings = await AuditLogSetting.findOne().sort({ createdAt: -1 });
    if (!settings) {
      settings = new AuditLogSetting(updateData);
    } else {
      if (updateData.retentionDays !== undefined) {
        settings.retentionDays = Number(updateData.retentionDays);
      }
      if (updateData.autoDeleteEnabled !== undefined) {
        settings.autoDeleteEnabled = Boolean(updateData.autoDeleteEnabled);
      }
      if (updateData.updatedBy !== undefined) {
        settings.updatedBy = updateData.updatedBy;
      }
    }
    return await settings.save();
  }
}

export default new AuditLogSettingRepository();
