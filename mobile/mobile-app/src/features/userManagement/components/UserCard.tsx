import React, { useState } from 'react';
import { View, TouchableOpacity, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { Shield, Phone, MoreVertical } from 'lucide-react-native';
import { StatusBadge, StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { UserData, AssignedUnit } from '../services/userService';
import { UserOverflowMenu } from './UserOverflowMenu';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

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
  const reduceMotion = useReducedMotion();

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
      {/* NativeWind classes on Animated.View weren't applied, so the card box lives on a plain View. */}
      <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(220)}>
        <View className={`mb-3 p-4 bg-card border border-border rounded-3xl shadow-sm ${className}`}>
        {/* Top Section: Avatar + Details (Left) and Status + Menu Button (Right) */}
        <View className="flex-row items-start justify-between">
          {/* Left: Avatar + Identity */}
          <View className="flex-row items-start flex-1 me-2">
            {/* Premium Circular Avatar */}
            <View className="w-12 h-12 rounded-full bg-primary/10 border-2 border-primary/20 items-center justify-center me-3.5 shrink-0 shadow-sm">
              <Text className="text-sm font-extrabold text-primary font-sans">
                {getInitials(user.name)}
              </Text>
            </View>

            {/* Name, Email, Phone, Role */}
            <View className="flex-1 mt-0.5">
              <Text
                className="text-[15px] font-bold text-foreground font-sans tracking-tight"
                numberOfLines={1}
              >
                {user.name}
              </Text>

              <Text
                className="text-[13px] text-muted-foreground font-sans mt-0.5"
                numberOfLines={1}
              >
                {user.email}
              </Text>

              {user.phone ? (
                <View className="flex-row items-center mt-1.5">
                  <Phone size={12} className="text-muted-foreground me-1" />
                  <Text className="text-[12px] font-medium text-muted-foreground font-sans">
                    {user.phone}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {/* Right: Status Badge & Overflow Menu Button */}
          <View className="flex-row items-center gap-2 shrink-0">
            <StatusBadge
              label={displayStatus}
              variant={mapStatusVariant(user.status)}
              className="py-1 px-2.5 rounded-full shadow-sm"
            />

            <TouchableOpacity
              onPress={handleMenuPress}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className="w-9 h-9 rounded-full items-center justify-center bg-secondary/80 border border-border/60 active:bg-secondary transition-colors"
              accessibilityRole="button"
              accessibilityLabel={`More options for ${user.name}`}
            >
              <MoreVertical size={18} className="text-foreground" />
            </TouchableOpacity>
          </View>
        </View>

          {roles.length > 0 ? (
            <View className="flex-row items-center flex-wrap gap-1.5 mt-3 ps-[62px]">
              {roles.map((roleStr) => (
                <View
                  key={roleStr}
                  className="max-w-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full flex-row items-center gap-1"
                >
                  <Shield size={10} className="text-primary" />
                  <Text className="shrink text-[10px] font-bold text-primary font-sans">
                    {i18n.tRole(roleStr)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Animated.View>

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
