import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { DetailRow } from '@/components/ui/DetailRow';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { StaffMember } from '../services/staffService';
import { ShieldCheck, QrCode } from 'lucide-react-native';
import { StaffAvatar } from './StaffAvatar';
import { formatAadhaarDisplay } from '@/src/utils/aadhaar';

interface StaffProfileCardProps {
  member: StaffMember;
  activeOrgId?: string | null;
  onOpenQrPass?: () => void;
}

const getStatusVariant = (status: string): StatusVariant => {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Pending':
      return 'warning';
    case 'Inactive':
    default:
      return 'neutral';
  }
};

export const StaffProfileCard: React.FC<StaffProfileCardProps> = ({
  member,
  activeOrgId,
  onOpenQrPass,
}) => {
  return (
    <View className="mb-4 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
      {/* Top Profile Summary */}
      <View className="relative items-center border-b border-border/60 pb-4">
        {onOpenQrPass ? (
          <TouchableOpacity
            onPress={onOpenQrPass}
            className="absolute right-0 top-0 z-10 h-touch w-touch items-center justify-center rounded-xl bg-primary/10 active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Open digital gate QR pass"
          >
            <Icon as={QrCode} size={20} className="text-primary-ink" />
          </TouchableOpacity>
        ) : null}
        <View className="mb-3 rounded-full border-2 border-primary/20 p-0.5">
          <StaffAvatar name={member.name} photoUrl={member.photoUrl} size={80} />
        </View>

        <Text accessibilityRole="header" className="text-center text-xl font-bold tracking-tight text-foreground">
          {member.name}
        </Text>

        {member.designation ? (
          <Text className="mt-0.5 text-center text-sm font-medium text-muted-foreground">
            {member.designation}
          </Text>
        ) : (
          <Text className="mt-0.5 text-center text-sm font-medium text-muted-foreground">
            {member.department}
          </Text>
        )}

        <View className="flex-row items-center gap-2 mt-3">
          <StatusBadge
            label={member.status}
            variant={getStatusVariant(member.status)}
            size="md"
          />
          {member.staffCode ? (
            <View className="flex-row items-center gap-1 rounded-full bg-muted px-3 py-1">
              <Icon as={ShieldCheck} size={12} className="text-muted-foreground" />
              <Text className="text-2xs font-semibold text-muted-foreground">
                {member.staffCode}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Specifications & Contact */}
      <View className="pt-3">
        <DetailRow label="Department / Trade" value={member.department} />
        <DetailRow label="Employment Type" value={member.type} />
        {(member.aadhaarNumber || member.authorId) ? (
          <DetailRow
            label="Aadhaar Number"
            value={formatAadhaarDisplay(member.aadhaarNumber || member.authorId, { canViewFull: false })}
          />
        ) : null}
        {member.phone ? <DetailRow label="Phone" value={member.phone} /> : null}
        {member.email ? <DetailRow label="Email" value={member.email} /> : null}
      </View>
    </View>
  );
};

export default StaffProfileCard;


