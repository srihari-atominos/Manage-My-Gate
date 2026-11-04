import { expandUserPermissions, mapPermission } from '../../utils/permissionMapper.js';

/**
 * The sole capability catalogue for the AI boundary.  Gemini may suggest a
 * tool, but this registry decides whether that tool is even visible or may run.
 * `tenant` is trusted middleware context; callers must never supply it.
 */
const selfService = { any: [] };
const admin = { any: ['*', 'billing:dashboard', 'billing:view_expense'] };

const define = (feature, intent, options = {}) => Object.freeze({
  feature,
  intent,
  required: [],
  optional: [],
  mutation: false,
  confirmationRequired: false,
  tenantScope: 'active_tenant',
  resourceScope: 'self',
  permission: selfService,
  allowResidentFallback: true,
  exposeWhenUnauthorized: false,
  enabled: true,
  ...options,
});

export const AI_OPERATION_REGISTRY = Object.freeze({
  get_community_finance_summary: define('community_finance', 'community_finance', { permission: admin, resourceScope: 'tenant', allowResidentFallback: false, exposeWhenUnauthorized: true }),
  get_personal_expense_summary: define('personal_expenses', 'personal_expense', { permission: { any: ['*', 'billing:action_center', 'billing:my_invoices', 'amenities:my_booking', 'amenities:discover', 'visitor:resident', 'complaints:raise_ticket'] } }),
  prepare_personal_expense: define('personal_expenses', 'personal_expense_create', { required: ['amount'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'billing:action_center', 'billing:my_invoices'] } }),
  preview_receipt_ocr: define('personal_expenses', 'receipt_ocr', { required: ['receiptText'], permission: { any: ['*', 'billing:action_center', 'billing:my_invoices'] } }),
  get_resident_dues_and_invoices: define('billing', 'resident_dues', { permission: { any: ['*', 'billing:my_invoices', 'billing:my_dues'] } }),
  prepare_assessment_creation: define('billing', 'assessment_create', { required: ['name', 'flatAmount'], mutation: true, confirmationRequired: true, permission: admin, resourceScope: 'tenant', allowResidentFallback: false }),
  get_amenities_catalog: define('amenities', 'amenity_inquiry', { permission: { any: ['*', 'amenities:discover', 'amenities:read', 'amenities:my_booking', 'amenities:master'] } }),
  check_amenity_availability: define('amenities', 'amenity_availability', { required: ['amenityName'], permission: { any: ['*', 'amenities:discover', 'amenities:read', 'amenities:my_booking', 'amenities:master'] } }),
  get_amenity_available_slots: define('amenities', 'amenity_availability', { required: ['amenityName'], permission: { any: ['*', 'amenities:discover', 'amenities:read', 'amenities:my_booking', 'amenities:master'] } }),
  get_my_bookings: define('amenities', 'my_bookings', { permission: { any: ['*', 'amenities:my_booking', 'amenities:book', 'amenities:master'] } }),
  prepare_amenity_booking: define('amenities', 'amenity_booking', { required: ['amenityName', 'date'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'amenities:my_booking', 'amenities:book', 'amenities:master'] } }),
  prepare_amenity_booking_cancellation: define('amenities', 'amenity_cancellation', { mutation: true, confirmationRequired: true, permission: { any: ['*', 'amenities:my_booking', 'amenities:book', 'amenities:master'] } }),
  prepare_amenity_creation: define('amenities', 'amenity_create', { required: ['name'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'amenities:master', 'amenities:create', 'amenities:manage'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_my_complaints: define('complaints', 'complaints_helpdesk', { permission: { any: ['*', 'complaints:my_tickets', 'complaints:raise_ticket', 'complaints:complaint_management', 'complaints:assignee'] } }),
  prepare_complaint: define('complaints', 'complaint_create', { required: ['title'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'complaints:raise_ticket', 'complaints:create', 'complaints:complaint_management'] } }),
  prepare_maintenance_request: define('complaints', 'maintenance_create', { required: ['title'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'complaints:raise_ticket', 'complaints:create', 'complaints:complaint_management'] } }),
  prepare_complaint_cancellation: define('complaints', 'complaint_cancel', { required: ['complaintId'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'complaints:my_tickets', 'complaints:raise_ticket', 'complaints:complaint_management'] } }),
  escalate_complaint: define('complaints', 'complaint_escalate', { required: ['complaintId'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'complaints:my_tickets', 'complaints:raise_ticket', 'complaints:complaint_management'] } }),
  reopen_complaint: define('complaints', 'complaint_reopen', { required: ['complaintId'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'complaints:my_tickets', 'complaints:raise_ticket', 'complaints:complaint_management'] } }),
  add_complaint_comment: define('complaints', 'complaint_comment', { required: ['complaintId', 'comment'], mutation: true, confirmationRequired: false, permission: { any: ['*', 'complaints:my_tickets', 'complaints:raise_ticket', 'complaints:complaint_management'] } }),
  get_my_visitor_passes: define('visitor_management', 'visitor_management', { permission: { any: ['*', 'visitor:resident', 'visitor:admin', 'visitor:guard'] } }),
  get_visitor_history: define('visitor_management', 'visitor_history', { permission: { any: ['*', 'visitor:resident', 'visitor:guard', 'visitor:admin'] } }),
  get_pending_gate_approvals: define('visitor_management', 'gate_approvals', { permission: { any: ['*', 'visitor:resident', 'visitor:guard', 'visitor:admin'] } }),
  prepare_visitor_pass: define('visitor_management', 'visitor_pass_create', { required: ['visitorName', 'date'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'visitor:resident', 'visitor:admin'] } }),
  prepare_visitor_pass_revocation: define('visitor_management', 'visitor_pass_revoke', { mutation: true, confirmationRequired: true, permission: { any: ['*', 'visitor:resident', 'visitor:admin'] } }),
  get_community_notices: define('notices', 'community_notices', { permission: { any: ['*', 'notices:active_board', 'notices:read', 'notices:manage_notices'] } }),
  get_notice_details: define('notices', 'notice_details', { permission: { any: ['*', 'notices:active_board', 'notices:read', 'notices:manage_notices'] } }),
  prepare_notice_acknowledgement: define('notices', 'notice_acknowledgement', { mutation: true, confirmationRequired: true, permission: { any: ['*', 'notices:acknowledge', 'notices:active_board', 'notices:read'] } }),
  prepare_notice_creation: define('notices', 'notice_create', { required: ['title', 'description'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'notices:manage_notices', 'notices:create'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_active_polls: define('polls', 'community_polls', { permission: { any: ['*', 'notices:polls', 'polls:read', 'notices:manage_notices'] } }),
  get_poll_details: define('polls', 'poll_details', { permission: { any: ['*', 'notices:polls', 'polls:read', 'notices:manage_notices'] } }),
  prepare_poll_vote: define('polls', 'poll_vote', { mutation: true, confirmationRequired: true, permission: { any: ['*', 'notices:polls', 'polls:vote'] } }),
  prepare_poll_creation: define('polls', 'poll_create', { required: ['question'], mutation: true, confirmationRequired: true, permission: { any: ['*', 'notices:manage_notices', 'polls:create'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  search_staff_directory: define('staff', 'staff_directory', { permission: { any: ['*', 'staff:view', 'staff:directory', 'staff:attendance', 'staff:manage'] }, resourceScope: 'tenant' }),
  get_my_unit_staff: define('staff', 'unit_staff', { permission: { any: ['*', 'staff:view', 'staff:directory', 'staff:attendance', 'staff:manage', 'staff:assign_unit', 'staff:view_own'] }, allowResidentFallback: true }),
  get_active_staff_attendance: define('staff', 'staff_attendance', { permission: { any: ['*', 'staff:attendance', 'staff:manage'] }, resourceScope: 'tenant' }),
  get_my_household_members: define('household', 'household_members'),
  get_my_vehicles_and_parking: define('household', 'household_vehicles'),
  get_my_settings_and_preferences: define('settings', 'user_settings'),
  get_admin_analytics_summary: define('admin_analytics', 'admin_analytics', { permission: admin, resourceScope: 'tenant', allowResidentFallback: false, exposeWhenUnauthorized: true }),
  get_admin_security_summary: define('admin_security', 'admin_security_overview', { permission: admin, resourceScope: 'tenant', allowResidentFallback: false }),
  get_admin_users_overview: define('admin_security', 'admin_user_management', { permission: { any: ['*', 'users:read', 'users:view', 'users:manage', 'user:admin'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_unit_management_summary: define('admin_security', 'admin_unit_management', { permission: { any: ['*', 'villas:read', 'villas:view', 'villas:manage', 'units:view'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_role_builder_summary: define('admin_security', 'admin_role_builder', { permission: { any: ['*', 'roles:read', 'roles:manage', 'roles:view'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_security_gate_status: define('admin_security', 'security_gate_console', { permission: { any: ['*', 'visitor:guard', 'visitor:admin', 'gate:console'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_visitor_blacklist_summary: define('admin_security', 'security_blacklist', { permission: { any: ['*', 'blacklist:view', 'blacklist:manage', 'visitor:admin', 'visitor:guard'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_audit_logs_summary: define('admin_security', 'admin_audit_logs', { permission: { any: ['*', 'audit:view', 'audit:read', 'audit_logs:read'] }, resourceScope: 'tenant', allowResidentFallback: false }),
  get_workspace_settings_summary: define('admin_security', 'admin_workspace_settings', { permission: admin, resourceScope: 'tenant', allowResidentFallback: false }),
  get_wallet_balance: define('wallet', 'wallet_balance', { permission: { any: ['*', 'billing:action_center', 'amenities:wallet'] } }),
  get_wallet_transactions: define('wallet', 'wallet_transactions', { permission: { any: ['*', 'billing:action_center', 'amenities:wallet'] } }),
  get_my_notifications: define('notifications', 'notifications'),
  prepare_notifications_mark_read: define('notifications', 'notifications_mark_read', { mutation: true, confirmationRequired: true }),
  get_issue_reports: define('issue_reports', 'issue_reports_list'),
  prepare_issue_report: define('issue_reports', 'issue_report_create', { mutation: true, confirmationRequired: true }),
  get_emergency_contacts: define('directory', 'emergency_contacts'),
  confirm_pending_action: define('assistant', 'confirm_pending_action', { mutation: true, confirmationRequired: false, resourceScope: 'action_owner' }),
  cancel_pending_action: define('assistant', 'cancel_pending_action', { mutation: true, confirmationRequired: false, resourceScope: 'action_owner' }),
  navigate_to_screen: define('navigation', 'navigation'),
  // Product decision: no feedback collection or automatic learning.
  submit_ai_feedback: define('assistant', 'ai_feedback', { enabled: false }),
});

export function getEffectivePermissions(user, tenant) {
  const raw = Array.isArray(user?.permissions)
    ? user.permissions
    : (Array.isArray(tenant?.permissions) ? tenant.permissions : []);
  return expandUserPermissions(raw.map(mapPermission));
}

export function getOperation(toolName) {
  return AI_OPERATION_REGISTRY[toolName] || null;
}

export function isOperationAuthorized(toolName, user, tenant) {
  const operation = getOperation(toolName);
  const orgId = tenant?.orgId || tenant?._id || user?.orgId || user?.tenantId;
  if (!operation || !operation.enabled || !user || !orgId) return false;

  // Platform super admins retain universal system-wide access
  if (user.isPlatform === true || tenant?.isPlatform === true || user.role === 'Platform Super Admin') return true;

  const rawPermissions = Array.isArray(user?.permissions)
    ? user.permissions
    : (Array.isArray(tenant?.permissions) ? tenant.permissions : (Array.isArray(user?.tenantPermissions) ? user.tenantPermissions : null));

  // If the user's role has explicit permissions assigned from Role Builder (e.g. array of permissions),
  // they are strictly bounded by those permissions. Unchecked features in Role Builder are NOT permitted,
  // even if the user's role name is "Community Admin" or "Admin".
  if (Array.isArray(rawPermissions)) {
    const permissions = new Set(expandUserPermissions(rawPermissions.map(mapPermission)));
    if (permissions.has('*') || permissions.has('all')) return true;

    const allowed = operation.permission?.any || [];
    // Operations with no specific permission requirements (self-service, action confirmation, navigation)
    if (allowed.length === 0) return true;

    return allowed.some((permission) => permissions.has(permission));
  }

  // Fallback ONLY for legacy test/demo users whose role was never configured with any permissions field
  if (['Admin', 'Community Admin', 'Super Admin'].includes(user.role)) return true;

  const role = String(user.role || '').toLowerCase();
  return operation.allowResidentFallback && (!role || /resident|tenant|owner|family/.test(role));
}

export function canAttemptOperation(toolName, user, tenant) {
  const operation = getOperation(toolName);
  return Boolean(operation && (isOperationAuthorized(toolName, user, tenant) || operation.exposeWhenUnauthorized));
}

export function getAuthorizedOperations(user, tenant) {
  return Object.entries(AI_OPERATION_REGISTRY)
    .filter(([toolName]) => isOperationAuthorized(toolName, user, tenant))
    .map(([toolName, operation]) => ({ toolName, ...operation }));
}
