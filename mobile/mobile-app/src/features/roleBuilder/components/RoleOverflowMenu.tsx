import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import {
  Edit2,
  Lock,
  Copy,
  Trash2,
  Shield,
} from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { RoleData } from '../services/roleService';

export interface RoleOverflowMenuProps {
  visible: boolean;
  onClose: () => void;
  role: RoleData | null;
  onEdit: (role: RoleData) => void;
  onManagePermissions?: (role: RoleData) => void;
  onDuplicate?: (role: RoleData) => void;
  onDelete: (role: RoleData) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export const RoleOverflowMenu: React.FC<RoleOverflowMenuProps> = ({
  visible,
  onClose,
  role,
  onEdit,
  onManagePermissions,
  onDuplicate,
  onDelete,
  canEdit = false,
  canDelete = false,
}) => {
  const { t } = useTranslation();

  if (!role) return null;

  const isSuperAdmin = role.name === 'Super Admin' || role.name === 'Platform Super Admin';
  const memberCount = role.memberCount ?? 0;
  const deleteBlockedReason = role.isLocked
    ? t('role_locked_hint', 'Built-in role: the community needs it, so it cannot be deleted')
    : memberCount > 0
    ? t('role_in_use_hint', 'Assigned to {{count}} member(s). Reassign them first.', { count: memberCount })
    : null;
  const isTenant = !!role.isTenantRole;
  const permissionsCount = Array.isArray(role.permissions) ? role.permissions.length : 0;

  const handleAction = (action: () => void) => {
    onClose();
    setTimeout(() => {
      action();
    }, 150);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('role_actions', 'Role Actions')}
    >
      <View className="gap-4 py-2">
        {/* Role Mini Profile Header */}
        <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-3">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <Icon as={Shield} size={20} className="text-primary" />
          </View>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="min-w-0 flex-1 text-sm font-bold text-foreground" numberOfLines={1}>
                {i18n.tRole(role.name, role.name)}
              </Text>
              <StatusBadge
                label={isTenant ? t('unit_scope', 'UNIT SCOPE') : t('global_role', 'GLOBAL ROLE')}
                variant={isTenant ? 'info' : 'success'}
                className="py-0.5 px-2"
              />
            </View>
            <Text className="mt-0.5 text-xs text-muted-foreground" numberOfLines={2}>
              {role.description || t('no_description_provided', 'No description provided.')}
            </Text>
            <Text className="mt-1 text-2xs font-semibold text-primary-ink">
              {permissionsCount} {t('permissions', 'Permissions')}
            </Text>
          </View>
        </View>

        {/* Options List */}
        <View className="overflow-hidden rounded-2xl border border-border/60 bg-card">
          {/* 1. Edit Role */}
          {canEdit ? <TouchableOpacity
            onPress={() => handleAction(() => onEdit(role))}
            activeOpacity={0.7}
            className="min-h-[56px] flex-row items-center gap-3 border-b border-border/60 px-3.5 py-2.5 active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel={t('edit_role', 'Edit Role')}
          >
            <View className="h-9 w-9 items-center justify-center rounded-lg bg-info-soft">
              <Icon as={Edit2} size={18} className="text-info" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-semibold text-foreground">
                {t('edit_role', 'Edit Role')}
              </Text>
              <Text className="text-2xs text-muted-foreground">
                {t('modify_role_details', 'Update role name, description & scope')}
              </Text>
            </View>
          </TouchableOpacity> : null}

          {/* 2. Manage Permissions */}
          {canEdit ? <TouchableOpacity
            onPress={() =>
              handleAction(() => {
                if (onManagePermissions) {
                  onManagePermissions(role);
                } else {
                  onEdit(role);
                }
              })
            }
            activeOpacity={0.7}
            className="min-h-[56px] flex-row items-center gap-3 border-b border-border/60 px-3.5 py-2.5 active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel={t('manage_permissions', 'Manage Permissions')}
          >
            <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Icon as={Lock} size={18} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-semibold text-foreground">
                {t('manage_permissions', 'Manage Permissions')}
              </Text>
              <Text className="text-2xs text-muted-foreground">
                {t('customize_feature_grants', 'Configure module access and action policies')}
              </Text>
            </View>
          </TouchableOpacity> : null}

          {/* 3. Duplicate Role */}
          {onDuplicate ? (
            <TouchableOpacity
              onPress={() => handleAction(() => onDuplicate(role))}
              activeOpacity={0.7}
              className="min-h-[56px] flex-row items-center gap-3 border-b border-border/60 px-3.5 py-2.5 active:bg-muted"
              accessibilityRole="button"
              accessibilityLabel={t('duplicate_role', 'Duplicate Role')}
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-success-soft">
                <Icon as={Copy} size={18} className="text-success" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-semibold text-foreground">
                  {t('duplicate_role', 'Duplicate Role')}
                </Text>
                <Text className="text-2xs text-muted-foreground">
                  {t('clone_role_config', 'Clone permissions into a new role template')}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* 4. Delete Role */}
          {canDelete && !isSuperAdmin ? (
            <TouchableOpacity
              onPress={() => handleAction(() => onDelete(role))}
              disabled={Boolean(deleteBlockedReason)}
              activeOpacity={0.7}
              style={deleteBlockedReason ? { opacity: 0.5 } : undefined}
              className="min-h-[56px] flex-row items-center gap-3 px-3.5 py-2.5 active:bg-danger-soft"
              accessibilityRole="button"
              accessibilityLabel={t('delete_role', 'Delete Role')}
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-danger-soft">
                <Icon as={Trash2} size={18} className="text-danger" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-sm font-semibold text-danger">
                  {t('delete_role', 'Delete Role')}
                </Text>
                <Text className="text-2xs text-muted-foreground">
                  {deleteBlockedReason ||
                    t('permanently_remove_role', 'Permanently remove role from community registry')}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
};

export default RoleOverflowMenu;
