import React, { useEffect, useCallback } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { KPICard, type KPICardProps } from '@/components/ui/KPICard';
import { ActionGrid, type ActionGridItem } from '@/components/ui/ActionGrid';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/common/ProgressBar';
import { SectionHeader } from '@/components/common/SectionHeader';
import { ListItem } from '@/components/common/ListItem';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { FinancialSuiteBannerCard } from '../components/FinancialSuiteBannerCard';
import { Clock, ShieldAlert, Target, FileText } from 'lucide-react-native';
import { useBilling } from '../hooks/useBilling';
import { useBillingSocket } from '../hooks/useBillingSocket';
import { checkIsAdmin } from '@/src/utils/rbac';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';

const formatCurrency = (value: number | string | null | undefined) => String.fromCharCode(0x20b9) + Number(value || 0).toLocaleString('en-IN');

export function AdminBillingDashboardScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();
  const { colors } = useTheme();
  const {
    kpis,
    invoicesList,
    loadingStates,
    error,
    activeOrgId,
    loadAdminDashboard,
    resetBillingError,
  } = useBilling();

  // Socket sync for real-time KPI & ledger updates
  useBillingSocket();

  // Permission check from auth state accommodating admin roles and permissions
  const hasDashboardPermission = useSelector((state: any) => {
    const user = state.auth?.user;
    if (!user) return false;

    // 1. Role-based admin privilege check (Platform Super Admin, Community Admin, Administrator)
    if (user.isPlatform === true || checkIsAdmin(user)) {
      return true;
    }

    // 2. Explicit Role Builder permission grants & synonyms
    const permissions = Array.isArray(user.permissions) ? user.permissions : [];
    return permissions.some((p: any) => {
      const name = typeof p === 'string' ? p : p?.name;
      return (
        name === 'billing:dashboard' ||
        name === 'billing:billing_hub' ||
        name === 'billing:action_center' ||
        name === 'billing:ledger' ||
        name === 'billing' ||
        name === '*'
      );
    });
  });

  const fetchDashboardData = useCallback(() => {
    if (activeOrgId) {
      loadAdminDashboard(activeOrgId);
    }
  }, [activeOrgId, loadAdminDashboard]);

  useEffect(() => {
    if (hasDashboardPermission) {
      fetchDashboardData();
    }
  }, [hasDashboardPermission, fetchDashboardData]);

  // Authoritative metrics from backend
  const grossDemand = kpis?.grossDemand || 0;
  const grossDemandCount = kpis?.grossDemandCount || 0;
  const totalCollected = kpis?.totalCollected || 0;
  const totalUnpaidArrears = kpis?.totalUnpaidArrears || 0;
  const inTransitGateway = kpis?.inTransitGateway || 0;
  const pendingOfflineAmount = kpis?.pendingOfflineAmount ?? kpis?.pendingOffline ?? 0;
  const pendingOfflineCount = kpis?.pendingOfflineCount ?? (pendingOfflineAmount > 0 ? 1 : 0);

  // Calculate collection progress percentage
  const collectionRate =
    grossDemand > 0 ? Math.min(100, Math.round((totalCollected / grossDemand) * 100)) : 0;

  // Universal KPI metrics configured for KPIDashboardStrip
  const kpiCards: KPICardProps[] = [
    {
      title: 'Gross Billed',
      value: formatCurrency(grossDemand),
      subtitle: `${grossDemandCount} total invoices`,
      iconName: 'Receipt',
      variant: 'default',
    },
    {
      title: 'Total Collected',
      value: formatCurrency(totalCollected),
      trend: { direction: 'up', value: `${collectionRate}% rate` },
      iconName: 'TrendingUp',
      variant: 'success',
    },
    {
      title: 'Unpaid Arrears',
      value: formatCurrency(totalUnpaidArrears),
      subtitle: 'Pending collection',
      iconName: 'AlertCircle',
      variant: 'destructive',
      onPress: () =>
        router.navigate({
          pathname: '/(resident)/admin/billing/ledger',
          params: { status: 'UNPAID' },
        } as any),
    },
    {
      title: 'Pending Clearance',
      value: formatCurrency(pendingOfflineAmount),
      subtitle: `${pendingOfflineCount} offline submission${pendingOfflineCount === 1 ? '' : 's'}`,
      iconName: 'Clock',
      variant: 'warning',
      onPress: () =>
        router.navigate({
          pathname: '/(resident)/admin/billing/ledger',
          params: { status: 'VERIFICATION_PENDING' },
        } as any),
    },
  ];

  // Quick Navigation Hub ActionGrid Items
  const navItems: ActionGridItem[] = [
    {
      id: 'community-finance',
      name: 'Community Finance',
      route: '/(resident)/admin/billing/community-finance',
      iconName: 'LineChart',
      colorBg: 'bg-success-soft',
      colorIcon: colors.success,
    },
    {
      id: 'expenses',
      name: 'Expenses',
      route: '/(resident)/admin/billing/expenses',
      iconName: 'Receipt',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primary,
    },
    {
      id: 'ledger',
      name: 'Billing Ledger',
      route: '/(resident)/admin/billing/ledger',
      iconName: 'Receipt',
      colorBg: 'bg-info-soft',
      colorIcon: colors.info,
      badge: pendingOfflineCount > 0 ? String(pendingOfflineCount) : undefined,
      badgeColor: 'bg-destructive',
    },
    {
      id: 'assessments',
      name: 'Assessments',
      route: '/(resident)/admin/billing/assessments',
      iconName: 'Landmark',
      colorBg: 'bg-secondary',
      colorIcon: colors.secondaryForeground,
    },
    {
      id: 'my-dues',
      name: 'Personal Dues',
      route: '/(resident)/billing/my-dues',
      iconName: 'Layers',
      colorBg: 'bg-warning-soft',
      colorIcon: colors.warning,
    },
    {
      id: 'wallet',
      name: 'Digital Wallet',
      route: '/(resident)/billing/wallet',
      iconName: 'Wallet',
      colorBg: 'bg-primary/10',
      colorIcon: colors.primary,
    },
    {
      id: 'history',
      name: 'Payment History',
      route: '/(resident)/billing/history',
      iconName: 'Clock',
      colorBg: 'bg-muted',
      colorIcon: colors.mutedForeground,
    },
  ];

  // Strict 3-Item Limit for Dashboard Activity Previews per Mobile Rule V.1
  const recentTransactions = Array.isArray(invoicesList) ? invoicesList.slice(0, 3) : [];

  return (
    <ScreenShell
      title="Billing Overview"
      subtitle={
        !hasDashboardPermission ? 'Access Restricted' : 'Community Collection & Dues Snapshot'
      }
      iconName="BarChart3"
      loading={hasDashboardPermission && loadingStates.fetchKPIs && !kpis}>
      {!hasDashboardPermission ? (
        <View className="flex-1 items-center justify-center bg-background p-6">
          <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-danger-soft">
            <Icon as={ShieldAlert} size={32} className="text-danger" />
          </View>
          <Text
            accessibilityRole="header"
            className="mb-2 text-center text-xl font-bold tracking-tight text-foreground">
            Access Denied
          </Text>
          <Text className="mb-6 max-w-sm px-4 text-center text-sm font-medium text-muted-foreground">
            You do not have administrative permission to view community financial KPIs.
          </Text>
          <Button
            variant="default"
            size="lg"
            onPress={() => router.navigate('/(resident)/billing/my-dues' as any)}
            accessibilityRole="button"
            accessibilityLabel="Return to My Dues">
            Return to My Dues
          </Button>
        </View>
      ) : (
        <ScrollView
        {...scrollHandlerProps}
          className="flex-1 bg-background"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: 140 }}
          refreshControl={
            <RefreshControl
              refreshing={loadingStates.fetchKPIs}
              onRefresh={fetchDashboardData}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }>
          <ResponsiveContainer className="gap-section">
            {/* Error Banner */}
            {error ? <ErrorBanner message={error} onDismiss={resetBillingError} /> : null}

            {/* Financial Suite High-Resolution Feature Banner */}
            <EnterView index={0}>
              <FinancialSuiteBannerCard showQuickPills={false} />
            </EnterView>

            {/* 1. Top KPI metrics: 2 columns on phones, 4 across on tablets */}
            <EnterView index={1}>
              {loadingStates.fetchKPIs && !kpis ? (
                <KPIDashboardStrip cards={kpiCards} loading layout="grid2x2" />
              ) : (
                <AdaptiveGrid columns={{ phone: 2, tablet: 4, tabletLandscape: 4 }}>
                  {kpiCards.map((card) => (
                    <KPICard key={card.title} {...card} className="w-full min-w-0" />
                  ))}
                </AdaptiveGrid>
              )}
            </EnterView>

            {/* 2. Collection Target Progress Widget */}
            <EnterView index={2}>
              <Card className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
                <View className="mb-3 flex-row items-center justify-between gap-3">
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <Icon as={Target} size={20} className="text-primary" />
                    </View>
                    <Text
                      numberOfLines={2}
                      className="min-w-0 flex-1 text-sm font-bold text-foreground">
                      Current Month Collection Progress
                    </Text>
                  </View>
                  <Text className="shrink-0 text-2xl font-extrabold tracking-tight text-foreground">
                    {collectionRate}%
                  </Text>
                </View>
                <ProgressBar progress={collectionRate} className="mb-3 h-2 rounded-full" />
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-xs font-medium text-muted-foreground">
                    Collected:{' '}
                    <Text className="text-xs font-semibold text-success">
                      {formatCurrency(totalCollected)}
                    </Text>
                  </Text>
                  <Text className="text-xs font-medium text-muted-foreground">
                    Billed:{' '}
                    <Text className="text-xs font-semibold text-foreground">
                      {formatCurrency(grossDemand)}
                    </Text>
                  </Text>
                </View>
              </Card>
            </EnterView>

            {/* 3. Attention Required Box */}
            {pendingOfflineAmount > 0 ? (
              <EnterView variant="fade" className="flex-row items-center justify-between gap-3 rounded-3xl bg-warning-soft p-4">
                <View className="min-w-0 flex-1 flex-row items-start gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-card">
                    <Icon as={Clock} size={20} className="text-warning" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-bold text-foreground">
                      Pending Offline Payment Verification
                    </Text>
                    <Text className="mt-1 text-xs font-medium text-muted-foreground">
                      {formatCurrency(pendingOfflineAmount)} across{' '}
                      {pendingOfflineCount} submission{pendingOfflineCount === 1 ? '' : 's'} awaiting
                      admin clearance.
                    </Text>
                  </View>
                </View>
                <Button
                  variant="warning"
                  size="sm"
                  onPress={() =>
                    router.navigate({
                      pathname: '/(resident)/admin/billing/ledger',
                      params: { status: 'VERIFICATION_PENDING' },
                    } as any)
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Review pending offline payments">
                  Review
                </Button>
              </EnterView>
            ) : null}

            {/* 4. Quick Navigation Hub using ActionGrid */}
            <EnterView index={3}>
              <ActionGrid title="Quick Navigation" items={navItems} />
            </EnterView>

            {/* 5. Recent Invoices Feed Snippet (Strict 3-Item Limit) */}
            <EnterView index={4} className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
              <SectionHeader
                title="Recent Invoices"
                actionLabel="View All"
                onAction={() => router.navigate('/(resident)/admin/billing/ledger' as any)}
              />
              {recentTransactions.length === 0 ? (
                <View className="mt-2 items-center justify-center rounded-2xl bg-muted p-5">
                  <Text className="text-center text-xs font-medium text-muted-foreground">
                    No invoices found for this community.
                  </Text>
                </View>
              ) : (
                <View className="mt-2">
                  {recentTransactions.map((tx: any, index: number) => (
                    <View key={tx._id || tx.invoiceNumber}>
                      {index > 0 ? <View className="h-px bg-border/60" /> : null}
                      <ListItem
                        title={`${tx.unitNumber || 'Unit'} - ${tx.targetUser || 'Resident'}`}
                        subtitle={`Inv #${tx.invoiceNumber || 'N/A'} - ${tx.status || 'UNPAID'} - ${formatCurrency(tx.totalDue || tx.totalAmount || tx.amount || 0)}`}
                        leftIcon={FileText}
                        onPress={() => router.navigate('/(resident)/admin/billing/ledger' as any)}
                      />
                    </View>
                  ))}
                </View>
              )}
            </EnterView>
          </ResponsiveContainer>
        </ScrollView>
      )}
    </ScreenShell>
  );
}

export default AdminBillingDashboardScreen;
