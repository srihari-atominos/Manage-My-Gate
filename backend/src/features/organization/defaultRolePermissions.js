/**
 * Default permissions for the non-admin roles every new community is created with.
 * Shared by organization creation and the E2E seeds so they can never drift apart.
 *
 * Amenity tiers follow the mobile Role Builder: residents get discover / my_booking /
 * wallet, guards get scanner / security_logs. `amenities:amenities` is the admin
 * "Amenity Master" permission and must never be granted to tenant roles.
 */
export const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
  'Community Admin': [
    'users:create', 'users:read', 'users:update', 'users:delete',
    'roles:create', 'roles:read', 'roles:update', 'roles:delete',
    'villas:create', 'villas:read', 'villas:update', 'villas:delete',
    'integrations:create', 'integrations:read', 'integrations:update', 'integrations:delete',
    'amenities:dashboard', 'amenities:admin_calendar', 'amenities:booking_queue', 'amenities:ledgers',
    'amenities:master', 'amenities:maintenance', 'amenities:settings',
    'amenities:discover', 'amenities:my_booking', 'amenities:wallet',
    'amenities:scanner', 'amenities:security_logs',
    'complaints:view', 'complaints:create', 'complaints:update', 'complaints:delete',
    'complaints:assign', 'complaints:dashboard', 'complaints:reports',
    'complaints:calendar', 'complaints:settings', 'complaints:comments',
    'complaints:timeline', 'complaints:export', 'complaints:analytics',
    'complaints:staff', 'complaints:raise_ticket', 'complaints:track_requests',
    'complaints:complaint_management', 'complaints:assignee',
    'visitor:admin', 'visitor:resident', 'visitor:guard',
    'visitor:admin_console', 'visitor:community_passes', 'visitor:blocklist', 'visitor:security_logs', 'visitor:gate_console',
    'visitor:guest_pass', 'visitor:group_visit', 'visitor:cab_auto', 'visitor:delivery', 'visitor:service_staff',
    'notices:active_board', 'notices:polls', 'notices:manage_notices',
    'polls:read', 'polls:create', 'polls:update', 'polls:delete', 'polls:publish',
    'polls:vote', 'polls:view_voters', 'polls:close', 'polls:export',
    'billing:assessments', 'billing:ledger', 'billing:my_invoices', 'billing:action_center', 'billing:view_expense', 'billing:create_expense', 'billing:record_expense_payment', 'billing:reconcile_expense_payment',
    'workspaces:create', 'workspaces:read', 'workspaces:update', 'workspaces:delete',
    'staff:view', 'staff:manage', 'staff:assign_unit', 'staff:attendance',
    'directory:read', 'directory:notes',
  ],
  'Resident Owner': [
    'villas:read',
    'visitor:resident',
    'visitor:guest_pass', 'visitor:group_visit', 'visitor:cab_auto', 'visitor:delivery', 'visitor:service_staff',
    'amenities:discover', 'amenities:my_booking', 'amenities:wallet',
    'complaints:raise_ticket', 'complaints:track_requests',
    'notices:active_board', 'notices:manage_notices', 'notices:read',
    'billing:action_center', 'billing:my_invoices',
    'staff:assign_unit',
    'directory:read', 'directory:notes',
  ],
  'Resident Tenant': [
    'villas:read',
    'visitor:resident',
    'visitor:guest_pass', 'visitor:group_visit', 'visitor:cab_auto', 'visitor:delivery', 'visitor:service_staff',
    'amenities:discover', 'amenities:my_booking', 'amenities:wallet',
    'complaints:raise_ticket', 'complaints:track_requests',
    'notices:active_board', 'notices:manage_notices', 'notices:read',
    'billing:action_center', 'billing:my_invoices',
    'staff:assign_unit',
    'directory:read', 'directory:notes',
  ],
  'Family Member': [
    'villas:read',
    'visitor:resident',
    'visitor:guest_pass', 'visitor:group_visit', 'visitor:cab_auto', 'visitor:delivery', 'visitor:service_staff',
    'amenities:discover', 'amenities:my_booking', 'amenities:wallet',
    'complaints:raise_ticket', 'complaints:track_requests',
    'notices:active_board', 'notices:manage_notices', 'notices:read',
    'billing:action_center', 'billing:my_invoices',
    'staff:assign_unit',
    'directory:read', 'directory:notes',
  ],
  'Security Guard': [
    'visitor:guard',
    'visitor:gate_console',
    'visitor:security_logs',
    'amenities:scanner', 'amenities:security_logs',
    'directory:read', 'directory:notes',
  ],
  'Community Staff': [
    'complaints:assignee',
    'directory:read', 'directory:notes',
  ],
  'Household Staff': [
    'staff:view_own',
    'complaints:assignee',
    'directory:read', 'directory:notes',
  ],
});

/** Admin-only amenity permissions that tenant (resident) roles must never hold. */
export const TENANT_FORBIDDEN_PERMISSIONS = Object.freeze(['amenities:amenities']);
