import { runSoon } from '@/src/utils/runSoon';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import {
  VisitorPanel,
  VisitorStatTile,
  VisitorIconGrid,
  type VisitorStatTileProps,
  type VisitorIconAction,
} from '@/src/features/visitor/components/shared/VisitorPanels';
import { EmptyState } from '@/components/feedback/EmptyState';

import { VisitorPassCard } from '@/src/features/visitor/components/VisitorPassCard';
import { VisitorInvitationTypeSheet } from '@/src/features/visitor/components/shared/VisitorInvitationTypeSheet';
import { VisitorLogDetailsModal } from '@/src/features/visitor/components/history/VisitorLogDetailsModal';
import { ExtendedVisitorPass, PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { mapBackendPassToHistoryItem } from '@/src/features/visitor/utils/mapBackendPassToHistoryItem';
import i18n, { useTranslation } from '@/src/utils/i18n';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { ShieldCheck, Plus } from 'lucide-react-native';
import { useResponsive, EnterView, enter, sizes } from '@/lib/theme';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export default function VisitorDashboardScreen() {
  const router = useRouter();
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);
  const [selectedPass, setSelectedPass] = useState<ExtendedVisitorPass | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { t } = useTranslation();
  const { user } = useAuth();
  const { gutter, isTablet } = useResponsive();

  const { dashboard, fetchDashboardData, activeVisitors, fetchActiveVisitors } = useVisitorPass();

  const loadData = useCallback(async () => {
    await Promise.all([fetchDashboardData(), fetchActiveVisitors()]);
  }, [fetchDashboardData, fetchActiveVisitors]);

  useEffect(() => {
    const task = runSoon(() => {
      loadData();
    });
    return () => task.cancel();
  }, [loadData]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleSelectType = (type: PassTypeKey) => {
    setInviteSheetOpen(false);
    router.navigate({ pathname: '/(resident)/visitor/invite' as any, params: { type } });
  };

  const mappedRecentPasses = useMemo(() => {
    if (!Array.isArray(dashboard?.recentPasses)) return [];
    return dashboard.recentPasses.map((p: any) => mapBackendPassToHistoryItem(p));
  }, [dashboard?.recentPasses]);

  const pendingWalkInsCount = dashboard?.pendingWalkIns?.length || 0;
  const activePassesCount = dashboard?.activePassesCount || 0;
  const insideCount = activeVisitors?.length || 0;
  const isLoading = dashboard?.status === 'loading' && !refreshing && mappedRecentPasses.length === 0;

  const visitorStats: VisitorStatTileProps[] = [
    {
      label: t('active_passes', 'Active Passes'),
      value: String(activePassesCount),
      iconName: 'ShieldCheck',
      tone: 'success',
      caption: t('live', 'Live'),
    },
    {
      label: t('inside_now', 'Inside Now'),
      value: String(insideCount),
      iconName: 'Users',
      tone: insideCount > 0 ? 'info' : 'primary',
      caption: insideCount > 0 ? t('on_premises', 'On Premises') : t('none', 'None'),
    },
    {
      label: t('walkins', 'Walk-Ins'),
      value: String(pendingWalkInsCount),
      iconName: 'Clock',
      tone: pendingWalkInsCount > 0 ? 'warning' : 'neutral',
      onPress: () => router.navigate('/(resident)/visitor/walk-ins' as any),
      caption: pendingWalkInsCount > 0 ? t('needs_action', 'Needs action') : t('clear', 'Clear'),
    },
  ];

  const canUseGateConsole = isFeatureAllowedForUser(
    { id: 'visitor_gate_console', permission: 'visitor:gate_console' },
    user
  );

  const actionLabel = (id: string, name: string) => i18n.t(id, name) || i18n.translateText(name);
  const openRoute = (route: string) => ({
    onPress: () => router.push(route as any),
    onPressIn: () => router.prefetch(route as any),
  });

  const visitorActions: VisitorIconAction[] = [
    {
      id: 'invite',
      label: actionLabel('invite', t('new_invite', 'New Invite')),
      iconName: 'UserPlus',
      tone: 'success',
      onPress: () => setInviteSheetOpen(true),
    },
    ...(canUseGateConsole ? [{
      id: 'gate_console',
      label: actionLabel('gate_console', t('gate_console', 'Gate Console')),
      iconName: 'DoorOpen',
      tone: 'primary',
      ...openRoute('/(resident)/visitor/gate-console'),
    } as VisitorIconAction] : []),
    {
      id: 'history',
      label: actionLabel('history', t('history_logs', 'History Logs')),
      iconName: 'History',
      tone: 'info',
      ...openRoute('/(resident)/visitor/history'),
    },
    {
      id: 'walkins',
      label: actionLabel('walkins', t('walkins', 'Walk-Ins')),
      iconName: 'ShieldAlert',
      tone: 'warning',
      badge: pendingWalkInsCount > 0 ? String(pendingWalkInsCount) : undefined,
      ...openRoute('/(resident)/visitor/walk-ins'),
    },
  ];

  return (
    <ScreenShell
      title={t('visitor_passes', 'Visitor Passes')}
      subtitle={t('visitor_subtext', 'Resident entry approvals, QR passes & gate logs')}
      iconName="ShieldCheck"
      scrollable={false}
      loading={isLoading}
      error={dashboard?.status === 'failed' ? (dashboard?.error || 'Failed to load dashboard data.') : null}
      onRetry={loadData}
      headerRight={
        <HeaderActionButton
          onPress={() => setInviteSheetOpen(true)}
          icon={Plus}
          label={t('new_invite', 'New Invite')}
          accessibilityRole="button"
          accessibilityLabel={t('new_invite', 'New Invite')}
          testID="new-invite-button"
        />
      }
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="py-4 gap-4"
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: sizes.bottomNavClearance + 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {/* Stat row */}
        <EnterView index={0}>
          <AdaptiveGrid columns={{ compact: 2, phone: 3 }} gap={12}>
            {visitorStats.map((stat) => (
              <VisitorStatTile key={stat.label} {...stat} />
            ))}
          </AdaptiveGrid>
        </EnterView>

        {/* Quick actions: icon-circle grid */}
        <EnterView index={1}>
          <VisitorPanel title={t('quick_actions', 'Quick Actions')}>
            <VisitorIconGrid items={visitorActions} />
          </VisitorPanel>
        </EnterView>

        {/* Recent activity */}
        <EnterView index={2}>
          <VisitorPanel
            title={t('recent_activity', 'Recent Activity')}
            action={
              <Button
                variant="link"
                size="sm"
                onPress={() => router.navigate('/(resident)/visitor/history' as any)}
              >
                {t('view_all', 'View All')}
              </Button>
            }
          >
            {mappedRecentPasses.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title={t('no_recent_visitor_activity', 'No Active Visitor Passes')}
                description={t('no_recent_visitor_sub', 'Create a new pass to pre-approve visitor entry at the gate.')}
                actionLabel={t('create_visitor_pass', 'Create a pass')}
                onAction={() => setInviteSheetOpen(true)}
              />
            ) : (
              <View className={isTablet ? 'flex-row flex-wrap gap-3' : 'gap-3'}>
                {mappedRecentPasses.slice(0, 3).map((pass: ExtendedVisitorPass, index: number) => (
                  <Animated.View
                    key={pass._id}
                    entering={enter.rise(index)}
                    className={isTablet ? 'min-w-[320px] flex-1' : undefined}
                  >
                    <VisitorPassCard
                      flat
                      pass={pass}
                      onPress={(p) => {
                        setSelectedPass(p as ExtendedVisitorPass);
                        setDetailsModalOpen(true);
                      }}
                      onShowQR={(p) => {
                        setSelectedPass(p as ExtendedVisitorPass);
                        setDetailsModalOpen(true);
                      }}
                    />
                  </Animated.View>
                ))}
              </View>
            )}
          </VisitorPanel>
        </EnterView>
      </ScrollView>

      {/* Invitation Type Selector Bottom Sheet */}
      <VisitorInvitationTypeSheet
        visible={inviteSheetOpen}
        onClose={() => setInviteSheetOpen(false)}
        onSelectType={handleSelectType}
      />

      {/* Visitor Log Details Modal */}
      <VisitorLogDetailsModal
        visible={detailsModalOpen}
        pass={selectedPass}
        onClose={() => {
          setDetailsModalOpen(false);
          setSelectedPass(null);
        }}
        onRevokeSuccess={loadData}
      />
    </ScreenShell>
  );
}
