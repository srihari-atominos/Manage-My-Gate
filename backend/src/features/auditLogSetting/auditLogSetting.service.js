import auditLogSettingRepository from './auditLogSetting.repository.js';
import auditLogService from '../auditLog/auditLog.services.js';
import HttpError from '../../utils/httpError.utils.js';
import logger from '../../utils/logger.utils.js';

export class AuditLogSettingService {
  constructor() {
    this._cachedRetentionDays = null;
    this._cacheTimestamp = 0;
    this._CACHE_TTL_MS = 60 * 1000; // 1 minute in-memory cache
  }

  /**
   * Returns the current retention duration in days (fast cached read).
   */
  async getRetentionDays() {
    const now = Date.now();
    if (this._cachedRetentionDays !== null && now - this._cacheTimestamp < this._CACHE_TTL_MS) {
      return this._cachedRetentionDays;
    }

    try {
      const settings = await auditLogSettingRepository.getSettings();
      this._cachedRetentionDays = settings?.retentionDays || 30;
      this._cacheTimestamp = now;
      return this._cachedRetentionDays;
    } catch (err) {
      logger.warn('[AuditLogSettingService] Failed to read retentionDays, falling back to 30:', err);
      return 30;
    }
  }

  /**
   * Retrieves full settings object.
   */
  async getSettings() {
    return await auditLogSettingRepository.getSettings();
  }

  /**
   * Updates audit log retention settings and invalidates cache.
   */
  async updateSettings(updateData, actor = null) {
    const retentionDays = Number(updateData.retentionDays);
    if (isNaN(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
      throw new HttpError(400, 'Retention days must be an integer between 1 and 3,650.');
    }

    const payload = {
      retentionDays: Math.floor(retentionDays),
      autoDeleteEnabled: updateData.autoDeleteEnabled !== undefined ? Boolean(updateData.autoDeleteEnabled) : true,
      updatedBy: actor?.userId || actor?._id || actor?.id || null,
    };

    const previousSettings = await auditLogSettingRepository.getSettings();
    const updated = await auditLogSettingRepository.updateSettings(payload);

    // Invalidate in-memory cache
    this._cachedRetentionDays = updated.retentionDays;
    this._cacheTimestamp = Date.now();

    // Log administrative audit event for settings change
    try {
      await auditLogService.logEvent({
        actorId: payload.updatedBy,
        action: 'AUDIT_LOG_RETENTION_SETTINGS_UPDATED',
        targetId: actor?.orgId || null,
        metadata: {
          previousDays: previousSettings?.retentionDays,
          newDays: updated.retentionDays,
          autoDeleteEnabled: updated.autoDeleteEnabled,
        },
        ipAddress: 'System Event',
      });
    } catch (err) {
      logger.error('Failed to write audit log for retention settings change:', err);
    }

    return updated;
  }

  /**
   * Immediately purges logs older than the currently configured retention days.
   */
  async triggerPurge() {
    const retentionDays = await this.getRetentionDays();
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    return await auditLogService.purgeExpiredLogs(cutoffDate);
  }
}

export default new AuditLogSettingService();
