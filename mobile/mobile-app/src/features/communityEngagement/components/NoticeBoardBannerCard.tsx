import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { Megaphone, Vote, PlusCircle } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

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
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.min(windowWidth - 32, 560);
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
        style={{ width: cardWidth, alignSelf: 'center' }}
      >
        <View
          style={{ width: cardWidth - 8, height: cardHeight }}
          className="rounded-3xl overflow-hidden border border-border/70 shadow-xs bg-card relative self-center"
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
        <View className="flex-row items-center justify-between gap-2 mt-2 px-1">
          <TouchableOpacity
            onPress={() => router.push('/(resident)/notices/active-board' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Resident Notices Feed"
          >
            <Megaphone size={14} className="text-pink-600 dark:text-pink-400" />
            <Text className="text-xs font-bold text-foreground">Notices</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Live Polls & Votes"
          >
            <Vote size={14} className="text-primary" />
            <Text className="text-xs font-bold text-foreground">Polls</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement/create' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Publish Broadcast"
          >
            <PlusCircle size={14} className="text-emerald-600 dark:text-emerald-400" />
            <Text className="text-xs font-bold text-foreground">Broadcast</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default NoticeBoardBannerCard;
