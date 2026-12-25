import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Lock, Plug, MoreVertical, Users } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { RoleData } from '../services/roleService';
import { RoleOverflowMenu } from './RoleOverflowMenu';

export interface RoleCardProps {
  role: RoleData;
  onEdit: (role: RoleData) => void;
  onDelete: (role: RoleData) => void;
  onOpenMenu?: (role: RoleData) => void;
  onManagePermissions?: (role: RoleData) => void;
  onDuplicate?: (role: RoleData) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  className?: string;
}

export const RoleCard: React.FC<RoleCardProps> = ({
  role,
  onEdit,
  onDelete,
  onOpenMenu,
  onManagePermissions,
  onDuplicate,
  canEdit = false,
  canDelete = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);

  const permissionsCount = Array.isArray(role?.permissions) ? role.permissions.length : 0;
  const mappingsCount = role?.integrationMappings ? Object.keys(role.integrationMappings).length : 0;
  const usersCount = role?.memberCount ?? (role as any)?.usersCount ?? (role as any)?.userCount;

  // Determine scope archetype:
  // 1. If role.roleScope is explicitly set ('GLOBAL' | 'UNIT' | 'COMMUNITY_STAFF' | 'STAFF'), respect it strictly!
  // 2. Only if roleScope is unset, fall back to isTenantRole or legacy keyword heuristic.
  const hasExplicitScope = Boolean(role?.roleScope);
  const isCommunityStaff = role?.roleScope === 'COMMUNITY_STAFF';
  const isStaff = hasExplicitScope
    ? role?.roleScope === 'STAFF'
    : /staff|guard|technician|vendor|maintenance|maid|driver|cook|gardener|electrician|plumber|carpenter|cleaner|housekeeping/i.test(role?.name || '');
  const isUnit = hasExplicitScope
    ? role?.roleScope === 'UNIT'
    : !isStaff && !!role?.isTenantRole;

  const getScopeBadge = () => {
    if (isCommunityStaff) {
      return {
        label: t('community_staff_scope', 'COMMUNITY STAFF'),
        variant: 'gold' as StatusVariant,
      };
    }
    if (isStaff) {
      return {
        label: t('unit_staff_scope', 'UNIT STAFF'),
        variant: 'warning' as StatusVariant,
      };
    }
    if (isUnit) {
      return {
        label: t('unit_scope', 'UNIT SCOPE'),
        variant: 'info' as StatusVariant,
      };
    }
    return {
      label: t('global_role', 'GLOBAL ROLE'),
      variant: 'success' as StatusVariant,
    };
  };

  const getInitials = (name: string) => {
    if (!name) return 'RL';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const handleMenuPress = () => {
    if (onOpenMenu) {
      onOpenMenu(role);
    } else {
      setInternalMenuOpen(true);
    }
  };

  const scopeInfo = getScopeBadge();

  return (
    <>
      <View
        className={`mb-2 rounded-2xl bg-card border border-border px-3 py-3 shadow-xs ${className}`}
      >
        {/* Row 1: avatar, name + scope, overflow menu */}
        <View className="flex-row items-center gap-3">
          <View className="h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Text skipTranslate className="text-2xs font-bold text-primary-ink">
              {getInitials(role?.name)}
            </Text>
          </View>

          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Text className="shrink text-sm font-bold text-foreground" numberOfLines={1}>
                {i18n.tRole(role?.name, role?.name || t('unnamed_role', 'Unnamed Role'))}
              </Text>
              <StatusBadge label={scopeInfo.label} variant={scopeInfo.variant} size="sm" className="shrink-0" />
            </View>
            <Text className="mt-0.5 text-2xs text-muted-foreground" numberOfLines={2}>
              {role?.description || t('no_description_provided', 'No description provided.')}
            </Text>
          </View>

          {canEdit || canDelete ? (
            <TouchableOpacity
              onPress={handleMenuPress}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={`More options for ${role?.name}`}
            >
              <Icon as={MoreVertical} size={16} className="text-foreground" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Row 2: compact metadata chips, aligned under the name */}
        <View className="mt-2 flex-row flex-wrap items-center gap-1.5 ps-12">
          <View className="flex-row items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5">
            <Icon as={Lock} size={11} className="text-primary-ink" />
            <Text className="text-2xs font-bold text-primary-ink">
              {permissionsCount} {permissionsCount === 1 ? t('permission_singular', 'Permission') : t('permissions_plural', 'Permissions')}
            </Text>
          </View>

          {typeof usersCount === 'number' ? (
            <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-0.5">
              <Icon as={Users} size={11} className="text-muted-foreground" />
              <Text className="text-2xs font-semibold text-muted-foreground">
                {usersCount} {usersCount === 1 ? t('user_singular', 'User') : t('users_plural', 'Users')}
              </Text>
            </View>
          ) : null}

          {isStaff ? (
            <View className="flex-row items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5">
              <Text className="text-2xs font-bold text-warning">
                {t('staff_role_badge', 'Staff Member')}
              </Text>
            </View>
          ) : null}

          {/* Shared roles belong to the platform and are read-only here */}
          {role?.isShared ? (
            <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-0.5">
              <Icon as={Lock} size={11} className="text-muted-foreground" />
              <Text className="text-2xs font-bold text-muted-foreground">
                {t('shared_role_badge', 'Shared')}
              </Text>
            </View>
          ) : null}

          {mappingsCount > 0 ? (
            <View className="flex-row items-center gap-1 rounded-full bg-success-soft px-2 py-0.5">
              <Icon as={Plug} size={11} className="text-success" />
              <Text className="text-2xs font-bold text-success">
                {mappingsCount} {mappingsCount === 1 ? t('integration_singular', 'Integration') : t('integrations_plural', 'Integrations')}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Internal Fallback Overflow Menu */}
      {!onOpenMenu && (
        <RoleOverflowMenu
          visible={internalMenuOpen}
          onClose={() => setInternalMenuOpen(false)}
          role={role}
          onEdit={onEdit}
          onManagePermissions={onManagePermissions}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          canEdit={canEdit}
          canDelete={canDelete}
        />
      )}
    </>
  );
};

export default RoleCard;
