import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from '@/src/utils/safeRouter';
import { Megaphone, PlusCircle, Vote } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';
import { useTheme } from '@/lib/theme';
import { FeatureBannerCard } from '@/components/ui/FeatureBannerCard';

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

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    }
  };

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <FeatureBannerCard
        id="notices"
        image={require('../../../../assets/images/banners/photo_notices.jpg')}
        title={t('banner_notices_title', 'Notice Board & Polls')}
        subtitle={t('banner_notices_sub', 'Official circulars, live voting & broadcasts.')}
        icon={Megaphone}
        onPress={onExplorePress ? handlePress : undefined}
      />

      {/* Quick Action Navigation Strip */}
      {showQuickPills && (
        <View className="mt-2 flex-row items-center justify-between gap-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/notices/active-board' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card px-3 shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Resident Notices Feed"
          >
            <Megaphone size={16} color={colors.danger} />
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{t('notices', 'Notices')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card px-3 shadow-2xs active:bg-muted"
            accessibilityRole="button"
            accessibilityLabel="Live Polls & Votes"
          >
            <Vote size={16} color={colors.primaryInk} />
            <Text className="text-xs font-bold text-foreground" numberOfLines={1}>{t('polls', 'Polls')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement/create' as any)}
            className="min-h-touch flex-1 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card px-3 shadow-2xs active:bg-muted"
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
