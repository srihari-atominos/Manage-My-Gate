import React from 'react';
import { View, Linking, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { ListCard } from '@/components/ui/ListCard';
import { StatusVariant } from '@/components/ui/StatusBadge';
import { useTranslation, i18n } from '@/src/utils/i18n';
import { DirectoryMember } from '../types/directoryTypes';
import { Phone, PhoneOff, Mail } from 'lucide-react-native';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { maskPhone } from '@/src/utils/maskPhone';

export interface DirectoryContactCardProps {
  member: DirectoryMember;
  onCall?: (phone: string) => void;
  className?: string;
}

export const DirectoryContactCard = ({
  member,
  onCall,
  className,
}: DirectoryContactCardProps) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const hidePhones = useUiPersona() === 'guard';

  const getRoleVariant = (role: string): StatusVariant => {
    switch (role?.toLowerCase()) {
      case 'guard':
      case 'security':
        return 'warning';
      case 'staff':
      case 'maintenance':
        return 'info';
      case 'admin':
      case 'management':
        // The ink "distinguished tier" badge: an office, not an alarm.
        return 'gold';
      case 'resident':
      default:
        return 'success';
    }
  };

  const handlePhonePress = () => {
    if (onCall && member.phone) {
      onCall(member.phone);
    } else if (member.phone) {
      Linking.openURL(`tel:${member.phone.replace(/[^\d+]/g, '')}`).catch(() => {});
    }
  };

  const hasUnit = Boolean(member.unitNumber && member.unitNumber.trim());
  const cleanDesignation =
    member.designation && member.designation.trim().toLowerCase() !== 'none'
      ? member.designation.trim()
      : '';
  const subtitleText = hasUnit
    ? cleanDesignation
      ? `${member.unitNumber} • ${cleanDesignation}`
      : member.unitNumber
    : cleanDesignation;

  return (
    <ListCard
      title={member.name}
      subtitle={subtitleText}
      leftAvatar={member.avatarUrl || undefined}
      leftAvatarFallback={
        !member.avatarUrl ? (member.name ? member.name.charAt(0).toUpperCase() : 'M') : undefined
      }
      status={{
        label: i18n.tRole(member.role, member.role ? member.role.toUpperCase() : 'RESIDENT'),
        variant: getRoleVariant(member.role),
      }}
      showChevron={false}
      className={cn('mb-3 rounded-2xl border-0 p-4 shadow-xs', className)}
    >
      {/* Contact Details Section */}
      {(Boolean(member.phone && member.showPhoneInDirectory !== false) || member.showPhoneInDirectory === false || Boolean(member.email)) && (
        <View className="mt-3 gap-2 border-t border-border pt-3">
          {member.phone && member.showPhoneInDirectory !== false ? (
            <View className="flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                <Phone size={16} color={colors.mutedForeground} />
                <Text className="min-w-0 flex-1 text-xs font-semibold text-foreground" numberOfLines={1}>
                  {hidePhones ? maskPhone(member.phone) : member.phone}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handlePhonePress}
                activeOpacity={0.75}
                className="h-11 w-11 items-center justify-center rounded-full bg-primary active:bg-primary-strong"
                accessibilityRole="button"
                accessibilityLabel={`${t('action_call', 'Call')} ${member.name}`}
              >
                <Phone size={20} color={colors.onPrimary} strokeWidth={2.25} />
              </TouchableOpacity>
            </View>
          ) : member.showPhoneInDirectory === false ? (
            <View className="flex-row items-center gap-2 py-0.5">
              <PhoneOff size={16} color={colors.subtle} />
              <Text className="text-xs font-medium italic text-muted-foreground">
                {t('phone_hidden_by_resident', 'Phone number kept private')}
              </Text>
            </View>
          ) : null}

          {member.email ? (
            <View className="flex-row items-center gap-2">
              <Mail size={16} color={colors.mutedForeground} />
              <Text className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" numberOfLines={2}>
                {member.email}
              </Text>
            </View>
          ) : null}
        </View>
      )}

    </ListCard>
  );
};

export default DirectoryContactCard;

