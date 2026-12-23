import mongoose from 'mongoose';
import Permission from '../permission/permission.model.js';
import RolePermission from '../rolePermission/rolePermission.model.js';
import Role from '../role/role.model.js';
import OrgMembership from '../orgMembership/orgMembership.model.js';
import notificationService from '../notification/notification.service.js';
import logger from '../../utils/logger.utils.js';
import { getCatalogEntry } from './integrationHub.catalog.js';

/** Roles that pass the Integration Hub permission checks by name (see checkIsAdmin), even without a mapping row. */
const ADMIN_ROLE_NAMES = ['admin', 'community admin', 'super admin', 'superadmin', 'facility manager'];

/** Providers whose change can redirect or expose money. These raise a WARNING alert instead of INFO. */
const SENSITIVE_PROVIDERS = new Set(['banking', 'razorpay']);

const ACTION_TEXT = {
  connected: 'connected',
  updated: 'updated the credentials of',
  relabelled: 'renamed',
  disconnected: 'disconnected',
};

const normalize = (name) => String(name || '').toLowerCase().trim().replace(/[_-]/g, ' ');

/**
 * Every user of the community who can open the Integration Hub: holders of any integrations:* permission or
 * of the roles that act as administrators. Resolved live, so a role edited a minute ago is honoured.
 */
export async function findIntegrationHubUserIds(orgId) {
  const permissions = await Permission.find({ name: { $regex: '^integrations:' } }).select('_id').lean();
  const permissionIds = permissions.map((p) => p._id);

  const mappings = permissionIds.length
    ? await RolePermission.find({ permissionId: { $in: permissionIds } }).select('roleId').lean()
    : [];
  const permittedRoleIds = new Set(mappings.map((m) => String(m.roleId)));

  const orgRoles = await Role.find({ $or: [{ orgId }, { orgId: null }] }).select('_id name orgId').lean();
  const roleIds = orgRoles
    .filter((r) => permittedRoleIds.has(String(r._id)) || ADMIN_ROLE_NAMES.includes(normalize(r.name)))
    .map((r) => r._id);
  if (roleIds.length === 0) return [];

  const memberships = await OrgMembership.find({
    orgId,
    status: 'Active',
    $or: [{ roleId: { $in: roleIds } }, { roleIds: { $in: roleIds } }],
  })
    .select('userId')
    .lean();

  return [...new Set(memberships.map((m) => String(m.userId)).filter(Boolean))];
}

/**
 * Tell every Integration Hub user (except the person who made the change) that an integration was changed.
 * Never throws: a notification problem must not undo or block the change itself.
 *
 * @param {object} p
 * @param {string} p.orgId
 * @param {string} p.actorId     Who made the change.
 * @param {string} p.actorName   Display name, if known.
 * @param {object} p.connection  The connection document (provider, accountLabel).
 * @param {'connected'|'updated'|'relabelled'|'disconnected'} p.action
 * @param {string[]} [p.changedKeys]  Names (never values) of the credential fields that changed.
 * @param {string} [p.extra]     Extra sentence, e.g. "Account ending 1234 → 5678".
 */
export async function notifyIntegrationChange({ orgId, actorId, actorName, connection, action, changedKeys = [], extra = '' }) {
  try {
    const provider = String(connection?.provider || '').toLowerCase();
    const providerName = getCatalogEntry(provider)?.name || provider;
    const sensitive = SENSITIVE_PROVIDERS.has(provider);

    const userIds = (await findIntegrationHubUserIds(orgId)).filter((id) => id !== String(actorId));
    if (userIds.length === 0) return 0;

    const who = actorName || 'A community member';
    const label = connection?.accountLabel ? ` "${connection.accountLabel}"` : '';
    const fields = changedKeys.length ? ` Changed fields: ${changedKeys.join(', ')}.` : '';
    const body =
      `${who} ${ACTION_TEXT[action] || 'changed'} the ${providerName} integration${label}.${fields}` +
      `${extra ? ` ${extra}` : ''} If this was not expected, review the Integration Hub.`;

    const stamp = Date.now();
    await Promise.all(
      userIds.map((recipientId) =>
        notificationService
          .createNotification({
            recipientId: new mongoose.Types.ObjectId(recipientId),
            orgId,
            senderId: actorId || null,
            title: sensitive ? `Security alert: ${providerName} changed` : `Integration changed: ${providerName}`,
            body,
            actionUrl: '/(resident)/admin/integrations',
            type: sensitive ? 'WARNING' : 'INFO',
            metadata: { kind: 'integration_change', provider, action, connectionId: String(connection?._id || '') },
            dedupKey: `integration-${connection?._id}-${action}-${stamp}-${recipientId}`,
          })
          .catch((err) => logger.warn(`[IntegrationHub] notify ${recipientId} failed: ${err.message}`))
      )
    );
    return userIds.length;
  } catch (err) {
    logger.warn(`[IntegrationHub] change notification failed: ${err.message}`);
    return 0;
  }
}

export default { notifyIntegrationChange, findIntegrationHubUserIds };
