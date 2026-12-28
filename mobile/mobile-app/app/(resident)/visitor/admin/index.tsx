import React, { useState, useEffect, useCallback } from 'react';
import { ScrollView, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import {
  VisitorPanel,
  VisitorStatTile,
  VisitorIconGrid,
  type VisitorStatTileProps,
  type VisitorIconAction,
} from '@/src/features/visitor/components/shared/VisitorPanels';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, enter } from '@/lib/theme';
import { EmptyState } from '@/components/feedback/EmptyState';
import { VisitorPassCard } from '@/src/features/visitor/components/VisitorPassCard';
import { VisitorLogDetailsModal } from '@/src/features/visitor/components/history/VisitorLogDetailsModal';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { mapBackendPassToHistoryItem } from '@/src/features/visitor/utils/mapBackendPassToHistoryItem';
import { ShieldCheck, Plus } from 'lucide-react-native';
import i18n, { useTranslation } from '@/src/utils/i18n';
import { useSelector } from 'react-redux';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export default function AdminVisitorDashboardScreen() {
  const router = useRouter();
  const { t, translateText } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPass, setSelectedPass] = useState<any | null>(null);

  const {
    communityPasses,
    analytics,
    status,
    error,
    loadCommunityPasses,
    loadAnalytics,
  } = useAdminVisitor();

  const isLoading = status === 'loading' && !refreshing && communityPasses.length === 0;

  const authUser = useSelector(selectAuthUser);
  const canPasses = isFeatureAllowedForUser({ id: 'visitor_community_passes', permission: 'visitor:community_passes' }, authUser);
  const canBlocklist = isFeatureAllowedForUser({ id: 'visitor_blacklist', permission: 'visitor:blocklist' }, authUser);
  const canLogs = isFeatureAllowedForUser({ id: 'visitor_admin_logs', permission: 'visitor:security_logs' }, authUser);
  const hiddenActions = [!canPasses && 'passes', !canBlocklist && 'blacklist', !canLogs && 'logs'].filter(Boolean);

  const loadData = useCallback(async () => {
    await Promise.all([loadCommunityPasses({ page: 1, limit: 10 }), loadAnalytics()]);
  }, [loadCommunityPasses, loadAnalytics]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const totalVisitorsToday = analytics?.totalVisitorsToday ?? 0;
  const activeInsideCount = analytics?.activeInsideCount ?? 0;
  const pendingCount = analytics?.pendingApprovalsCount ?? 0;
  const blacklistedCount = analytics?.totalBlacklistedCount ?? 0;

  const adminStats: VisitorStatTileProps[] = [
    { label: translateText('Visitors Today'), value: String(totalVisitorsToday), iconName: 'Users', tone: 'info' },
    { label: translateText('Active Inside'), value: String(activeInsideCount), iconName: 'ShieldCheck', tone: 'success' },
    { label: translateText('Pending'), value: String(pendingCount), iconName: 'Clock', tone: 'warning' },
    { label: translateText('Blacklisted'), value: String(blacklistedCount), iconName: 'ShieldX', tone: 'danger' },
  ];

  const actionLabel = (id: string, name: string) => i18n.t(id, name) || i18n.translateText(name);
  const openRoute = (route: string) => ({
    onPress: () => router.push(route as any),
    onPressIn: () => router.prefetch(route as any),
  });

  const allVisitorActions: VisitorIconAction[] = [
    {
      id: 'passes',
      label: actionLabel('passes', 'All Passes'),
      iconName: 'Filter',
      tone: 'info',
      ...openRoute('/(resident)/visitor/admin/community-passes'),
    },
    {
      id: 'walkins',
      label: actionLabel('walkins', 'Master Walk-Ins'),
      iconName: 'ShieldAlert',
      tone: 'warning',
      ...openRoute('/(resident)/visitor/admin/walk-in-console'),
    },
    {
      id: 'blacklist',
      label: actionLabel('blacklist', 'Blacklist'),
      iconName: 'ShieldX',
      tone: 'danger',
      ...openRoute('/(resident)/visitor/admin/blacklist'),
    },
    {
      id: 'logs',
      label: actionLabel('logs', 'Audit Logs'),
      iconName: 'History',
      tone: 'primary',
      ...openRoute('/(resident)/visitor/admin-logs'),
    },
    {
      id: 'settings',
      label: actionLabel('walk_in_settings', 'Walk-In Settings'),
      iconName: 'Settings',
      tone: 'neutral',
      ...openRoute('/(resident)/visitor/admin/walk-in-settings'),
    },
  ];
  const canSettings = isFeatureAllowedForUser({ id: 'visitor_admin_dashboard', permission: 'visitor:admin_console' }, authUser);
  const adminVisitorActions = allVisitorActions.filter(
    (action) => !hiddenActions.includes(action.id) && (action.id !== 'settings' || canSettings)
  );

  return (
    <ScreenShell
      title={t('community_visitor_management', 'Community Visitor Management')}
      subtitle={t('admin_master_security_console_entry_audi', 'Admin master security console & entry audit')}
      iconName="ShieldCheck"
      scrollable={false}
      loading={isLoading}
      error={error}
      onRetry={loadData}
      headerRight={canPasses ? (
        <HeaderActionButton
          onPress={() => router.push('/(resident)/visitor/admin/create-pass' as any)}
          icon={Plus}
          label={t('create_pass', 'Create Pass')}
          accessibilityRole="button"
          accessibilityLabel={t('create_pass', 'Create Pass')}
          testID="admin-create-pass-button"
        />
      ) : undefined}
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <ResponsiveContainer className="gap-4">
          {/* Stat tiles: 2 columns on phones, a single row of 4 on tablets */}
          <EnterView index={0}>
            <AdaptiveGrid columns={{ phone: 2, tablet: 4 }} gap={12}>
              {adminStats.map((stat) => (
                <VisitorStatTile key={stat.label} {...stat} />
              ))}
            </AdaptiveGrid>
          </EnterView>

          <EnterView index={1}>
            <VisitorPanel title={translateText('Quick Actions')}>
              <VisitorIconGrid items={adminVisitorActions} />
            </VisitorPanel>
          </EnterView>

          <EnterView index={2}>
            <VisitorPanel
              title={translateText('Recent Activity')}
              action={canPasses ? (
                <Button
                  variant="link"
                  size="sm"
                  onPress={() => router.navigate('/(resident)/visitor/admin/community-passes' as any)}
                >
                  {translateText('View All')}
                </Button>
              ) : undefined}
            >
              {communityPasses.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="No Community Passes Recorded"
                  description="No entry or exit logs have been recorded today."
                />
              ) : (
                <AdaptiveGrid columns={{ phone: 1, tablet: 1, tabletLandscape: 2 }} gap={12}>
                  {communityPasses.slice(0, 3).map((pass: any, index: number) => (
                    <Animated.View key={pass._id} entering={enter.rise(index)}>
                      <VisitorPassCard
                        flat
                        pass={pass}
                        villaBadge={pass.villaName || pass.villaNumber || 'Community'}
                        onPress={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                        onShowQR={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                      />
                    </Animated.View>
                  ))}
                </AdaptiveGrid>
              )}
            </VisitorPanel>
          </EnterView>
        </ResponsiveContainer>
      </ScrollView>

      <VisitorLogDetailsModal
        visible={Boolean(selectedPass)}
        pass={selectedPass}
        onClose={() => setSelectedPass(null)}
      />
    </ScreenShell>
  );
}
