/**
 * Role Scope & Tenancy Archetypes (mirrors backend role/roleScope.constants.js).
 * `STAFF` keeps its stored value for existing roles and is presented as Unit Staff (Internal Staff).
 */
export type RoleScope = 'GLOBAL' | 'UNIT' | 'COMMUNITY_STAFF' | 'STAFF';

export const ROLE_SCOPE_VALUES: RoleScope[] = ['GLOBAL', 'UNIT', 'COMMUNITY_STAFF', 'STAFF'];

export interface RoleScopeOption {
  value: RoleScope;
  label: string;
  tag: string;
  description: string;
  defaultPermissions?: string[];
  // Full class strings so NativeWind can detect them at build time.
  selectedCardClass: string;
  titleClass: string;
  tagClass: string;
  tagTextClass: string;
  radioClass: string;
}

export const ROLE_SCOPE_OPTIONS: RoleScopeOption[] = [
  {
    value: 'GLOBAL',
    label: 'Global Scope',
    tag: 'COMMUNITY',
    description: 'Community-wide facility & management access. Unrestricted to any single unit.',
    selectedCardClass: 'bg-info/10 border-info',
    titleClass: 'text-info dark:text-info',
    tagClass: 'bg-info/15',
    tagTextClass: 'text-info dark:text-info',
    radioClass: 'border-info bg-info',
  },
  {
    value: 'UNIT',
    label: 'Unit Scope',
    tag: 'RESIDENTIAL',
    description: 'Bound to specific villas/apartments when onboarding residents.',
    selectedCardClass: 'bg-success/10 border-success',
    titleClass: 'text-success dark:text-success',
    tagClass: 'bg-success/15',
    tagTextClass: 'text-success dark:text-success',
    radioClass: 'border-success bg-success',
  },
  {
    value: 'COMMUNITY_STAFF',
    label: 'Community Staff (Global Staff)',
    tag: 'GLOBAL STAFF',
    description:
      'Community complaints & maintenance, staff portal, gate pass and attendance. Can also serve residents unless set to community only.',
    defaultPermissions: ['complaints:assignee', 'directory:read', 'directory:notes'],
    selectedCardClass: 'bg-primary/10 border-primary',
    titleClass: 'text-primary dark:text-primary',
    tagClass: 'bg-primary/15',
    tagTextClass: 'text-primary dark:text-primary',
    radioClass: 'border-primary bg-primary',
  },
  {
    value: 'STAFF',
    label: 'Unit Staff (Internal Staff)',
    tag: 'INTERNAL STAFF',
    description: 'Works only on the units residents allocate them to. Auto-syncs to Staff Management.',
    defaultPermissions: ['staff:view_own', 'complaints:assignee', 'directory:read', 'directory:notes'],
    selectedCardClass: 'bg-warning/10 border-warning',
    titleClass: 'text-warning dark:text-warning',
    tagClass: 'bg-warning/15',
    tagTextClass: 'text-warning dark:text-warning',
    radioClass: 'border-warning bg-warning',
  },
];

export const isTenantScope = (scope?: string) => scope === 'UNIT' || scope === 'STAFF';

export const getRoleScopeOption = (scope?: string) => ROLE_SCOPE_OPTIONS.find((o) => o.value === scope);

export interface CommunityRolePreset {
  name: string;
  description: string;
  roleScope: RoleScope;
  isTenantRole: boolean;
  permissions?: string[];
  allPermissions?: boolean;
}

export const COMMUNITY_DEFAULT_ROLE_PRESETS: CommunityRolePreset[] = [
  {
    name: 'Community Admin',
    description: 'Community administrator with full access privileges.',
    roleScope: 'GLOBAL',
    isTenantRole: false,
    allPermissions: true,
    permissions: [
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
      'notices:active_board', 'notices:polls', 'notices:manage_notices',
      'polls:read', 'polls:create', 'polls:update', 'polls:delete', 'polls:publish',
      'polls:vote', 'polls:view_voters', 'polls:close', 'polls:export',
      'billing:assessments', 'billing:ledger', 'billing:my_invoices', 'billing:action_center', 'billing:view_expense', 'billing:create_expense', 'billing:record_expense_payment', 'billing:reconcile_expense_payment',
      'workspaces:create', 'workspaces:read', 'workspaces:update', 'workspaces:delete',
      'staff:view', 'staff:manage', 'staff:assign_unit', 'staff:attendance',
      'directory:read', 'directory:notes',
    ],
  },
  {
    name: 'Resident Owner',
    description: 'Villa Owner residing in the community.',
    roleScope: 'UNIT',
    isTenantRole: true,
    permissions: [
      'villas:read',
      'visitor:resident',
      'amenities:discover',
      'amenities:my_booking',
      'amenities:wallet',
      'complaints:raise_ticket',
      'complaints:track_requests',
      'notices:active_board',
      'notices:manage_notices',
      'notices:read',
      'billing:action_center',
      'billing:my_invoices',
      'staff:assign_unit',
      'directory:read',
      'directory:notes',
    ],
  },
  {
    name: 'Resident Tenant',
    description: 'Villa Tenant residing in the community.',
    roleScope: 'UNIT',
    isTenantRole: true,
    permissions: [
      'villas:read',
      'visitor:resident',
      'amenities:discover',
      'amenities:my_booking',
      'amenities:wallet',
      'complaints:raise_ticket',
      'complaints:track_requests',
      'notices:active_board',
      'notices:manage_notices',
      'notices:read',
      'billing:action_center',
      'billing:my_invoices',
      'staff:assign_unit',
      'directory:read',
      'directory:notes',
    ],
  },
  {
    name: 'Family Member',
    description: 'Family member of a resident.',
    roleScope: 'UNIT',
    isTenantRole: true,
    permissions: [
      'villas:read',
      'visitor:resident',
      'amenities:discover',
      'amenities:my_booking',
      'amenities:wallet',
      'complaints:raise_ticket',
      'complaints:track_requests',
      'notices:active_board',
      'notices:manage_notices',
      'notices:read',
      'billing:action_center',
      'billing:my_invoices',
      'staff:assign_unit',
      'directory:read',
      'directory:notes',
    ],
  },
  {
    name: 'Security Guard',
    description: 'Security gate staff for pass and amenity access verification.',
    roleScope: 'GLOBAL',
    isTenantRole: false,
    permissions: [
      'visitor:guard',
      'visitor:gate_console',
      'amenities:scanner',
      'amenities:security_logs',
      'directory:read',
      'directory:notes',
    ],
  },
  {
    name: 'Community Staff',
    description: 'Community maintenance staff for assignee ticket management and directory.',
    roleScope: 'COMMUNITY_STAFF',
    isTenantRole: false,
    permissions: [
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ],
  },
  {
    name: 'Household Staff',
    description: 'Private unit staff with portal pass, assignee console, and community directory access.',
    roleScope: 'STAFF',
    isTenantRole: true,
    permissions: [
      'staff:view_own',
      'complaints:assignee',
      'directory:read',
      'directory:notes',
    ],
  },
];
