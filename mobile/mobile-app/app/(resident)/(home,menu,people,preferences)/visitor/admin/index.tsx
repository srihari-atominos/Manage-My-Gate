import React, { useState, useEffect, useCallback } from 'react';
import { ScrollView, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonSectionHome } from '@/components/ui/Skeleton';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import {
  VisitorPanel,
  VisitorStatStrip,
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
  const canConsole = isFeatureAllowedForUser({ id: 'visitor_admin_dashboard', permission: 'visitor:admin_console' }, authUser);
  const canGate = isFeatureAllowedForUser({ id: 'visitor_gate_console', permission: 'visitor:gate_console' }, authUser);
  // Their own visitors, for an admin who also lives here.
  const livesHere =
    Boolean((authUser as any)?.activeVillaId || (authUser as any)?.villaId) &&
    isFeatureAllowedForUser({ id: 'visitor_resident_passes', permission: 'visitor:resident' }, authUser);
  const canBlocklist = isFeatureAllowedForUser({ id: 'visitor_blacklist', permission: 'visitor:blocklist' }, authUser);
  const canLogs = isFeatureAllowedForUser({ id: 'visitor_admin_logs', permission: 'visitor:security_logs' }, authUser);
  const seesPasses = canPasses || canConsole;

  const loadData = useCallback(async () => {
    await Promise.all([seesPasses && loadCommunityPasses({ page: 1, limit: 10 }), canConsole && loadAnalytics()]);
  }, [loadCommunityPasses, loadAnalytics, seesPasses, canConsole]);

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

  const action = (id: string, label: string, iconName: string, route: string): VisitorIconAction => ({
    id,
    label: actionLabel(id, label),
    iconName,
    ...openRoute(route),
  });
  const adminVisitorActions = [
    canPasses && action('all_passes', 'All Passes', 'TicketCheck', '/(resident)/visitor/admin/community-passes'),
    (canConsole || canPasses) && action('walkins', 'Walk-ins', 'Footprints', '/(resident)/visitor/admin/walk-in-console'),
    canLogs && action('logs', 'Logs', 'History', '/(resident)/visitor/admin-logs'),
    canBlocklist && action('blacklist', 'Blacklist', 'ShieldBan', '/(resident)/visitor/admin/blacklist'),
    canGate && action('gate_console', 'Gate Console', 'KeyRound', '/(resident)/visitor/gate-console'),
    livesHere && action('pass_my_home', 'My home', 'Home', '/(resident)/visitor'),
    canConsole && action('settings', 'Settings', 'Settings', '/(resident)/visitor/admin/walk-in-settings'),
  ].filter((item): item is VisitorIconAction => Boolean(item));

  return (
    <ScreenShell
      title={t('visitor_management', 'Visitor Management')}
      iconName="ShieldCheck"
      scrollable={false}
      loading={isLoading}
      skeleton={<SkeletonSectionHome count={2} />}
      error={error}
      onRetry={loadData}
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <ResponsiveContainer className="gap-4">
          {canPasses ? (
            <Button size="lg" leftIcon={Plus} onPress={() => router.push('/(resident)/visitor/admin/create-pass' as any)} testID="admin-create-pass-button">
              {t('create_pass', 'Create Pass')}
            </Button>
          ) : null}

          {canConsole ? (
            <EnterView index={0}>
              <VisitorStatStrip items={adminStats} />
            </EnterView>
          ) : null}

          <EnterView index={1}>
            <VisitorPanel title={translateText('Quick Actions')}>
              <VisitorIconGrid items={adminVisitorActions} />
            </VisitorPanel>
          </EnterView>

          {seesPasses ? (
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
                        onPress={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                        onShowQR={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                      />
                    </Animated.View>
                  ))}
                </AdaptiveGrid>
              )}
            </VisitorPanel>
          </EnterView>
          ) : null}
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
