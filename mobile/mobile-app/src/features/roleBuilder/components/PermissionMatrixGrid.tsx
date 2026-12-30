import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import {
  Shield,
  Users,
  Settings,
  CreditCard,
  Briefcase,
  FileText,
  MessageSquare,
  Home,
  MapPin,
  Calendar,
  Layers,
  Link2,
} from 'lucide-react-native';
import { Checkbox } from '@/components/forms/Checkbox';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { VisitorManagementConfigCard } from './VisitorManagementConfigCard';

const formatPermissionLabel = (permissionString: string) => {
  const exactLabels: Record<string, string> = {
    'billing:action_center': 'Digital Wallet & Resident Ledger',
    'billing:my_invoices': 'My Invoice',
    'billing:my_dues': 'Resident Invoices & Dues',
    'billing:assessments': 'Assessments',
    'billing:assessment_manager': 'Assessments',
    'billing:ledger': 'Billing Ledger',
    'billing:financial_ledger': 'Financial Ledger',
    'billing:reconciliation_manage': 'Payment Reconciliation',
    'billing:billing_hub': 'Billing Hub',
    'billing:expenses': 'Community Expenses',
    'billing:view_expense': 'Community Expenses',
    'billing:pay_online_expense': 'Community Expenses',
    'billing:dashboard': 'Community Finance',
    'billing:community_finance': 'Community Finance',
    'notices:active_board': 'Resident Feed',
    'notices:polls': 'Community Engagement',
    'notices:manage_notices': 'Manage Engagement',
    'directory:read': 'Community Directory',
    'directory:notes': 'Community Notes',
    'visitor:resident': 'Resident Guest Invites',
    'visitor:guard': 'Security Guard Scanning',
    'visitor:admin': 'Visitor Administration',
    'visitor:admin_console': 'Admin Console',
    'visitor:community_passes': 'Create passes for the community',
    'visitor:blocklist': 'Visitor Blocklist',
    'visitor:security_logs': 'Gate Security Logs',
    'visitor:gate_console': 'Gate Console',
    'visitor:guest_pass': 'Guest Pass',
    'visitor:group_visit': 'Group Visit',
    'visitor:cab_auto': 'Cab / Auto',
    'visitor:delivery': 'Delivery',
    'visitor:service_staff': 'Service / Staff',
  };
  if (!permissionString) return '';
  const normalized = String(permissionString).toLowerCase().replace(/\./g, ':');
  if (exactLabels[normalized]) return exactLabels[normalized];
  if (
    normalized === 'staff:directory' ||
    normalized === 'staff:view' ||
    normalized === 'staff:manage'
  )
    return 'Directory';
  if (normalized === 'staff:attendance') return 'Attendance Logs';
  if (normalized === 'staff:assign_unit') return 'Unit Allocation';
  if (normalized === 'staff:portal' || normalized === 'staff:view_own')
    return 'Staff Portal & Pass';
  const label = (String(permissionString).split(/[:.]/).pop() || '').replace(/_/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
};

const getPermissionDescription = (permissionString: string) => {
  const normalized = String(permissionString).toLowerCase().replace(/\./g, ':');
  switch (normalized) {
    case 'billing:my_invoices':
      return 'Resident invoices, billing dues, and payment history';
    case 'billing:assessments':
    case 'billing:assessment_manager':
      return 'Assessment cycles, rule formulas, and recurring charges';
    case 'billing:ledger':
      return 'Complete invoice ledger, collections status, and settlement records';
    case 'billing:billing_hub':
      return 'Billing management console, demands, and invoicing overview';
    case 'billing:expenses':
      return 'Record community bills, track receipts, and approve disbursements';
    case 'billing:dashboard':
      return 'Executive financial health, net cash flow, reserve runway, and reports';
    case 'billing:action_center':
      return 'Prepaid wallet top-up, dues payments, and personal transaction receipts';
    case 'directory:read':
      return 'Resident and neighbor directory access';
    case 'directory:notes':
      return 'Community notes feed, posting, and reactions';
    case 'visitor:guest_pass':
      return 'Pre-approve individual friends, family, or personal visitors';
    case 'visitor:group_visit':
      return 'Host events, parties, or bulk visitors with a single pass';
    case 'visitor:cab_auto':
      return 'Pre-approve Uber, Ola, or taxi vehicles for gate entry';
    case 'visitor:delivery':
      return 'Quick entry pass for courier and delivery agents';
    case 'visitor:service_staff':
      return 'Long-term recurring entry pass for maid, driver, or technician';
    default:
      return '';
  }
};
export const isPermissionSelected = (
  perm: any,
  selectedIds: string[] = [],
  normalizedSelectedOverride?: Set<string>,
  rawSelectedOverride?: Set<string>
) => {
  if (!perm || !selectedIds || selectedIds.length === 0) return false;
  // Wildcard grant (e.g. Super Admin): every permission is ON.
  if (selectedIds.includes('*')) return true;
  const permValue = String(perm?.name || perm?.code || perm?._id || perm);

  if (permValue.endsWith(':full_access')) {
    const category = permValue.split(':')[0];
    return selectedIds.some((p) => String(p).startsWith(`${category}:`));
  }

  const normalizedSelected =
    normalizedSelectedOverride ||
    new Set(selectedIds.map((id) => String(id).toLowerCase().replace(/\./g, ':')));

  if (Array.isArray(perm?.permissionAliases)) {
    if (perm.permissionAliases.some((alias: string) => normalizedSelected.has(alias.toLowerCase()))) {
      return true;
    }
  }

  if (rawSelectedOverride) {
    if (rawSelectedOverride.has(permValue)) return true;
    if (perm?._id && rawSelectedOverride.has(String(perm._id))) return true;
  } else {
    if (selectedIds.includes(permValue)) return true;
    if (perm?._id && selectedIds.includes(String(perm._id))) return true;
  }

  if (typeof permValue === 'string') {
    const normalizedPerm = permValue.toLowerCase().replace(/\./g, ':');
    const noticeAliases: Record<string, string[]> = {
      'notices:active_board': ['notices:active_board', 'notices:read'],
      'notices:polls': ['notices:polls', 'polls:read', 'polls:vote'],
      'notices:manage_notices': [
        'notices:manage_notices',
        'notices:dashboard',
        'notices:create',
        'notices:update',
        'notices:delete',
        'notices:publish',
        'polls:create',
        'polls:update',
        'polls:delete',
        'polls:publish',
        'polls:close',
      ],
      'staff:directory': ['staff:directory', 'staff:view', 'staff:manage'],
      'staff:attendance': ['staff:attendance'],
      'staff:assign_unit': ['staff:assign_unit'],
      'staff:portal': ['staff:portal', 'staff:view_own'],
      'directory:read': ['directory:read', 'directory.read', 'directory:view', 'community_directory'],
      'directory:notes': ['directory:notes', 'directory.notes', 'community_notes', 'notes:read'],
    };
    if (noticeAliases[normalizedPerm]?.some((alias) => normalizedSelected.has(alias))) {
      return true;
    }

    const dot = permValue.replace(/:/g, '.');
    const colon = permValue.replace(/\./g, ':');
    if (rawSelectedOverride) {
      if (rawSelectedOverride.has(dot) || rawSelectedOverride.has(colon)) return true;
    } else if (selectedIds.includes(dot) || selectedIds.includes(colon)) {
      return true;
    }
  }
  return false;
};

const getCategoryDisplayName = (category: string) => {
  const map: Record<string, string> = {
    visitor: 'Visitor Management',
    amenities: 'Amenities & Booking',
    complaints: 'Complaints & Maintenance',
    notices: 'Notice Board & Polls',
    directory: 'Community Directory',
    digital_wallet: 'Digital Wallet & Ledger',
    billing: 'Billing & Invoices',
    staff: 'Staff Management',
    villas: 'Unit Management',
    users: 'User Management',
    integrations: 'Integration Hub',
    roles: 'Roles & Permissions',
    workspaces: 'Workspaces',
  };
  return map[category] || category.charAt(0).toUpperCase() + category.slice(1);
};

const getCategoryIcon = (category: string) => {
  const map: Record<string, any> = {
    visitor: Users,
    amenities: Calendar,
    complaints: Settings,
    notices: MessageSquare,
    directory: Users,
    digital_wallet: CreditCard,
    billing: CreditCard,
    staff: Users,
    villas: Home,
    users: Briefcase,
    integrations: Link2,
    roles: Shield,
    workspaces: Layers,
  };
  return map[category] || Shield;
};

const CATEGORY_ORDER: Record<string, number> = {
  visitor: 1,
  amenities: 2,
  complaints: 3,
  notices: 4,
  directory: 5,
  digital_wallet: 6,
  billing: 7,
  staff: 8,
  villas: 9,
  users: 10,
  roles: 11,
  workspaces: 12,
  integrations: 13,
};
interface PermissionMatrixGridProps {
  groupedPermissions: Record<string, any[]>;
  selectedIds: string[];
  onSelectAllGroup: (groupCodes: string[], checked: boolean) => void;
  onTogglePermission: (permValue: string, checked: boolean) => void;
  visitorConfig?: any;
  onChangeVisitorConfig?: (config: any) => void;
}

const PermissionMatrixGrid = ({
  groupedPermissions,
  selectedIds,
  onSelectAllGroup,
  onTogglePermission,
  visitorConfig,
  onChangeVisitorConfig,
}: PermissionMatrixGridProps) => {
  const { rawSelectedSet, normalizedSelectedSet } = React.useMemo(() => {
    const raw = new Set<string>();
    const norm = new Set<string>();
    for (const id of selectedIds || []) {
      const str = String(id);
      raw.add(str);
      norm.add(str.toLowerCase().replace(/\./g, ':'));
    }
    return { rawSelectedSet: raw, normalizedSelectedSet: norm };
  }, [selectedIds]);

  const normalizedGroupedPermissions = React.useMemo(() => {
    if (!groupedPermissions) return {};

    // Normalization: detect if groupedPermissions is an Array or array-like object with numeric keys
    let rawGrouped: Record<string, any[]> = {};
    const isArrayLike =
      Array.isArray(groupedPermissions) ||
      (typeof groupedPermissions === 'object' &&
        Object.keys(groupedPermissions).length > 0 &&
        Object.keys(groupedPermissions).every((k) => /^\d+$/.test(k)));

    if (isArrayLike) {
      const items = Array.isArray(groupedPermissions)
        ? groupedPermissions
        : Object.values(groupedPermissions);
      items.forEach((perm: any) => {
        if (!perm) return;
        let feature = (
          perm.feature ||
          perm.category ||
          String(perm.name || '').split(/[:.]/)[0] ||
          'other'
        ).toLowerCase();
        if (
          feature === 'billing' &&
          (perm.action === 'action_center' || String(perm.name || '').includes('action_center'))
        ) {
          feature = 'digital_wallet';
        }
        if (!rawGrouped[feature]) rawGrouped[feature] = [];
        rawGrouped[feature].push(perm);
      });
    } else {
      rawGrouped = groupedPermissions;
    }

    const result: Record<string, any[]> = {};
    Object.entries(rawGrouped).forEach(([categoryKey, perms]) => {
      // If a category key is purely numeric (array index), extract the items and group by item feature
      if (/^\d+$/.test(categoryKey)) {
        (perms || []).forEach((perm: any) => {
          if (!perm) return;
          let feature = (
            perm.feature ||
            perm.category ||
            String(perm.name || '').split(/[:.]/)[0] ||
            'other'
          ).toLowerCase();
          if (
            feature === 'billing' &&
            (perm.action === 'action_center' || String(perm.name || '').includes('action_center'))
          ) {
            feature = 'digital_wallet';
          }
          if (!result[feature]) result[feature] = [];
          result[feature].push(perm);
        });
        return;
      }
      const lowerKey = categoryKey.toLowerCase();
      if (lowerKey === 'polls') {
        result.notices = [...(result.notices || []), ...(perms || [])];
        return;
      }
      const categoryPermissions = perms || [];
      if (lowerKey === 'digital_wallet') {
        result.digital_wallet = [...(result.digital_wallet || []), ...categoryPermissions];
        return;
      }

      if (lowerKey === 'billing') {
        const canonical6BillingItems = [
          {
            name: 'billing:my_invoices',
            label: 'My Invoice',
            permissionAliases: ['billing:my_invoices', 'billing:my_dues'],
            description: 'Resident invoices, billing dues, and payment history',
          },
          {
            name: 'billing:assessments',
            label: 'Assessments',
            permissionAliases: ['billing:assessments', 'billing:assessment_manager'],
            description: 'Assessment cycles, rule formulas, and recurring charges',
          },
          {
            name: 'billing:ledger',
            label: 'Billing Ledger',
            permissionAliases: ['billing:ledger', 'billing:financial_ledger', 'billing:reconciliation_manage'],
            description: 'Complete invoice ledger, collections status, and settlement records',
          },
          {
            name: 'billing:billing_hub',
            label: 'Billing Hub',
            permissionAliases: ['billing:billing_hub'],
            description: 'Billing management console, demands, and invoicing overview',
          },
          {
            name: 'billing:expenses',
            label: 'Community Expenses',
            permissionAliases: [
              'billing:expenses',
              'billing:view_expense',
              'billing:create_expense',
              'billing:record_expense_payment',
              'billing:reconcile_expense_payment',
              'billing:pay_online_expense',
            ],
            description: 'Record community bills, track receipts, and approve disbursements',
          },
          {
            name: 'billing:dashboard',
            label: 'Community Finance',
            permissionAliases: ['billing:dashboard', 'billing:community_finance'],
            description: 'Executive financial health, net cash flow, reserve runway, and reports',
          },
        ];

        const walletPermissions = categoryPermissions.filter(
          (permission) =>
            String(permission.name || permission.code || permission._id || '')
              .toLowerCase()
              .replace(/\./g, ':') === 'billing:action_center'
        );
        result.digital_wallet = [...(result.digital_wallet || []), ...walletPermissions];
        result.billing = canonical6BillingItems;
        return;
      }
      if (lowerKey === 'directory') {
        result.directory = [...(result.directory || []), ...categoryPermissions];
        return;
      }
      result[lowerKey] = categoryPermissions;
    });

    if (!result.directory || result.directory.length === 0) {
      result.directory = [
        { name: 'directory:read', description: 'Resident and neighbor directory access' },
        { name: 'directory:notes', description: 'Community notes feed, posting, and reactions' },
      ];
    }
    return result;
  }, [groupedPermissions]);

  const categories = React.useMemo(() => {
    return Object.keys(normalizedGroupedPermissions)
      .filter((k) => !/^\d+$/.test(k)) // Strictly exclude numeric index keys from category headers
      .sort((a, b) => {
      const orderA = CATEGORY_ORDER[a] || 99;
      const orderB = CATEGORY_ORDER[b] || 99;
      if (orderA === orderB) return a.localeCompare(b);
      return orderA - orderB;
    });
  }, [normalizedGroupedPermissions]);

  if (categories.length === 0) {
    return (
      <View className="items-center justify-center rounded-2xl bg-muted p-4">
        <Text skipTranslate className="text-center text-xs font-medium text-muted-foreground">
          No permissions found in the system matrix.
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-col gap-3">
      {categories.map((category) => {
        if (category === 'sos') return null;
        if (category === 'visitor') {
          return (
            <VisitorManagementConfigCard
              key={category}
              selectedIds={selectedIds}
              visitorConfig={visitorConfig}
              onTogglePermission={onTogglePermission}
              onSelectAllGroup={onSelectAllGroup}
              onChangeVisitorConfig={onChangeVisitorConfig || (() => {})}
            />
          );
        }

        let perms = [...(normalizedGroupedPermissions[category] || [])];

        if (category === 'complaints') {
          const allowed = [
            'dashboard',
            'raise_ticket',
            'complaint_management',
            'track_requests',
            'staff',
            'assignee',
          ];
          perms = perms.filter((p) => {
            const permName = p.name || p.code || p._id || '';
            const action = permName.includes(':')
              ? permName.split(':')[1]
              : permName.includes('.')
                ? permName.split('.')[1]
                : permName;
            return allowed.includes(action.toLowerCase());
          });
        }

        // Administration features use their real CRUD permissions. Do not collapse
        // them into a virtual "Full access" toggle, which grants every action.
        if (['users', 'villas', 'roles', 'workspaces', 'integrations'].includes(category)) {
          const crudOrder = ['create', 'read', 'update', 'delete'];
          perms = perms
            .filter((permission) => {
              const name = String(permission.name || permission.code || permission._id || '')
                .toLowerCase()
                .replace(/\./g, ':');
              return crudOrder.includes(name.split(':')[1]);
            })
            .sort((a, b) => {
              const getAction = (permission: any) =>
                String(permission.name || permission.code || permission._id || '')
                  .toLowerCase()
                  .replace(/\./g, ':')
                  .split(':')[1];
              return crudOrder.indexOf(getAction(a)) - crudOrder.indexOf(getAction(b));
            });
        }

        if (category === 'notices') {
          const allowed = ['active_board', 'polls', 'manage_notices'];
          perms = perms.filter((p) => {
            const permName = p.name || p.code || p._id || '';
            const action = permName.includes(':')
              ? permName.split(':')[1]
              : permName.includes('.')
                ? permName.split('.')[1]
                : permName;
            return allowed.includes(action.toLowerCase());
          });
          const existingActions = perms.map((p) => {
            const name = p.name || p.code || p._id || '';
            return name.includes(':')
              ? name.split(':')[1]
              : name.includes('.')
                ? name.split('.')[1]
                : name;
          });
          if (!existingActions.includes('active_board')) {
            perms.push({ name: 'notices:active_board' });
          }
          if (!existingActions.includes('polls')) {
            perms.push({ name: 'notices:polls' });
          }
          if (!existingActions.includes('manage_notices')) {
            perms.push({ name: 'notices:manage_notices' });
          }
        }

        if (category === 'staff') {
          perms = [
            {
              _id: 'staff:directory',
              name: 'staff:directory',
              description: 'Staff Directory',
            },
            {
              _id: 'staff:attendance',
              name: 'staff:attendance',
              description: 'Attendance Logs',
            },
            {
              _id: 'staff:assign_unit',
              name: 'staff:assign_unit',
              description: 'Unit Allocation',
            },
            {
              _id: 'staff:portal',
              name: 'staff:portal',
              description: 'Staff Portal & Pass',
            },
          ];
        }

        if (category === 'directory') {
          perms = [
            {
              _id: 'directory:read',
              name: 'directory:read',
              description: 'Resident and neighbor directory access',
            },
            {
              _id: 'directory:notes',
              name: 'directory:notes',
              description: 'Community notes feed, posting, and reactions',
            },
          ];
        }

        const groupCodes = perms.map((p) => p.name || p.code || p._id || '');
        const selectedGroupCount = perms.filter((p) =>
          isPermissionSelected(p, selectedIds, normalizedSelectedSet, rawSelectedSet)
        ).length;
        const isAllGroupSelected =
          groupCodes.length > 0 && selectedGroupCount === groupCodes.length;

        const CategoryIcon = getCategoryIcon(category);

        return (
          <View
            key={category}
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {/* Category Header */}
            <View className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
              <View className="min-w-0 flex-1 flex-row items-center gap-3">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-primary/10">
                  <Icon as={CategoryIcon} size={18} className="text-primary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text
                    skipTranslate
                    accessibilityRole="header"
                    className="text-sm font-bold tracking-tight text-foreground">
                    {getCategoryDisplayName(category)}
                  </Text>
                  <Text skipTranslate className="text-2xs font-semibold text-muted-foreground">
                    {selectedGroupCount}/{groupCodes.length}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => onSelectAllGroup(groupCodes, !isAllGroupSelected)}
                activeOpacity={0.7}
                accessibilityRole="button"
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                className="min-h-[2rem] justify-center rounded-full bg-secondary px-3">
                <Text skipTranslate className="text-2xs font-bold text-secondary-foreground">
                  {isAllGroupSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Permission rows */}
            <View>
              {perms.map((perm, idx) => {
                const permValue = perm.name || perm.code || perm._id || '';
                const isChecked = isPermissionSelected(
                  perm,
                  selectedIds,
                  normalizedSelectedSet,
                  rawSelectedSet
                );
                const label = formatPermissionLabel(perm.name || String(permValue));
                const description = getPermissionDescription(perm.name || String(permValue));

                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ selected: !!isChecked }}
                    key={permValue}
                    onPress={() => onTogglePermission(permValue, !isChecked)}
                    activeOpacity={0.7}
                    className={`min-h-[3.25rem] flex-row items-center px-4 py-3 ${
                      idx > 0 ? 'border-t border-border' : ''
                    } ${isChecked ? 'bg-secondary' : ''}`}>
                    <View className="me-3">
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={(val) => onTogglePermission(permValue, !!val)}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text
                        skipTranslate
                        className={`text-start text-xs text-foreground ${
                          isChecked ? 'font-bold' : 'font-semibold'
                        }`}>
                        {label}
                      </Text>
                      {description ? (
                        <Text skipTranslate className="mt-0.5 text-2xs font-medium text-muted-foreground">
                          {description}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
};

export { PermissionMatrixGrid };
export default PermissionMatrixGrid;
