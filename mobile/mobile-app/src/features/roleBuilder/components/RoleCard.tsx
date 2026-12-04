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
        className={`mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs ${className}`}
      >
        {/* Top Header: Avatar + Title & Description (Left) and Overflow Menu (Right) */}
        <View className="flex-row items-start gap-3">
          {/* Circular Avatar */}
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Text className="text-xs font-bold text-primary-ink">
              {getInitials(role?.name)}
            </Text>
          </View>

          {/* Title & Description */}
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-semibold tracking-tight text-foreground"
              numberOfLines={1}
            >
              {i18n.tRole(role?.name, role?.name || t('unnamed_role', 'Unnamed Role'))}
            </Text>

            <Text
              className="mt-0.5 text-xs text-muted-foreground"
              numberOfLines={2}
            >
              {role?.description || t('no_description_provided', 'No description provided.')}
            </Text>
          </View>

          {canEdit || canDelete ? (
            <TouchableOpacity
              onPress={handleMenuPress}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={`More options for ${role?.name}`}
            >
              <Icon as={MoreVertical} size={18} className="text-foreground" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Bottom Section: Scope, Permissions & Metadata Badges */}
        <View className="mt-3 flex-row flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
          <StatusBadge
            label={scopeInfo.label}
            variant={scopeInfo.variant}
            className="py-0.5 px-2"
          />

          {/* Permissions Badge */}
          <View className="flex-row items-center gap-1 rounded-full bg-primary/10 px-2 py-1">
            <Icon as={Lock} size={12} className="text-primary-ink" />
            <Text className="text-2xs font-bold text-primary-ink">
              {permissionsCount} {permissionsCount === 1 ? t('permission_singular', 'Permission') : t('permissions_plural', 'Permissions')}
            </Text>
          </View>

          {/* Staff Role Badge (only if role is actually staff scoped) */}
          {isStaff ? (
            <View className="flex-row items-center gap-1 rounded-full bg-warning-soft px-2 py-1">
              <Text className="text-2xs font-bold text-warning">
                {t('staff_role_badge', 'Staff Member')}
              </Text>
            </View>
          ) : null}

          {/* Shared roles belong to the platform and are read-only here */}
          {role?.isShared ? (
            <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
              <Icon as={Lock} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-bold text-muted-foreground">
                {t('shared_role_badge', 'Shared')}
              </Text>
            </View>
          ) : null}

          {/* Integrations Badge */}
          {mappingsCount > 0 ? (
            <View className="flex-row items-center gap-1 rounded-full bg-success-soft px-2 py-1">
              <Icon as={Plug} size={12} className="text-success" />
              <Text className="text-2xs font-bold text-success">
                {mappingsCount} {mappingsCount === 1 ? t('integration_singular', 'Integration') : t('integrations_plural', 'Integrations')}
              </Text>
            </View>
          ) : null}

          {/* Users Count Badge (if available) */}
          {typeof usersCount === 'number' ? (
            <View className="flex-row items-center gap-1 rounded-full bg-muted px-2 py-1">
              <Icon as={Users} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-semibold text-muted-foreground">
                {usersCount} {usersCount === 1 ? t('user_singular', 'User') : t('users_plural', 'Users')}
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
