import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useRouter } from '@/src/utils/safeRouter';
import { Users, UserCheck, CalendarClock } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useResponsive } from '@/lib/theme/responsive';

interface StaffBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const StaffBannerCard: React.FC<StaffBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  className,
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const { isTablet } = useResponsive();
  const cardWidth = isTablet ? windowWidth - 64 : Math.min(windowWidth - 32, 560);
  const cardHeight = Math.round((cardWidth - 8) * (732 / 1600));

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={handlePress}
        disabled={!onExplorePress}
        accessibilityRole={onExplorePress ? 'button' : 'image'}
        accessibilityLabel={t('banner_staff_title', 'Staff & Services')}
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="relative self-center overflow-hidden rounded-3xl bg-card border border-border/60 shadow-sm"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_staff.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_staff_title', 'Staff & Services')}
          />
        </View>
      </TouchableOpacity>

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-3 flex-row items-center justify-between gap-2">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/staff/my-staff' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Household Staff"
          >
            <Icon as={UserCheck} size={16} className="text-success" />
            <Text className="shrink text-xs font-bold text-foreground" numberOfLines={1}>My Staff</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/admin/staff/directory' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Staff Directory"
          >
            <Icon as={Users} size={16} className="text-primary" />
            <Text className="shrink text-xs font-bold text-foreground" numberOfLines={1}>Directory</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/admin/staff/attendance' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full bg-card px-3 py-2 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Staff Attendance"
          >
            <Icon as={CalendarClock} size={16} className="text-info" />
            <Text className="shrink text-xs font-bold text-foreground" numberOfLines={1}>Attendance</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default StaffBannerCard;
