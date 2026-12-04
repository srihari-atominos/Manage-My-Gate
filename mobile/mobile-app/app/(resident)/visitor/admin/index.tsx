import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { KPICard, type KPICardProps } from '@/components/ui/KPICard';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView, useTheme } from '@/lib/theme';
import { ActionGrid, type ActionGridItem } from '@/components/ui/ActionGrid';
import { SectionHeader } from '@/components/common/SectionHeader';
import { EmptyState } from '@/components/feedback/EmptyState';
import { VisitorPassCard } from '@/src/features/visitor/components/VisitorPassCard';
import { VisitorLogDetailsModal } from '@/src/features/visitor/components/history/VisitorLogDetailsModal';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { mapBackendPassToHistoryItem } from '@/src/features/visitor/utils/mapBackendPassToHistoryItem';
import { ShieldCheck, Plus } from 'lucide-react-native';
import { useTranslation } from '@/src/utils/i18n';

export default function AdminVisitorDashboardScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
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

  const adminKpis: KPICardProps[] = [
    {
      title: 'Visitors Today',
      value: String(totalVisitorsToday),
      iconName: 'Users',
      variant: 'info',
    },
    {
      title: 'Active Inside',
      value: String(activeInsideCount),
      iconName: 'ShieldCheck',
      variant: 'success',
    },
    {
      title: 'Pending',
      value: String(pendingCount),
      iconName: 'Clock',
      variant: 'warning',
    },
    {
      title: 'Blacklisted',
      value: String(blacklistedCount),
      iconName: 'ShieldX',
      variant: 'destructive',
    },
  ];

  const adminVisitorActions: ActionGridItem[] = [
    {
      id: 'passes',
      name: 'All Passes',
      iconName: 'Filter',
      colorBg: 'bg-info-soft',
      colorIcon: colors.info,
      route: '/(resident)/visitor/admin/community-passes',
    },
    {
      id: 'walkins',
      name: 'Master Walk-Ins',
      iconName: 'ShieldAlert',
      colorBg: 'bg-warning-soft',
      colorIcon: colors.warning,
      route: '/(resident)/visitor/admin/walk-in-console',
    },
    {
      id: 'blacklist',
      name: 'Blacklist',
      iconName: 'ShieldX',
      colorBg: 'bg-danger-soft',
      colorIcon: colors.danger,
      route: '/(resident)/visitor/admin/blacklist',
    },
    {
      id: 'logs',
      name: 'Audit Logs',
      iconName: 'History',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primary,
      route: '/(resident)/visitor/admin-logs',
    },
  ];

  return (
    <ScreenShell
      title={t('community_visitor_management', 'Community Visitor Management')}
      subtitle={t('admin_master_security_console_entry_audi', 'Admin master security console & entry audit')}
      iconName="ShieldCheck"
      scrollable={false}
      loading={isLoading}
      error={error}
      onRetry={loadData}
      headerRight={
        <HeaderActionButton
          onPress={() => router.navigate('/(resident)/visitor/admin/create-pass' as any)}
          icon={Plus}
          label={t('create_pass', 'Create Pass')}
          accessibilityRole="button"
          accessibilityLabel={t('create_pass', 'Create Pass')}
          testID="admin-create-pass-button"
        />
      }
    >
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <ResponsiveContainer className="gap-section">
          {/* KPI tiles: 2 columns on phones, a single row of 4 on tablets */}
          <EnterView index={0}>
            <AdaptiveGrid columns={{ phone: 2, tablet: 4 }}>
              {adminKpis.map((card) => (
                <KPICard key={card.title} {...card} className="w-full min-w-0" />
              ))}
            </AdaptiveGrid>
          </EnterView>

          <EnterView index={1}>
            <ActionGrid title="Quick Actions" items={adminVisitorActions} className="mb-0" />
          </EnterView>

          <EnterView index={2} className="gap-3">
            <SectionHeader
              title="Recent Activity"
              actionLabel="View All"
              onAction={() => router.navigate('/(resident)/visitor/admin/community-passes' as any)}
              className="px-0 bg-transparent"
            />

            {communityPasses.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="No Community Passes Recorded"
                description="No entry or exit logs have been recorded today."
              />
            ) : (
              <AdaptiveGrid columns={{ phone: 1, tablet: 1, tabletLandscape: 2 }} gap={10}>
                {communityPasses.slice(0, 3).map((pass: any) => (
                  <VisitorPassCard
                    key={pass._id}
                    pass={pass}
                    villaBadge={pass.villaName || pass.villaNumber || 'Community'}
                    onPress={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                    onShowQR={(p) => setSelectedPass(mapBackendPassToHistoryItem(p))}
                  />
                ))}
              </AdaptiveGrid>
            )}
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
