import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { Megaphone, Vote, PlusCircle } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { useResponsive } from '@/lib/theme/responsive';

interface NoticeBoardBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  className?: string;
}

export const NoticeBoardBannerCard: React.FC<NoticeBoardBannerCardProps> = ({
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
        accessibilityLabel={t('banner_notices_title', 'Notice Board & Polls')}
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="relative self-center overflow-hidden rounded-3xl bg-card border border-border/60 shadow-xs"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_notices.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_notices_title', 'Notice Board & Polls')}
          />
        </View>
      </TouchableOpacity>

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-2 flex-row items-center justify-between gap-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/notices/active-board' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Resident Notices Feed"
          >
            <Megaphone size={16} color={colors.danger} />
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{t('notices', 'Notices')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Live Polls & Votes"
          >
            <Vote size={16} color={colors.primary} />
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{t('polls', 'Polls')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement/create' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border/60 bg-card px-3 shadow-xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Publish Broadcast"
          >
            <PlusCircle size={16} color={colors.success} />
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{t('broadcast', 'Broadcast')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default NoticeBoardBannerCard;
