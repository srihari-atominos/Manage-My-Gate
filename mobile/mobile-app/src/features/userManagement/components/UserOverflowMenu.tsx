import React from 'react';
import { View, Pressable } from 'react-native';
import {
  Key,
  Edit2,
  Send,
  Power,
  Trash2,
  type LucideIcon, Home, Eye
} from 'lucide-react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { UserData } from '../services/userService';

export interface UserOverflowMenuProps {
  visible: boolean;
  onClose: () => void;
  user: UserData | null;
  currentUserId?: string;
  onManageRoles: (user: UserData) => void;
  onViewDetails?: (user: UserData) => void;
  onResendInvite?: (user: UserData) => void;
  onToggleStatus?: (user: UserData) => void;
  onDeleteUser: (user: UserData) => void;
}

type MenuTone = 'info' | 'neutral' | 'success' | 'warning' | 'danger';

const MENU_TONE: Record<MenuTone, { tile: string; icon: string; label: string }> = {
  info: { tile: 'bg-info-soft', icon: 'text-info', label: 'text-foreground' },
  neutral: { tile: 'bg-muted', icon: 'text-muted-foreground', label: 'text-foreground' },
  success: { tile: 'bg-success-soft', icon: 'text-success', label: 'text-success' },
  warning: { tile: 'bg-warning-soft', icon: 'text-warning', label: 'text-foreground' },
  danger: { tile: 'bg-card', icon: 'text-danger', label: 'text-danger' },
};

interface MenuRowProps {
  icon: LucideIcon;
  tone: MenuTone;
  label: string;
  description: string;
  onPress: () => void;
  disabled?: boolean;
  first?: boolean;
}

const MenuRow: React.FC<MenuRowProps> = ({ icon, tone, label, description, onPress, disabled, first }) => {
  const styles = MENU_TONE[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={cn(
        'min-h-[3.5rem] flex-row items-center gap-3 px-4 py-3 active:bg-muted',
        !first && 'border-t border-border/60',
        disabled && 'opacity-40'
      )}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <View className={cn('h-10 w-10 shrink-0 items-center justify-center rounded-xl', styles.tile)}>
        <Icon as={icon} size={18} className={styles.icon} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className={cn('text-sm font-semibold', styles.label)}>{label}</Text>
        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{description}</Text>
      </View>
    </Pressable>
  );
};

export const UserOverflowMenu: React.FC<UserOverflowMenuProps> = ({
  visible,
  onClose,
  user,
  currentUserId,
  onManageRoles,
  onViewDetails,
  onResendInvite,
  onToggleStatus,
  onDeleteUser,
}) => {
  const { t } = useTranslation();

  if (!user) return null;

  const isSelf = user.id === currentUserId || user._id === currentUserId;
  const isPending = user.status === 'Pending' || user.status === 'Pending Verification';
  const isRejected = user.status === 'Rejected';
  const isActive = (user.status || 'Active').toLowerCase() === 'active';

  const mapStatusVariant = (status: string): StatusVariant => {
    if (status === 'Rejected') return 'danger';
    if (status === 'Pending' || status === 'Pending Verification') return 'warning';
    if (status === 'Active') return 'success';
    if (status === 'Inactive') return 'neutral';
    return 'warning';
  };

  const getInitials = (name: string) => {
    if (!name) return 'US';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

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
      title={t('user_actions', 'User Actions')}
    >
      <View className="gap-4 py-2">
        {/* User Mini Profile Header */}
        <View className="flex-row items-center gap-3 rounded-2xl bg-muted p-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Text className="text-sm font-bold text-primary-ink">
              {getInitials(user.name)}
            </Text>
          </View>
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
                {user.name}
              </Text>
              <StatusBadge
                label={user.status || 'Active'}
                variant={mapStatusVariant(user.status)}
                size="sm"
              />
            </View>
            <Text className="text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {user.email}
            </Text>
            {user.phone ? (
              <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">
                {user.phone}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Assigned units */}
        {user.assignedUnits && user.assignedUnits.length > 0 ? (
          <View className="gap-1.5">
            {user.assignedUnits.map((unit, idx) => {
              const number = String(unit.villaNumber || '').trim();
              const unitName = number.toLowerCase().startsWith('unit')
                ? number
                : `${t('unit_label', 'Unit')} ${number}`;
              const unitRole = unit.role || (unit.residentType !== 'None' ? unit.residentType : '');
              return (
                <View
                  key={idx}
                  className="flex-row items-center gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20"
                >
                  <Home size={14} color="#10b981" />
                  <View className="flex-1 min-w-0">
                    <Text className="text-xs font-bold text-foreground font-sans">
                      {unitName}
                      {unit.villaBlock ? ` (${unit.villaBlock})` : ''}
                    </Text>
                    {unitRole ? (
                      <Text className="text-[0.6875rem] text-muted-foreground font-sans">{i18n.tRole(unitRole)}</Text>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Menu Options List */}
        <View className="overflow-hidden rounded-2xl border border-border/60 bg-card">
          {/* 1. Manage Roles */}
          <MenuRow
            icon={Key}
            tone="info"
            label={t('role_manage_roles', 'Manage Roles')}
            description={t('assign_permissions_and_access', 'Assign roles & community permissions')}
            onPress={() => handleAction(() => onManageRoles(user))}
            disabled={isSelf}
            first
          />

          {/* 2. View Details / Summary */}
          {onViewDetails ? (
            <MenuRow
              icon={Eye}
              tone="neutral"
              label={t('view_details', 'View Details')}
              description={t('view_user_account_info', 'View full user and unit information')}
              onPress={() => handleAction(() => onViewDetails(user))}
            />
          ) : null}

          {/* 3. Resend Invite (Conditional) */}
          {(isPending || isRejected) && onResendInvite ? (
            <MenuRow
              icon={Send}
              tone="success"
              label={t('resend_invitation', 'Resend Invitation')}
              description={t('send_new_invite_email', 'Send a new onboarding invitation token')}
              onPress={() => handleAction(() => onResendInvite(user))}
            />
          ) : null}

          {/* 4. Deactivate / Activate (if supported) */}
          {onToggleStatus && !isSelf ? (
            <MenuRow
              icon={Power}
              tone="warning"
              label={isActive ? t('deactivate_user', 'Deactivate User') : t('activate_user', 'Activate User')}
              description={
                isActive
                  ? t('suspend_account_access', 'Temporarily suspend community access')
                  : t('restore_account_access', 'Restore full community access')
              }
              onPress={() => handleAction(() => onToggleStatus(user))}
            />
          ) : null}
        </View>

        {/* 5. Delete User (Destructive) */}
        <View className="overflow-hidden rounded-2xl border border-danger/20 bg-danger-soft">
          <MenuRow
            icon={Trash2}
            tone="danger"
            label={t('delete_user', 'Delete User')}
            description={t('permanently_remove_account', 'Remove user profile and unit bindings')}
            onPress={() => handleAction(() => onDeleteUser(user))}
            disabled={isSelf}
            first
          />
        </View>
      </View>
    </BottomSheet>
  );
};

export default UserOverflowMenu;
