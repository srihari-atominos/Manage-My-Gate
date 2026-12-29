import { AppFeatureItem } from '../features/dashboard/dashboardCatalog';

export interface UserLike {
  id?: string;
  _id?: string;
  role?: string;
  activeRole?: string;
  roles?: any[];
  permissions?: string[];
  allowedFeatures?: string[];
  isPlatform?: boolean;
}

/**
 * Normalizes and extracts the active role name from user session object
 */
export const getUserRoleName = (user: UserLike | null | undefined): string => {
  if (!user) return '';
  if (user.role && typeof user.role === 'string') {
    return user.role.trim();
  }
  if (user.activeRole && typeof user.activeRole === 'string') {
    return user.activeRole.trim();
  }
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    const firstRole = user.roles[0];
    if (typeof firstRole === 'string') return firstRole.trim();
    if (typeof firstRole === 'object' && firstRole?.name) return String(firstRole.name).trim();
  }
  return '';
};

export const hasPermission = (user: UserLike | null | undefined, permission: string): boolean => {
  if (!user || !permission) return false;
  if (user.isPlatform === true) return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (perms.includes('*') || perms.includes('all') || perms.includes('platform:super_admin')) {
    return true;
  }
  const target = permission.trim().toLowerCase();
  const targetDot = target.replace(':', '.');
  return perms.some((p) => {
    const norm = String(p || '').trim().toLowerCase();
    return norm === target || norm === targetDot;
  });
};

/**
 * Determines whether user holds administrative privileges (SuperAdmin or Community Admin)
 */
export const checkIsAdmin = (user: UserLike | null | undefined): boolean => {
  if (!user) return false;
  if (user.isPlatform === true) return true;

  const permissions = user.permissions || [];
  if (
    permissions.includes('platform:super_admin') ||
    permissions.includes('*') ||
    permissions.includes('all') ||
    permissions.includes('admin:*') ||
    permissions.includes('owner:*')
  ) {
    return true;
  }

  const roleName = getUserRoleName(user).toLowerCase();
  const adminRoleNames = [
    'platform super admin',
    'superadmin',
    'super admin',
    'community admin',
    'admin',
    'administrator',
  ];

  return adminRoleNames.includes(roleName);
};

/**
 * Checks whether user holds Security Guard / Security role
 */
export const checkIsSecurityRole = (user: UserLike | null | undefined): boolean => {
  if (!user) return false;
  const roleName = getUserRoleName(user).toLowerCase();
  const securityRoleKeywords = [
    'security guard',
    'security',
    'guard',
    'security supervisor',
    'gate guard',
    'security officer',
    'gatekeeper',
  ];
  if (securityRoleKeywords.some((keyword) => roleName.includes(keyword))) {
    return true;
  }

  const permissions = user.permissions || [];
  return (
    permissions.includes('visitor:guard') ||
    permissions.includes('visitor:admin') ||
    permissions.includes('amenities:scanner') ||
    permissions.includes('amenities:security_logs') ||
    permissions.includes('visitor_gate_console')
  );
};

// Permission synonyms and equivalencies mapping for Role Builder permission keys
const PERMISSION_SYNONYMS: Record<string, string[]> = {
  // Visitor & Gate Security
  'visitor:guard': ['visitor:guard', 'visitor.guard', 'visitor:admin', 'visitor', 'gate:console', 'visitor_gate_console'],
  // Admin consoles need an admin grant: a guard's visitor:guard / gate-console grant must not unlock them.
  'visitor:admin': ['visitor:admin', 'visitor.admin', 'visitor', 'visitor_admin_dashboard', 'visitor_community_passes', 'visitor_admin_logs'],
  'visitor:resident': ['visitor:resident', 'visitor.resident', 'visitor', 'visitor_resident_passes', 'visitor_passes', 'visitor:view', 'visitor:read', 'visitor_gate_console'],

  // Notice Board
  'notices:active_board': ['notices:active_board', 'notices.active_board', 'active_board', 'resident_feed', 'notices_active_board', 'notices:read', 'notices.read', 'notices:view', 'notices.view', 'notices', 'notice_board'],
  'notices:dashboard': ['notices:dashboard', 'notices:read', 'notices.read', 'notices:view', 'notices'],
  'notices:manage_notices': ['notices:manage_notices', 'notices.manage_notices', 'manage_notices', 'manage_engagement', 'notices:create', 'notices:update', 'notices.create', 'notices.update', 'notices'],
  'notices:polls': ['notices:polls', 'notices.polls', 'polls', 'community_engagement'],

  // Complaints & Maintenance
  'complaints:track_requests': ['complaints:track_requests', 'complaints:raise_ticket', 'complaints:view', 'complaints.view', 'complaints:read', 'complaints.read', 'complaints:create', 'complaints'],
  'complaints:raise_ticket': ['complaints:raise_ticket', 'complaints:create', 'complaints.create', 'complaints:track_requests', 'complaints'],
  'complaints:dashboard': ['complaints:dashboard', 'complaints:view', 'complaints:reports', 'complaints'],
  'complaints:complaint_management': ['complaints:complaint_management', 'complaints:update', 'complaints:assign', 'complaints'],
  'complaints:staff': ['complaints:staff', 'complaints:update', 'complaints'],
  'complaints:assignee': ['complaints:assignee', 'complaints:update', 'complaints'],

  // Amenities & Facilities
  'amenities:scanner': ['amenities:scanner', 'amenities.scanner', 'amenities:guard', 'amenities.guard'],
  'amenities:security_logs': ['amenities:security_logs', 'amenities.security_logs', 'amenities:guard', 'amenities.guard'],
  'amenities:discover': ['amenities:discover', 'amenities.discover', 'amenities:resident', 'amenities.resident', 'amenities:read', 'amenities.read'],
  'amenities:my_booking': ['amenities:my_booking', 'amenities.my_booking', 'amenities:book', 'amenities.book', 'amenities:resident', 'amenities.resident'],
  'amenities:wallet': ['amenities:wallet', 'amenities.wallet', 'amenities:resident', 'amenities.resident'],
  'amenities:master': ['amenities:master', 'amenities.master', 'amenities:amenities', 'amenities.amenities', 'amenities:admin', 'amenities.admin', 'amenities:create', 'amenities:update', 'amenities:delete'],
  'amenities:admin_calendar': ['amenities:admin_calendar', 'amenities:admin_calander', 'amenities.admin_calander', 'amenities:booking_queue', 'amenities:amenities', 'amenities:admin', 'amenities.admin'],
  'amenities:admin_calander': ['amenities:admin_calander', 'amenities:admin_calendar', 'amenities.admin_calander', 'amenities:booking_queue', 'amenities:amenities', 'amenities:admin', 'amenities.admin'],
  'amenities:booking_queue': ['amenities:booking_queue', 'amenities:admin_calendar', 'amenities:admin_calander', 'amenities.admin_calander', 'amenities:amenities', 'amenities:admin', 'amenities.admin'],
  'amenities:maintenance': ['amenities:maintenance', 'amenities.maintenance', 'amenities:admin', 'amenities.admin'],
  'amenities:settings': ['amenities:settings', 'amenities.settings', 'amenities:admin', 'amenities.admin'],
  'amenities:dashboard': ['amenities:dashboard', 'amenities.dashboard', 'amenities:admin', 'amenities.admin'],
  'amenities:ledgers': ['amenities:ledgers', 'amenities.ledgers', 'amenities:admin', 'amenities.admin'],

  // Billing & Invoices
  'billing:billing_hub': ['billing:billing_hub', 'billing:dashboard', 'billing:view', 'billing:read', 'billing'],
  'billing:my_dues': ['billing:my_dues', 'billing:action_center', 'billing:view', 'billing'],
  'billing:assessments': ['billing:assessments', 'billing:assessment_manager', 'billing:view', 'billing'],
  'billing:ledger': ['billing:ledger', 'billing:dashboard', 'billing:view', 'billing'],
  'billing:my_invoices': ['billing:my_invoices', 'billing:action_center', 'billing:view', 'billing'],
  'billing:action_center': ['billing:action_center', 'billing:my_dues', 'billing:my_invoices', 'billing:view', 'billing:read', 'billing'],
  'billing:assessment_manager': ['billing:assessment_manager', 'billing:assessments', 'billing:view', 'billing'],
  'billing:dashboard': ['billing:dashboard', 'billing:billing_hub', 'billing:ledger', 'billing:view', 'billing'],

  'billing:pay_online_expense': ['billing:pay_online_expense', 'billing.pay_online_expense', 'billing:create_expense', 'billing:record_expense_payment'],

  // Administration & Security
  'villas:read': ['villas:read', 'villas.read', 'villas:view', 'villas', 'units:read', 'admin_villas'],
  'users:read': ['users:read', 'users.read', 'users:view', 'users', 'admin_users'],
  'roles:read': ['roles:read', 'roles.read', 'roles:view', 'roles', 'admin_role_builder'],
  'workspaces:read': ['workspaces:read', 'workspaces.read', 'workspaces:view', 'workspaces', 'admin_workspaces', 'admin_workspace_settings'],
  'settings:read': ['settings:read', 'settings.read', 'settings:view', 'settings', 'admin_app_settings'],
  'integrations:read': ['integrations:read', 'integrations.read', 'integrations:view', 'integrations', 'admin_integrations'],
  'staff:view': ['staff:view', 'staff.view', 'staff:manage', 'staff.manage', 'staff', 'admin_staff', 'admin_staff_directory', 'staff:directory'],
  'staff:manage': ['staff:manage', 'staff.manage', 'staff', 'admin_staff', 'admin_staff_directory'],
  'staff:attendance': ['staff:attendance', 'staff.attendance', 'staff:manage', 'staff.manage', 'admin_staff_attendance'],
  'staff:assign_unit': ['staff:assign_unit', 'staff.assign_unit', 'staff:manage', 'staff.manage', 'resident_staff_associations', 'admin_staff_allocations'],
  'staff:view_own': ['staff:view_own', 'staff.view_own', 'staff_dashboard', 'admin_staff_portal', 'staff:portal'],
  'directory:read': ['directory:read', 'directory.read', 'directory:view', 'directory', 'community_directory'],
  'directory:notes': ['directory:notes', 'directory.notes', 'community_notes', 'notes', 'notes:read'],
};

/**
 * Checks if user's permissions array from Role Builder matches the given item permission or feature ID
 */
const matchesUserPermissions = (
  itemPermission: string | undefined,
  itemId: string,
  userPermissions: string[]
): boolean => {
  if (!userPermissions || userPermissions.length === 0) return false;

  // Wildcard / SuperAdmin permissions
  if (userPermissions.includes('*') || userPermissions.includes('all') || userPermissions.includes('platform:super_admin')) {
    return true;
  }

  // Exact ID match
  if (userPermissions.includes(itemId)) return true;

  // Exact permission string match
  if (itemPermission && userPermissions.includes(itemPermission)) return true;

  // Normalized dot vs colon match (e.g., 'notices.read' matches 'notices:read')
  if (itemPermission && typeof itemPermission === 'string') {
    const dotPerm = itemPermission.replace(':', '.');
    const colonPerm = itemPermission.replace('.', ':');
    if (userPermissions.includes(dotPerm) || userPermissions.includes(colonPerm)) return true;

    // Every Complaints dashboard tile maps one-to-one to its Role Builder
    // checkbox. Do not fall through to broad/legacy synonyms such as
    // `complaints`, `complaints:update`, or `complaints:read`.
    if (STRICT_DASHBOARD_PERMISSIONS.has(itemPermission)) return false;

    // Check module level match (e.g. 'notices' in permissions array)
    // Note: 'staff' has granular sub-features, so only match module prefix if userPermissions has generic 'staff' or 'staff:*'
    const modulePrefix = itemPermission.split(/[:.]/)[0];
    if (userPermissions.includes(modulePrefix) || userPermissions.includes(`${modulePrefix}:*`)) return true;

    // Check synonym map
    const synonyms = PERMISSION_SYNONYMS[itemPermission] || [];
    if (synonyms.some((syn) => userPermissions.includes(syn))) return true;
  }

  return false;
};

// Dashboard tiles must reflect the individual Role Builder checkboxes.
// In particular, a broad legacy "complaints" permission must not expose every
// Complaints & Maintenance tile.
const STRICT_DASHBOARD_PERMISSIONS = new Set([
  'complaints:dashboard',
  'complaints:raise_ticket',
  'complaints:track_requests',
  'complaints:complaint_management',
  'complaints:staff',
  'complaints:assignee',
]);

// Features strictly reserved for resident self-service (hidden from Admin and Guard consoles)
// NOTE: Digital Wallet & Ledger features (wallet, dues, history) are NOT resident-only — see WALLET_LEDGER_FEATURE_IDS.
export const RESIDENT_ONLY_FEATURE_IDS = new Set([
  'visitor_resident_passes',
  'visitor_passes',
]);

// Digital Wallet & Ledger features (Wallet, Dues & Invoices, Financial History). These are available to
// EVERY role (Admin, Guard, Resident, custom) that is granted 'billing:action_center' in Role Builder.
export const WALLET_LEDGER_FEATURE_IDS = new Set([
  'billing_wallet',
  'financial_history',
  'amenities_wallet',
]);

// Exact Role Builder grants ('Digital Wallet' = billing:action_center). Deliberately excludes billing:dashboard synonyms so that
// only an explicit Digital Wallet grant exposes these tiles.
const WALLET_LEDGER_GRANTS = ['billing:my_dues', 'billing:my_invoices', 'billing:billing_hub', 'billing:ledger', 'billing:assessments', 'billing:action_center', 'billing.action_center']; // Keep for backwards compat on legacy tokens

// 'amenities:wallet' is the legacy wallet permission still carried by seeded Resident Owner / Tenant roles.
// It unlocks the wallet tiles only — never billing dues/invoices (the backend rejects those without a billing grant).
const LEGACY_WALLET_GRANTS = ['amenities:wallet', 'amenities.wallet'];
const LEGACY_WALLET_FEATURE_IDS = new Set(['billing_wallet', 'financial_history', 'amenities_wallet']);

const hasWalletLedgerGrant = (itemId: string, permissions: string[]): boolean => {
  if (permissions.includes(itemId) || WALLET_LEDGER_GRANTS.some((grant) => permissions.includes(grant))) return true;
  return LEGACY_WALLET_FEATURE_IDS.has(itemId) && LEGACY_WALLET_GRANTS.some((grant) => permissions.includes(grant));
};

// Features strictly reserved for gate security hardware (hidden from Admin and Resident consoles)
export const GUARD_ONLY_FEATURE_IDS = new Set<string>(['visitor_gate_console']);

// Features allowed for Security Guard
const FALLBACK_SECURITY_FEATURE_IDS = new Set([
  'visitor_gate_console',
  'visitor_admin_logs',
  'amenities_scanner',
  'amenities_security_logs',
  'community_engagement',
  'complaints_track_requests',
  'complaints_raise_ticket',
  'community_directory',
  'community_notes',
]);

// visitor:admin is deliberately absent: it would unlock admin consoles (blacklist, community passes) for guards.
const FALLBACK_SECURITY_PERMISSIONS = new Set([
  'visitor:guard',
  'visitor:resident',
  'amenities:scanner',
  'amenities:security_logs',
  'notices:active_board',
  'notices:read',
  'complaints:track_requests',
  'complaints:raise_ticket',
  'directory:read',
  'directory:notes',
]);

const FALLBACK_RESIDENT_FEATURE_IDS = new Set([
  'visitor_resident_passes',
  'visitor_invite',
  'billing_my_dues',
  'billing_my_invoices',
  'billing_wallet',
  'financial_history',
  'amenities_discover',
  'amenities_my_booking',
  'amenities_wallet',
  'complaints_raise_ticket',
  'complaints_track_requests',
  'community_engagement',
  'notices_active_board',
  'admin_villas',
  'community_directory',
  'community_notes',
  'admin_staff_allocations',
]);

const FALLBACK_RESIDENT_PERMISSIONS = new Set([
  'visitor:resident',
  'billing:my_dues',
  'billing:my_invoices',
  'amenities:discover',
  'amenities:my_booking',
  'amenities:wallet',
  'complaints:raise_ticket',
  'complaints:track_requests',
  'notices:active_board',
  'notices:polls',
  'notices:read',
  'villas:read',
  'staff:assign_unit',
  'directory:read',
  'directory:notes',
]);

/**
 * Billing tiles that open for their own Role Builder checkbox and nothing else. Names listed together
 * are ticked together by that checkbox; the wallet's checkbox ("Digital Wallet & Resident Ledger")
 * also covers a person's own dues. Community admins keep the wider matching below.
 */
const BILLING_TILE_GRANTS: Record<string, string[]> = {
  billing_dashboard: ['billing:billing_hub'],
  billing_action_center: ['billing:ledger', 'billing:financial_ledger'],
  billing_assessment_manager: ['billing:assessments', 'billing:assessment_manager'],
  billing_my_dues: ['billing:my_invoices', 'billing:my_dues', 'billing:action_center'],
  billing_my_invoices: ['billing:my_invoices', 'billing:my_dues', 'billing:action_center'],
  community_finance: ['billing:dashboard', 'billing:community_finance'],
  billing_wallet: ['billing:action_center', 'amenities:wallet'],
  financial_history: ['billing:action_center', 'amenities:wallet'],
};

/**
 * Primary RBAC resolver: strictly respects Role Builder permissions and persona boundaries.
 */

// Each visitor tile has its own Role Builder switch. Roles saved before those switches existed hold only
// the parent grant (visitor:admin / visitor:guard); while a role carries none of the per-feature grants
// it keeps showing everything its parent grant covered. Once any is set, only the ticked ones show.
const VISITOR_FEATURE_PARENT: Record<string, string> = {
  'visitor:admin_console': 'visitor:admin',
  'visitor:community_passes': 'visitor:admin',
  'visitor:blocklist': 'visitor:admin',
  'visitor:security_logs': 'visitor:admin',
  'visitor:gate_console': 'visitor:guard',
};
const VISITOR_FEATURE_PERMS = Object.keys(VISITOR_FEATURE_PARENT);

export const resolveVisitorFeaturePermission = (itemPermission: string | undefined, permissions: string[]): string | undefined => {
  if (!itemPermission || !VISITOR_FEATURE_PARENT[itemPermission]) return itemPermission;
  const norm = permissions.map((p) => String(p).replace('.', ':'));
  const hasAny = VISITOR_FEATURE_PERMS.some((p) => norm.includes(p));
  return hasAny ? itemPermission : VISITOR_FEATURE_PARENT[itemPermission];
};

export const isFeatureAllowedForUser = (
  item: { id: string; permission?: string; categoryKey?: string },
  user: UserLike | null | undefined
): boolean => {
  if (!item) return false;
  const effectiveUser: UserLike = user || { role: 'Resident', permissions: [] };
  if (item.id === 'admin_organizations' || item.id === 'admin_audit_logs') {
    return effectiveUser.isPlatform === true || Boolean(effectiveUser.permissions && (effectiveUser.permissions.includes('platform:super_admin') || effectiveUser.permissions.includes('*')));
  }

  // Community Issue Reports API (/support/reports/community) allows Admin, Community Admin, Facility Manager, and Platform Super Admin roles.
  if (item.id === 'complaints_issue_reports') {
    const roleLower = getUserRoleName(effectiveUser).toLowerCase();
    return (
      checkIsAdmin(effectiveUser) ||
      roleLower.includes('facility manager') ||
      roleLower.includes('facilitymanager') ||
      roleLower.includes('super admin') ||
      roleLower.includes('platform admin')
    );
  }

  const permissions = Array.isArray(effectiveUser.permissions) ? effectiveUser.permissions : [];

  // Personal finances (expense manager) are disabled for Resident Owner, Resident Tenant, staff, guard, admin, and platform users.
  if (item.id === 'personal_expense_manager') {
    return false;
  }

  // Billing Hub and Billing Ledger consoles are strictly reserved for Admins/Accountants/Managers.
  // Resident personas (Resident Owner, Resident Tenant, Resident) are strictly barred from billing_dashboard and billing_action_center (Billing Ledger).
  const roleNameLower = getUserRoleName(effectiveUser).toLowerCase();
  const isResidentPersona = !roleNameLower || roleNameLower.includes('resident') || roleNameLower.includes('owner') || roleNameLower.includes('tenant') || roleNameLower.includes('member');
  if (isResidentPersona && !checkIsAdmin(effectiveUser)) {
    if (item.id === 'billing_dashboard' || item.id === 'billing_action_center' || item.id === 'b-main' || item.permission === 'billing:billing_hub' || item.permission === 'billing:ledger') {
      return false;
    }
  }

  // Super Admin / Platform bypass (full system visibility)
  if (effectiveUser.isPlatform === true || permissions.includes('platform:super_admin') || permissions.includes('*')) {
    return true;
  }

  // STRICT ROLE BUILDER ENFORCEMENT
  // If the Role Builder explicitly assigned permissions (array is not empty), it is the sole source of truth.
  if (permissions.length > 0) {
    const billingGrants = checkIsAdmin(effectiveUser) ? undefined : BILLING_TILE_GRANTS[item.id];
    if (billingGrants) {
      const held = permissions.map((p) => String(p).replace('.', ':'));
      return [item.id, 'billing', 'billing:*', ...billingGrants].some((grant) => held.includes(grant));
    }

    // Special handling for Digital Wallet & Ledger which has multiple overlapping grants
    if (WALLET_LEDGER_FEATURE_IDS.has(item.id)) {
      return hasWalletLedgerGrant(item.id, permissions);
    }
    
    if (!item.permission) {
      // If the dashboard feature does not require a specific permission (e.g. general directory), allow it
      return true;
    }
    const effectivePermission = resolveVisitorFeaturePermission(item.permission, permissions);
    if (effectivePermission !== item.permission && VISITOR_FEATURE_PERMS.includes(item.permission)) {
      return matchesUserPermissions(effectivePermission, item.id, permissions);
    }
    return matchesUserPermissions(item.permission, item.id, permissions);
  }

  // A loaded but empty list means the admin ticked nothing for this role, so it gets nothing. The
  // role-name defaults below are only for a user whose permissions have not been loaded.
  if (user && Array.isArray(user.permissions) && !checkIsAdmin(user)) return false;

  // Community Admin default fallback when no explicit permission array is loaded
  if (checkIsAdmin(effectiveUser) && (item.categoryKey === 'administration_security' || item.categoryKey === 'staff_management')) {
    return true;
  }


  const isAdmin = checkIsAdmin(effectiveUser);
  const isSecurity = checkIsSecurityRole(effectiveUser);

  // 1. Community Admin persona: strictly exclude resident self-service by default
  if (isAdmin) {
    if (RESIDENT_ONLY_FEATURE_IDS.has(item.id)) {
      // Allow if they explicitly have the permission granted in Role Builder
      if (permissions.length > 0 && item.permission) {
        if (!matchesUserPermissions(item.permission, item.id, permissions)) {
          return false;
        }
      } else {
        return false;
      }
    }

    // In GlobalNavModal, keep role-specific amenity item filtering (items prefixed with 'a-')
    if (item.id && item.id.startsWith('a-')) {
      if (['a-discover', 'a-bookings', 'a-wallet', 'a-scanner'].includes(item.id)) {
        if (permissions.length > 0) {
          return permissions.includes(item.permission || '') || permissions.includes('*');
        }
      }
    }

    // Strict evaluation for Amenities: Admin must have the explicit admin amenity permission
    if (item.permission && item.permission.startsWith('amenities:') && permissions.length > 0) {
      return matchesUserPermissions(item.permission, item.id, permissions);
    }

    return true;
  }

  // 2. Security Guard persona: strictly exclude admin consoles and resident booking flows
  if (isSecurity) {
    if (RESIDENT_ONLY_FEATURE_IDS.has(item.id)) return false;
    if (FALLBACK_SECURITY_FEATURE_IDS.has(item.id)) return true;
    if (item.permission && FALLBACK_SECURITY_PERMISSIONS.has(item.permission)) {
      return !item.permission.startsWith('amenities:') || item.permission === 'amenities:scanner' || item.permission === 'amenities:security_logs';
    }
    return false;
  }

  // 3. Resident persona: strictly exclude admin consoles and guard hardware
  if (GUARD_ONLY_FEATURE_IDS.has(item.id)) return false;

  if (item.permission && item.permission.startsWith('amenities:')) {
    const isResidentAmenity =
      item.permission === 'amenities:discover' ||
      item.permission === 'amenities:my_booking' ||
      item.permission === 'amenities:wallet' ||
      item.id === 'amenities_discover' ||
      item.id === 'amenities_my_booking' ||
      item.id === 'amenities_wallet';
    if (!isResidentAmenity) {
      if (permissions.length > 0 && matchesUserPermissions(item.permission, item.id, permissions)) {
        return true;
      }
      return false;
    }
    if (permissions.length > 0) {
      return matchesUserPermissions(item.permission, item.id, permissions);
    }
    return true;
  }

  // 4. Fallback persona validation when explicit permissions array is not provided:
  const roleName = getUserRoleName(effectiveUser).toLowerCase();

  // 4a. Staff / Assignee persona
  if (roleName.includes('staff') || roleName.includes('assignee') || roleName.includes('vendor')) {
    const staffAllowed = [
      'complaints_assignee',
      'complaints_track_requests',
      'complaints_raise_ticket',
      'community_engagement',
      'admin_staff_portal',
    ];
    return staffAllowed.includes(item.id) || item.permission === 'staff:view_own';
  }

  // 4b. Facility / Community Manager persona
  if (roleName.includes('facility') || roleName.includes('manager')) {
    const managerAllowed = [
      'amenities_dashboard',
      'amenities_admin_calendar',
      'amenities_ledgers',
      'amenities_master',
      'amenities_maintenance',
      'amenities_scanner',
      'amenities_security_logs',
      'complaints_dashboard',
      'complaints_complaint_management',
      'complaints_staff',
      'complaints_assignee',
      'community_engagement',
      'community_engagement_manage',
      'visitor_admin_dashboard',
      'visitor_community_passes',
      'visitor_admin_logs',
      'billing_dashboard',
      'billing_ledger',
      'billing_my_invoices',
    ];
    return managerAllowed.includes(item.id);
  }

  // 4c. Resident / Tenant / Owner persona
  const isResidentRole =
    !roleName ||
    roleName.includes('resident') ||
    roleName.includes('tenant') ||
    roleName.includes('member') ||
    roleName.includes('owner');

  if (isResidentRole) {
    if (FALLBACK_RESIDENT_FEATURE_IDS.has(item.id)) return true;
    if (item.permission && FALLBACK_RESIDENT_PERMISSIONS.has(item.permission)) return true;
    return false;
  }

  return false;
};


/**
 * Returns role-appropriate default quick action feature IDs (6 slots)
 */
export const getDefaultQuickActionsForUser = (user: UserLike | null | undefined): string[] => {
  if (checkIsSecurityRole(user)) {
    return [
      'visitor_gate_console',
      'amenities_scanner',
      'community_engagement',
      'complaints_track_requests',
      'complaints_raise_ticket',
      'amenities_security_logs',
    ];
  }

  if (checkIsAdmin(user)) {
    return [
      'admin_users',
      'admin_villas',
      'visitor_admin_dashboard',
      'billing_ledger',
      'community_engagement_manage',
      'amenities_dashboard',
    ];
  }

  // Default Resident Quick Actions (6 slots)
  return [
    'visitor_resident_passes',
    'billing_my_invoices',
    'complaints_track_requests',
    'amenities_discover',
    'community_engagement',
    'complaints_raise_ticket',
  ];
};
