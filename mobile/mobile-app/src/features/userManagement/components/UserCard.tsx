import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/utils';
import { Shield, Phone, Home, MoreVertical, Edit2 } from 'lucide-react-native';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { UserData, AssignedUnit } from '../services/userService';
import { UserOverflowMenu } from './UserOverflowMenu';
import { Button } from '@/components/common/Button';

export interface UserCardProps {
  user: UserData;
  currentUserId?: string;
  onManageRoles: (user: UserData, unit?: AssignedUnit | null) => void;
  onResendInvite?: (user: UserData) => void;
  onDeleteUser: (user: UserData) => void;
  onOpenMenu?: (user: UserData) => void;
  onViewDetails?: (user: UserData) => void;
  onToggleStatus?: (user: UserData) => void;
  className?: string;
}

export const UserCard: React.FC<UserCardProps> = ({
  user,
  currentUserId,
  onManageRoles,
  onResendInvite,
  onDeleteUser,
  onOpenMenu,
  onViewDetails,
  onToggleStatus,
  className = '',
}) => {
  const { t } = useTranslation();
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);

  const isPending = user.status === 'Pending' || user.status === 'Pending Verification';
  const isRejected = user.status === 'Rejected';
  const displayStatus = isRejected ? 'Rejected' : isPending ? 'Pending' : user.status || 'Active';

  const mapStatusVariant = (status: string): StatusVariant => {
    if (status === 'Rejected') return 'danger';
    if (status === 'Pending' || status === 'Pending Verification') return 'warning';
    switch (status) {
      case 'Active':
        return 'success';
      case 'Inactive':
        return 'danger';
      default:
        return 'warning';
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'US';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };
  const globalRolesList = typeof user.role === 'string'
    ? user.role.split(',').map((r) => r.trim()).filter(Boolean)
    : Array.isArray(user.role)
    ? user.role
    : [];

  const toRoleList = (value: unknown): string[] =>
    typeof value === 'string'
      ? value.split(',').map((r) => r.trim()).filter(Boolean)
      : Array.isArray(value)
      ? value.filter(Boolean)
      : [];
  const roles = Array.from(
    new Set([...toRoleList(user.role), ...(user.assignedUnits || []).flatMap((unit) => toRoleList(unit.role))])
  );

  const handleMenuPress = () => {
    if (onOpenMenu) {
      onOpenMenu(user);
    } else {
      setInternalMenuOpen(true);
    }
  };

  return (
    <>
      <View
        className={cn('mb-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs', className)}
      >
        {/* Top Section: Avatar + Details (Left) and Status + Menu Button (Right) */}
        <View className="flex-row items-start gap-3">
          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <Text className="text-sm font-bold text-primary-ink">
              {getInitials(user.name)}
            </Text>
          </View>

          {/* Name, Email */}
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
              {user.name}
            </Text>
            <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {user.email}
            </Text>
          </View>

          <Pressable
            onPress={handleMenuPress}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            className="-me-2 -mt-2 h-touch w-touch shrink-0 items-center justify-center rounded-full active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel={`More options for ${user.name}`}
          >
            <Icon as={MoreVertical} size={20} className="text-muted-foreground" />
          </Pressable>
        </View>

        {/* Status, Phone & Role Row */}
        <View className="mt-3 flex-row flex-wrap items-center gap-2">
          <StatusBadge
            label={displayStatus}
            variant={mapStatusVariant(user.status)}
            size="sm"
          />

          {user.phone ? (
            <View className="flex-row items-center gap-1">
              <Icon as={Phone} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-medium text-muted-foreground">
                {user.phone}
              </Text>
            </View>
          ) : null}

          {globalRolesList.map((roleStr, idx) => (
            <View
              key={idx}
              className="flex-row items-center gap-1 rounded-full bg-secondary px-3 py-1"
            >
              <Icon as={Shield} size={12} className="text-primary" />
              <Text className="text-2xs font-semibold text-secondary-foreground">
                {i18n.tRole(roleStr)}
              </Text>
            </View>
          ))}
        </View>

        {/* Bottom Section: Assigned Villa Units */}
        {user.assignedUnits && user.assignedUnits.length > 0 ? (
          <View className="mt-3 gap-2">
            {user.assignedUnits.map((unit, idx) => (
              <View
                key={idx}
                className="flex-row items-center justify-between gap-2 rounded-xl bg-muted px-3 py-3"
              >
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <Icon as={Home} size={16} className="shrink-0 text-success" />
                  <View className="min-w-0 flex-1 flex-row items-center">
                    <Text
                      className="shrink text-xs font-semibold text-foreground"
                      numberOfLines={1}
                    >
                      {t('unit_label', 'Unit')} {unit.villaNumber} {unit.villaBlock ? `(${unit.villaBlock})` : ''}
                    </Text>
                    {unit.residentType && unit.residentType !== 'None' && (!unit.role || i18n.tRole(unit.residentType) !== i18n.tRole(unit.role)) ? (
                      <Text className="ms-1 shrink-0 text-2xs font-medium text-muted-foreground">
                        | {i18n.tRole(unit.residentType)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {unit.role || (unit.residentType && unit.residentType !== 'None') ? (
                  <View className="shrink rounded-md bg-card px-2 py-1">
                    <Text
                      className="text-center text-2xs font-semibold text-foreground"
                      numberOfLines={2}
                    >
                      {i18n.tRole(unit.role || unit.residentType)}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* Inline Action Buttons */}
        <View className="mt-4 flex-row items-center gap-2 border-t border-border/60 pt-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={Edit2}
            onPress={() => onViewDetails?.(user)}
            className="flex-1"
          >
            Edit Profile
          </Button>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={Shield}
            onPress={() => onManageRoles(user)}
            className="flex-1"
          >
            Permissions
          </Button>
        </View>
      </View>

      {/* Internal Overflow Menu fallback if not controlled externally */}
      {!onOpenMenu && (
        <UserOverflowMenu
          visible={internalMenuOpen}
          onClose={() => setInternalMenuOpen(false)}
          user={user}
          currentUserId={currentUserId}
          onManageRoles={(u) => onManageRoles(u)}
          onViewDetails={onViewDetails}
          onResendInvite={onResendInvite}
          onToggleStatus={onToggleStatus}
          onDeleteUser={onDeleteUser}
        />
      )}
    </>
  );
};

export default UserCard;
