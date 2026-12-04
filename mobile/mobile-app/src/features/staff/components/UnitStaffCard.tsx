import React from 'react';
import { View, Linking } from 'react-native';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { StaffUnitAssociation } from '../services/staffService';
import { Home, Phone, UserMinus } from 'lucide-react-native';
import { getDepartmentLabel } from '../services/staffService';
import { StaffAvatar } from './StaffAvatar';

interface UnitStaffCardProps {
  association: StaffUnitAssociation;
  canManage: boolean;
  onRemove: () => void;
}

export const UnitStaffCard: React.FC<UnitStaffCardProps> = ({
  association,
  canManage,
  onRemove,
}) => {
  const staff = association.technicianId;
  const villa = association.villaId;

  const staffName = staff?.name || 'Staff Member';
  const roleDisplay =
    association.roleOrTrade ||
    staff?.designation ||
    staff?.department ||
    'Household Staff';

  const unitLabel = villa?.unitNumber
    ? `${villa.unitNumber}${villa.blockOrBuilding ? ` (${villa.blockOrBuilding})` : ''}`
    : 'Associated Unit';

  const handleCall = () => {
    if (staff?.phone) {
      const cleanPhone = staff.phone.replace(/[^0-9+]/g, '');
      if (cleanPhone) {
        Linking.openURL(`tel:${cleanPhone}`).catch(() => {});
      }
    }
  };

  return (
    <View className="mb-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs">
      {/* Top Header Row */}
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          <View className="shrink-0">
            <StaffAvatar name={staffName} photoUrl={staff?.photoUrl} size={48} />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-base font-semibold tracking-tight text-foreground" numberOfLines={1}>
              {staffName}
            </Text>
            <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
              {roleDisplay}
            </Text>
          </View>
        </View>

        <StatusBadge
          variant={
            association.status === 'Active'
              ? 'success'
              : association.status === 'Pending'
              ? 'warning'
              : association.status === 'Rejected'
              ? 'danger'
              : 'neutral'
          }
          label={association.status === 'Pending' ? 'Awaiting Acceptance' : association.status}
          size="sm"
          className="shrink-0"
        />
      </View>

      {/* Unit Scope Badge Row */}
      <View className="mt-3 flex-row items-center gap-2 rounded-xl bg-muted px-3 py-2.5">
        <Icon as={Home} size={16} className="text-muted-foreground" />
        <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
          {unitLabel}
        </Text>
        {staff?.department && (
          <View className="shrink-0 rounded-md bg-card px-2 py-0.5">
            <Text className="text-2xs font-semibold text-secondary-foreground">
              {getDepartmentLabel(staff)}
            </Text>
          </View>
        )}
      </View>

      {/* Pending status callout */}
      {association.status === 'Pending' && (
        <View className="mt-3 rounded-xl border border-warning/20 bg-warning-soft p-3">
          <Text className="text-xs font-medium leading-snug text-foreground">
            Staff invitation sent. This staff member must accept the assignment from their Staff Portal before unit privileges become active.
          </Text>
        </View>
      )}

      {/* Schedule / Notes if present */}
      {association.notes ? (
        <Text className="mt-3 text-xs font-medium leading-snug text-muted-foreground" numberOfLines={2}>
          {association.notes}
        </Text>
      ) : null}

      {/* Action Footer */}
      <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        {staff?.phone ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={handleCall}
            className="px-2"
            accessibilityLabel={`Call ${staffName}`}
          >
            <Icon as={Phone} size={16} className="text-primary" />
            <Text className="text-xs font-bold text-primary-ink">
              {staff.phone}
            </Text>
          </Button>
        ) : (
          <View />
        )}

        {canManage && (
          <Button
            variant="destructive-outline"
            size="sm"
            leftIcon={UserMinus}
            onPress={onRemove}
          >
            Remove
          </Button>
        )}
      </View>
    </View>
  );
};

export default UnitStaffCard;
