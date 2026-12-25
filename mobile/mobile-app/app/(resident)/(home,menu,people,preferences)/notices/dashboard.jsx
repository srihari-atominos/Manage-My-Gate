import React, { useEffect, useCallback } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { ListChecks, Bell, Plus } from 'lucide-react-native';
import { useRouter } from '@/src/utils/safeRouter';

import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonDashboard } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/text';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';

import { ActionGrid } from '@/components/ui/ActionGrid';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Button } from '@/components/ui/button';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, useTheme } from '@/lib/theme';

import { ActivityLogItem } from '@/components/data/ActivityLogItem';
import { useNoticeBoard } from '@/src/features/noticeBoard/hooks/useNoticeBoard';
import { useNoticeSocket } from '@/src/features/noticeBoard/hooks/useNoticeSocket';

export default function NoticeDashboardScreen() {
  useNoticeSocket();
  const router = useRouter();
  const { colors } = useTheme();
  const { dashboardStats, dashboardLoading, dashboardError, loadNoticeStats, setFilters } = useNoticeBoard();

  useEffect(() => {
    loadNoticeStats();
  }, []);

  const handleRefresh = useCallback(() => {
    loadNoticeStats();
  }, [loadNoticeStats]);

  const stats = dashboardStats?.kpis || {};
  const recentActivity = dashboardStats?.recentActivity || [];

  const noticeKpis = [
    {
      title: 'Active Notices',
      value: String(stats.activeNotices || 0),
      iconName: 'CheckCircle',
      variant: 'success',
      subtitle: 'Published live',
    },
    {
      title: 'Drafts',
      value: String(stats.draftNotices || 0),
      iconName: 'PenTool',
      variant: 'warning',
      subtitle: 'Unpublished',
    },
    {
      title: 'Pinned',
      value: String(stats.pinnedNotices || 0),
      iconName: 'Pin',
      variant: 'info',
      subtitle: 'Featured top',
    },
    {
      title: 'Urgent Notices',
      value: String(stats.urgentNotices || 0),
      iconName: 'AlertTriangle',
      variant: 'destructive',
      subtitle: 'High priority',
    },
  ];

  const noticeActions = [
    {
      id: 'dashboard',
      name: 'Dashboard',
      iconName: 'Info',
      colorBg: 'bg-info-soft',
      colorIcon: colors.info,
      route: '/(resident)/notices/dashboard',
    },
    {
      id: 'active',
      name: 'Active Notices',
      iconName: 'CheckCircle',
      colorBg: 'bg-success-soft',
      colorIcon: colors.success,
      route: '/(resident)/notices',
    },
    {
      id: 'manage',
      name: 'Manage',
      iconName: 'ListChecks',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primary,
      onPress: () => {
        setFilters({});
        router.navigate('/(resident)/notices/manage');
      },
    },
    {
      id: 'polls',
      name: 'Polls & Votes',
      iconName: 'PenTool',
      colorBg: 'bg-warning-soft',
      colorIcon: colors.warning,
      route: '/(resident)/polls',
    },
  ];

  return (
    <ScreenShell
      title="Notice Board Dashboard"
      subtitle="Broadcast notices, drafts & resident polls"
      iconName="Bell"
      scrollable={false}
      error={dashboardError}
      onRetry={handleRefresh}
      loading={dashboardLoading && !dashboardStats}
      skeleton={<SkeletonDashboard count={3} />}
      headerRight={
        <View className="flex-row items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onPress={() => {
              setFilters({});
              router.navigate('/(resident)/notices/manage');
            }}
            className="rounded-full px-3"
            accessibilityRole="button"
            accessibilityLabel="Manage Notices"
          >
            <ListChecks size={16} color={colors.foreground} />
            <Text className="text-xs font-semibold text-foreground">Manage</Text>
          </Button>
          <Button
            size="sm"
            onPress={() => router.push('/(resident)/notices/create')}
            className="rounded-full px-3"
            accessibilityRole="button"
            accessibilityLabel="Create New Notice"
          >
            <Plus size={16} color={colors.onPrimary} />
            <Text className="text-xs font-bold text-primary-foreground">New Notice</Text>
          </Button>
        </View>
      }
    >
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        refreshControl={
          <RefreshControl refreshing={dashboardLoading && !!dashboardStats} onRefresh={handleRefresh} />
        }
      >
        <ResponsiveContainer className="gap-4">
          {/* KPI stat row */}
          <EnterView index={0}>
            <KPIDashboardStrip cards={noticeKpis} />
          </EnterView>

          {/* Quick actions: icon-circle grid inside one panel */}
          <EnterView index={1}>
            <ActionGrid title="Quick Actions" items={noticeActions} className="mb-0" />
          </EnterView>

          {/* Recent activity panel */}
          <EnterView index={2} className="rounded-3xl bg-card border border-border p-4 shadow-sm">
            <View className="mb-1 flex-row items-center justify-between gap-3">
              <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground" numberOfLines={1}>
                {'Recent Activity'}
              </Text>
              <Button
                variant="link"
                size="sm"
                onPress={() => router.navigate('/(resident)/notices')}
              >
                {'View All'}
              </Button>
            </View>
            {recentActivity.length > 0 ? (
              <View>
                {recentActivity.slice(0, 3).map((activity, index) => (
                  <ActivityLogItem
                    key={activity.id || activity._id || index}
                    title={activity.title}
                    category={activity.category || 'General'}
                    priority={activity.priority || 'Normal'}
                    status={activity.status || 'Active'}
                    createdAt={activity.createdAt || activity.date}
                    variant="card"
                    className={`mb-0 rounded-none bg-transparent px-0 py-3 shadow-none ${
                      index === Math.min(recentActivity.length, 3) - 1 ? '' : 'border-b border-border'
                    }`}
                    onPress={() => router.navigate({
                      pathname: '/(resident)/notices/[id]',
                      params: { id: activity.id || activity._id }
                    })}
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                icon={Bell}
                title="No Recent Activity"
                description="No recent notices or broadcast updates to display."
              />
            )}
          </EnterView>
        </ResponsiveContainer>
      </ScrollView>
    </ScreenShell>
  );
}
