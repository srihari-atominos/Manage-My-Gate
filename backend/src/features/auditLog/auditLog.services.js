import auditLogRepository from './auditLog.repository.js';
import logger from '../../utils/logger.utils.js';

/**
 * Whitelist of important administrative governance actions permitted in Audit Logs.
 * Strictly filters out member-level actions (reactions, comments, voting, acknowledgements).
 */
export const ALLOWED_ADMIN_ACTIONS = new Set([
  // Platform Administrator Operations
  'ORGANIZATION_CREATED',
  'ORG_STATUS_CHANGED',
  'CONTRACT_OWNER_ASSIGNED',
  'PROVISIONING_STARTED',
  'PROVISIONING_COMPLETED',
  'PROVISIONING_FAILED',
  'CRM_INQUIRY_CREATED',
  'CRM_INQUIRY_STATUS_UPDATED',
  'WORKSPACE_MODULE_ENABLED',
  'WORKSPACE_MODULE_DISABLED',
  'MODULE_ACTIVATED',
  'MODULE_DEACTIVATED',

  // Community Administrator Governance Operations
  'NOTICE_CREATED',
  'NOTICE_UPDATED',
  'NOTICE_DELETED',
  'NOTICE_PUBLISHED',
  'NOTICE_EXPIRED',
  'NOTICE_PINNED_TOGGLED',
  'NOTICE_CATEGORY_CREATED',
  'NOTICE_CATEGORY_UPDATED',
  'NOTICE_VERSION_CREATED',
  'POLL_CREATED',
  'POLL_UPDATED',
  'POLL_PUBLISHED',
  'POLL_CLOSED',
  'POLL_DELETED',
  'POLL_FINALIZED',
  'AMENITY_SETTINGS_UPDATED',
  'COMPLAINT_SETTINGS_UPDATED',
  'INTEGRATION_SETTINGS_UPDATED',
  'AUDIT_LOG_RETENTION_SETTINGS_UPDATED',
  'EXPENSE_UPDATED',
  'EXPENSE_CANCELLED',
  'EXPENSE_PAYMENT_RECONCILED',
  'EXPENSE_PAYMENT_VOIDED',
]);

/**
 * Explicit list of member-level events that MUST NEVER be recorded in Audit Logs.
 */
export const EXCLUDED_MEMBER_ACTIONS = new Set([
  'NOTICE_ACKNOWLEDGED',
  'NOTICE_REACTION_ADDED',
  'NOTICE_COMMENTED',
  'POLL_VOTE_ADDED',
  'POLL_VOTE_REMOVED',
]);

export class AuditLogService {
  /**
   * Dispatches event details to repository to insert an audit entry.
   * Enforces that only important Community Admin and Platform Admin actions are logged.
   */
  async logEvent(logData) {
    if (!logData || !logData.action) {
      return null;
    }

    // Immediately reject any member interaction event
    if (EXCLUDED_MEMBER_ACTIONS.has(logData.action)) {
      logger.debug(`[AuditLogService] Discarded member event: ${logData.action}`);
      return null;
    }

    // Ensure action is an authorized administrative action
    if (!ALLOWED_ADMIN_ACTIONS.has(logData.action) && !logData.isAdminAction) {
      logger.debug(`[AuditLogService] Action ${logData.action} is not an authorized admin action; skipping.`);
      return null;
    }

    return await auditLogRepository.create(logData);
  }

  /**
   * Fetches paginated audit logs with a strict 30-day (1-month) retention boundary.
   */
  async getLogs(orgId, page = 1, limit = 10, options = {}) {
    return await auditLogRepository.findAllPaginated(orgId, Number(page), Number(limit), options);
  }

  /**
   * Purges all audit logs older than the retention threshold (defaults to 30 days ago).
   */
  async purgeExpiredLogs(cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    const result = await auditLogRepository.purgeExpiredLogs(cutoffDate);
    logger.info(`[AuditLogService] Purged ${result.deletedCount || 0} audit logs older than ${cutoffDate.toISOString()}`);
    return result;
  }

  /**
   * Enforces retention policy and builds MongoDB TTL index.
   */
  async ensureRetentionPolicy() {
    await auditLogRepository.ensureTTLIndex();
  }
}

export default new AuditLogService();
