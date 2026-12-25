import React, { useState, useMemo } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import {
  FileText,
  Users,
  Megaphone,
  Plus,
} from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import Animated from 'react-native-reanimated';
import { EnterView, PressableScale, enter, sizes, useTheme } from '@/lib/theme';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { type KPICardProps } from '@/components/ui/KPICard';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ListCard } from '@/components/ui/ListCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusVariant } from '@/components/ui/StatusBadge';
import { CommunityEngagementTypeSheet } from '../components/CommunityEngagementTypeSheet';
import { NoticeBoardBannerCard } from '../components/NoticeBoardBannerCard';
import { useCommunityEngagementDashboard } from '../hooks/useCommunityEngagementDashboard';
import { EngagementContentType } from '../types/communityEngagement.types';
import { useTranslation } from '@/src/utils/i18n';

export function CommunityEngagementDashboardScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();
  const { t, tCategoryName } = useTranslation();
  const { colors } = useTheme();
  const [typeSheetVisible, setTypeSheetVisible] = useState(false);
  const { kpis, recentEngagements, loading, isRefreshing, error, refreshDashboard } =
    useCommunityEngagementDashboard();

  const handleSelectType = (type: EngagementContentType) => {
    setTypeSheetVisible(false);
    router.navigate({
      pathname: '/(resident)/community-engagement/create' as any,
      params: { type },
    });
  };

  const kpiCards: KPICardProps[] = useMemo(
    () => [
      {
        title: t('active_notices'),
        value: kpis.activeNotices,
        // Ink, brand, muted, red: a deliberate ramp, so the one tile that
        // signals a problem is the only loud one on the grid.
        variant: 'accent',
        iconName: 'CheckCircle',
        subtitle: t('live_circulars'),
        onPress: () =>
          router.navigate({
            pathname: '/(resident)/community-engagement/ledger' as any,
            params: { tab: 'NOTICES', status: 'Published' },
          }),
      },
      {
        title: t('active_polls'),
        value: kpis.activePolls,
        variant: 'default',
        iconName: 'BarChart3',
        subtitle: t('open_for_vote'),
        onPress: () =>
          router.navigate({
            pathname: '/(resident)/community-engagement/ledger' as any,
            params: { tab: 'POLLS', status: 'Active' },
          }),
      },
      {
        title: t('draft_notices'),
        value: kpis.draftNotices,
        variant: 'muted',
        iconName: 'PenTool',
        subtitle: t('unpublished_drafts'),
        onPress: () =>
          router.navigate({
            pathname: '/(resident)/community-engagement/ledger' as any,
            params: { tab: 'NOTICES', status: 'Draft' },
          }),
      },
      {
        title: t('urgent_notices_count'),
        value: kpis.urgentNotices,
        variant: 'destructive',
        iconName: 'AlertTriangle',
        subtitle: t('high_critical_priority'),
        onPress: () =>
          router.navigate({
            pathname: '/(resident)/community-engagement/ledger' as any,
            params: { tab: 'NOTICES', priority: 'Critical' },
          }),
      },
    ],
    [kpis, router, t]
  );

  const getStatusBadgeVariant = (status: string, priority?: string): StatusVariant => {
    if (priority === 'Critical' || priority === 'High') return 'danger';
    const s = (status || '').toUpperCase();
    if (s === 'PUBLISHED' || s === 'ACTIVE') return 'success';
    if (s === 'DRAFT') return 'warning';
    if (s === 'SCHEDULED') return 'info';
    return 'neutral';
  };

  return (
    <ScreenShell
      title={t('community_engagement')}
      subtitle={t('community_engagement_sub')}
      iconName="Megaphone"
      showBackButton={true}
      headerRight={
        <HeaderActionButton
          icon={Plus}
          label={t('create', 'Create')}
          onPress={() => setTypeSheetVisible(true)}
          accessibilityLabel={t('create_engagement', 'Create Engagement')}
        />
      }
      loading={loading && !isRefreshing}
      error={error}
      onRetry={refreshDashboard}
    >
      <ScrollView
        {...scrollHandlerProps}
        className="flex-1"
        contentContainerStyle={{ paddingBottom: sizes.bottomNavClearance }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refreshDashboard} />
        }
      >
        <ResponsiveContainer size="reading" className="gap-4 pt-4">
          {/* Notice Board & Polls High-Resolution Feature Banner */}
          <EnterView index={0}>
            <NoticeBoardBannerCard
              showQuickPills={false}
              className="mb-0"
              onExplorePress={() => router.navigate('/(resident)/notices/active-board' as any)}
            />
          </EnterView>

          {/* 1. 4 KPI Metrics Grid (2x2) */}
          <EnterView index={1}>
            <KPIDashboardStrip
              cards={kpiCards}
              loading={loading && !isRefreshing}
              layout="grid2x2"
            />
          </EnterView>

          {/* 2. Quick Actions Row */}
          <EnterView index={2} className="flex-row rounded-3xl bg-card border border-border px-2 py-4 shadow-sm">
            <PressableScale
              onPress={() => router.navigate('/(resident)/community-engagement/ledger' as any)}
              scaleTo={0.94}
              className="min-w-0 flex-1 items-center px-2"
              accessibilityRole="button"
              accessibilityLabel={t('manage_engagements')}
            >
              <Animated.View entering={enter.pop(2)} className="mb-2 h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <Icon as={FileText} size={24} className="text-primary" />
              </Animated.View>
              <View className="items-center">
                <Text className="text-center text-xs font-semibold leading-tight text-foreground" numberOfLines={2}>
                  {t('manage_engagements')}
                </Text>
                <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                  {t('manage_engagements_desc')}
                </Text>
              </View>
            </PressableScale>

            <PressableScale
              onPress={() => router.navigate('/(resident)/notices/active-board' as any)}
              scaleTo={0.94}
              className="min-w-0 flex-1 items-center px-2"
              accessibilityRole="button"
              accessibilityLabel={t('resident_view')}
            >
              <Animated.View entering={enter.pop(3)} className="mb-2 h-14 w-14 items-center justify-center rounded-full bg-success-soft">
                <Icon as={Users} size={24} className="text-success" />
              </Animated.View>
              <View className="items-center">
                <Text className="text-center text-xs font-semibold leading-tight text-foreground" numberOfLines={2}>
                  {t('resident_view')}
                </Text>
                <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={2}>
                  {t('resident_view_desc')}
                </Text>
              </View>
            </PressableScale>
          </EnterView>

          {/* 3. Recent Activity Section (Strict 3-Item Limit) */}
          <EnterView index={3} className="rounded-3xl bg-card border border-border p-4 shadow-sm">
            <View className="mb-1 flex-row items-center justify-between gap-3">
              <Text
                accessibilityRole="header"
                className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground"
                numberOfLines={1}
              >
                {t('recent_activity')}
              </Text>
              <Button
                variant="link"
                size="sm"
                onPress={() => router.navigate('/(resident)/community-engagement/ledger' as any)}
              >
                {t('see_all')}
              </Button>
            </View>

            {recentEngagements.length === 0 && !loading ? (
              <EmptyState
                icon={Megaphone}
                title={t('no_recent_activity')}
                description={t('no_recent_engagement_desc')}
                className="py-6"
              />
            ) : (
              <View>
                {recentEngagements.map((item, index) => {
                  const isNotice = item.type === 'NOTICE';
                  const subtitleDisplay = !isNotice
                    ? t('poll_subtitle_meta', {
                        options: (item as any).optionsCount ?? 0,
                        votes: (item as any).votesCount ?? 0,
                      })
                    : (item as any).category
                    ? `${tCategoryName((item as any).category)} • ${t(
                        `priority_${((item as any).priority || 'medium').toLowerCase()}`,
                        (item as any).priority || 'Medium'
                      )} ${t('priority', 'Priority')}`
                    : t('notice');

                  return (
                    <ListCard
                      key={`${item.type}-${item.id}`}
                      title={item.title}
                      subtitle={subtitleDisplay}
                      leftIcon={item.type === 'NOTICE' ? 'Megaphone' : 'BarChart3'}
                      leftIconBgColor={item.type === 'NOTICE' ? undefined : colors.infoSoft}
                      leftIconColor={item.type === 'NOTICE' ? colors.primary : colors.info}
                      status={{
                        label: item.status,
                        variant: getStatusBadgeVariant(item.status, item.priority),
                      }}
                      secondaryBadge={{
                        label: item.type === 'NOTICE' ? t('notice') : t('poll'),
                        variant: item.type === 'NOTICE' ? 'info' : 'gold',
                      }}
                      timestamp={item.createdAt}
                      showChevron={true}
                      onPress={() => router.navigate(item.route as any)}
                      className={cn(
                        'mb-0 rounded-none bg-transparent px-0 py-3 shadow-none',
                        index < recentEngagements.length - 1 && 'border-b border-border',
                      )}
                    />
                  );
                })}
              </View>
            )}
          </EnterView>
        </ResponsiveContainer>
      </ScrollView>

      {/* Unified Creation Archetype Selection Sheet */}
      <CommunityEngagementTypeSheet
        visible={typeSheetVisible}
        onClose={() => setTypeSheetVisible(false)}
        onSelectType={handleSelectType}
      />
    </ScreenShell>
  );
}

export default CommunityEngagementDashboardScreen;
