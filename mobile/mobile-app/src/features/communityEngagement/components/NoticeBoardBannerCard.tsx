import React from 'react';
import { View, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useRouter } from 'expo-router';
import { Megaphone, Vote, PlusCircle, ChevronRight, Bell } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export interface NoticeBannerPreviewItem {
  id: string;
  title: string;
  type?: 'NOTICE' | 'POLL';
  category?: string;
  priority?: string;
  status?: string;
  route?: string;
}

interface NoticeBoardBannerCardProps {
  showQuickPills?: boolean;
  onExplorePress?: () => void;
  activeNoticesCount?: number;
  activePollsCount?: number;
  latestNotice?: NoticeBannerPreviewItem | null;
  className?: string;
}

export const NoticeBoardBannerCard: React.FC<NoticeBoardBannerCardProps> = ({
  showQuickPills = false,
  onExplorePress,
  activeNoticesCount,
  activePollsCount,
  latestNotice,
  className,
}) => {
  const router = useRouter();
  const { t, translateText, tCategoryName } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.min(windowWidth - 32, 560);
  const bannerHeight = Math.round((cardWidth - 8) * (732 / 1600));

  const handlePress = () => {
    if (onExplorePress) {
      onExplorePress();
    } else {
      router.navigate('/(resident)/notices/active-board' as any);
    }
  };

  const handleLatestPress = () => {
    if (latestNotice?.route) {
      router.navigate(latestNotice.route as any);
    } else {
      handlePress();
    }
  };

  const hasCounts =
    typeof activeNoticesCount === 'number' || typeof activePollsCount === 'number';

  return (
    <View className={`w-full mb-3 ${className || ''}`}>
      <View
        style={{ width: cardWidth - 8, alignSelf: 'center' }}
        className="rounded-3xl overflow-hidden border border-border/70 shadow-xs bg-card"
      >
        <TouchableOpacity
          activeOpacity={0.92}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={t('banner_notices_title', 'Notice Board & Polls')}
          style={{ width: cardWidth - 8, height: bannerHeight }}
          className="relative overflow-hidden"
        >
          <Image
            source={require('../../../../assets/images/banners/banner_notices.png')}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            fadeDuration={0}
            accessibilityLabel={t('banner_notices_title', 'Notice Board & Polls')}
          />
        </TouchableOpacity>

        {/* Notice Board Details & Live Summary */}
        <View className="px-4 py-3.5 bg-card border-t border-border/60">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-1 min-w-0">
              <Text className="text-sm font-bold text-foreground text-start" numberOfLines={1}>
                {t('banner_notices_title', 'Notice Board & Polls')}
              </Text>
              <Text className="text-xs text-muted-foreground mt-0.5 text-start" numberOfLines={2}>
                {t(
                  'banner_notices_desc',
                  'Stay updated with official circulars, community announcements, and live polls.'
                )}
              </Text>
            </View>
            {hasCounts && (
              <View className="flex-row items-center gap-1.5 shrink-0">
                {typeof activeNoticesCount === 'number' && (
                  <StatusBadge
                    label={`${activeNoticesCount} ${t('notices', 'Notices')}`}
                    variant="info"
                    size="sm"
                  />
                )}
                {typeof activePollsCount === 'number' && (
                  <StatusBadge
                    label={`${activePollsCount} ${t('polls', 'Polls')}`}
                    variant="success"
                    size="sm"
                  />
                )}
              </View>
            )}
          </View>

          {latestNotice ? (
            <TouchableOpacity
              onPress={handleLatestPress}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={translateText(latestNotice.title)}
              className="mt-3 pt-2.5 border-t border-border/50 flex-row items-center justify-between gap-2"
            >
              <View className="flex-row items-center gap-2 flex-1 min-w-0">
                <View className="w-7 h-7 rounded-lg bg-primary/10 items-center justify-center shrink-0">
                  <Bell size={14} className="text-primary" />
                </View>
                <View className="flex-1 min-w-0">
                  <Text className="text-[11px] font-semibold text-primary uppercase text-start">
                    {latestNotice.category
                      ? tCategoryName(latestNotice.category)
                      : t('latest_update', 'Latest Update')}
                  </Text>
                  <Text className="text-xs font-semibold text-foreground text-start" numberOfLines={1}>
                    {translateText(latestNotice.title)}
                  </Text>
                </View>
              </View>
              <ChevronRight size={16} className="text-muted-foreground shrink-0" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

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
            <Text className="text-xs font-bold text-foreground">{t('notices', 'Notices')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Live Polls & Votes"
          >
            <Vote size={14} className="text-primary" />
            <Text className="text-xs font-bold text-foreground">{t('polls', 'Polls')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(resident)/community-engagement/create' as any)}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-card border border-border/70 shadow-2xs"
            accessibilityRole="button"
            accessibilityLabel="Publish Broadcast"
          >
            <PlusCircle size={14} className="text-emerald-600 dark:text-emerald-400" />
            <Text className="text-xs font-bold text-foreground">{t('broadcast', 'Broadcast')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default NoticeBoardBannerCard;
