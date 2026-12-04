import React, { useState, useMemo } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import {
  FileText,
  Users,
  Megaphone,
  Plus,
} from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, PressableScale, sizes, useTheme } from '@/lib/theme';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { type KPICardProps } from '@/components/ui/KPICard';
import { SectionHeader } from '@/components/common/SectionHeader';
import { ListCard } from '@/components/ui/ListCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusVariant } from '@/components/ui/StatusBadge';
import { CommunityEngagementTypeSheet } from '../components/CommunityEngagementTypeSheet';
import { NoticeBoardBannerCard } from '../components/NoticeBoardBannerCard';
import { useCommunityEngagementDashboard } from '../hooks/useCommunityEngagementDashboard';
import { EngagementContentType } from '../types/communityEngagement.types';
import { useTranslation } from '@/src/utils/i18n';

export function CommunityEngagementDashboardScreen() {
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
        variant: 'success',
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
        variant: 'info',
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
        variant: 'warning',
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
        className="flex-1"
        contentContainerStyle={{ paddingBottom: sizes.bottomNavClearance }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refreshDashboard} />
        }
      >
        <ResponsiveContainer size="reading" className="gap-section pt-4">
          {/* Notice Board & Polls High-Resolution Feature Banner */}
          <EnterView index={0}>
            <NoticeBoardBannerCard showQuickPills={false} className="mb-0" />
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
          <EnterView index={2} className="flex-row gap-3">
            <PressableScale
              onPress={() => router.navigate('/(resident)/community-engagement/ledger' as any)}
              className="min-h-[112px] flex-1 justify-between rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
              accessibilityRole="button"
              accessibilityLabel={t('manage_engagements')}
            >
              <View className="mb-3 h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <Icon as={FileText} size={20} className="text-primary" />
              </View>
              <View>
                <Text className="text-sm font-bold leading-snug text-foreground" numberOfLines={2}>
                  {t('manage_engagements')}
                </Text>
                <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                  {t('manage_engagements_desc')}
                </Text>
              </View>
            </PressableScale>

            <PressableScale
              onPress={() => router.navigate('/(resident)/notices/active-board' as any)}
              className="min-h-[112px] flex-1 justify-between rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
              accessibilityRole="button"
              accessibilityLabel={t('resident_view')}
            >
              <View className="mb-3 h-11 w-11 items-center justify-center rounded-xl bg-success-soft">
                <Icon as={Users} size={20} className="text-success" />
              </View>
              <View>
                <Text className="text-sm font-bold leading-snug text-foreground" numberOfLines={2}>
                  {t('resident_view')}
                </Text>
                <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                  {t('resident_view_desc')}
                </Text>
              </View>
            </PressableScale>
          </EnterView>

          {/* 3. Recent Activity Section (Strict 3-Item Limit) */}
          <EnterView index={3} className="gap-3">
            <SectionHeader
              title={t('recent_activity')}
              actionLabel={t('see_all')}
              onAction={() => router.navigate('/(resident)/community-engagement/ledger' as any)}
            />

            {recentEngagements.length === 0 && !loading ? (
              <EmptyState
                icon={Megaphone}
                title={t('no_recent_activity')}
                description={t('no_recent_engagement_desc')}
                className="py-6"
              />
            ) : (
              <View className="gap-2.5">
                {recentEngagements.map((item) => {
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
