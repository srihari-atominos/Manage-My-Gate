import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { ContactRound, MessageSquare } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { useResponsive } from '@/lib/theme/responsive';

interface DirectoryBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const DirectoryBannerCard: React.FC<DirectoryBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  className,
}) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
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
        accessibilityRole="button"
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="relative self-center overflow-hidden rounded-3xl bg-card border border-border/60 shadow-xs"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_directory.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_directory_title', 'Resident Directory')}
          />
        </View>
      </TouchableOpacity>

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-2 flex-row items-center justify-between gap-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/directory' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Residents Directory"
          >
            <ContactRound size={16} color={colors.success} />
            <Text className="text-xs font-bold text-foreground">Residents</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/notes' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Community Notes"
          >
            <MessageSquare size={16} color={colors.primary} />
            <Text className="text-xs font-bold text-foreground">Notes</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default DirectoryBannerCard;
