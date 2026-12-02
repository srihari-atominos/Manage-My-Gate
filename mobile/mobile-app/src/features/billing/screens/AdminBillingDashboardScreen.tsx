import React, { useEffect, useCallback } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSelector } from 'react-redux';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { type KPICardProps } from '@/components/ui/KPICard';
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
import { Clock, ShieldAlert, Target, FileText, CreditCard } from 'lucide-react-native';
import { useBilling } from '../hooks/useBilling';
import { useBillingSocket } from '../hooks/useBillingSocket';
import { checkIsAdmin } from '@/src/utils/rbac';

const formatCurrency = (value: number | string | null | undefined) => String.fromCharCode(0x20b9) + Number(value || 0).toLocaleString('en-IN');

export function AdminBillingDashboardScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();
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
      colorBg: 'bg-emerald-500/10',
      colorIcon: '#059669',
    },
    {
      id: 'expenses',
      name: 'Expenses',
      route: '/(resident)/admin/billing/expenses',
      iconName: 'Receipt',
      colorBg: 'bg-orange-500/10',
      colorIcon: '#f97316',
    },
    {
      id: 'ledger',
      name: 'Billing Ledger',
      route: '/(resident)/admin/billing/ledger',
      iconName: 'Receipt',
      colorBg: 'bg-emerald-500/10',
      colorIcon: '#10b981',
      badge: pendingOfflineCount > 0 ? String(pendingOfflineCount) : undefined,
      badgeColor: 'bg-amber-500',
    },
    {
      id: 'assessments',
      name: 'Assessments',
      route: '/(resident)/admin/billing/assessments',
      iconName: 'Landmark',
      colorBg: 'bg-teal-500/10',
      colorIcon: '#14b8a6',
    },
    {
      id: 'my-dues',
      name: 'Personal Dues',
      route: '/(resident)/billing/my-dues',
      iconName: 'Layers',
      colorBg: 'bg-indigo-500/10',
      colorIcon: '#6366f1',
    },
    {
      id: 'wallet',
      name: 'Digital Wallet',
      route: '/(resident)/billing/wallet',
      iconName: 'Wallet',
      colorBg: 'bg-cyan-500/10',
      colorIcon: '#06b6d4',
    },
    {
      id: 'history',
      name: 'Payment History',
      route: '/(resident)/billing/history',
      iconName: 'Clock',
      colorBg: 'bg-purple-500/10',
      colorIcon: '#a855f7',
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
          <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <Icon as={ShieldAlert} size={32} className="text-destructive" />
          </View>
          <Text className="mb-2 text-center font-bold text-xl text-foreground">Access Denied</Text>
          <Text className="mb-6 px-4 text-center text-sm text-muted-foreground">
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
          contentContainerClassName="gap-5 px-4 pb-40 pt-4"
          contentContainerStyle={{ paddingBottom: 140 }}
          refreshControl={
            <RefreshControl
              refreshing={loadingStates.fetchKPIs}
              onRefresh={fetchDashboardData}
              colors={['#6366f1']}
            />
          }>
          {/* Error Banner */}
          {error ? <ErrorBanner message={error} onDismiss={resetBillingError} /> : null}

          {/* Financial Suite High-Resolution Feature Banner */}
          <FinancialSuiteBannerCard showQuickPills={false} />

          {/* 1. Universal Top KPI Metrics Strip */}
          <KPIDashboardStrip
            cards={kpiCards}
            loading={loadingStates.fetchKPIs && !kpis}
            layout="grid2x2"
          />

          {/* 2. Collection Target Progress Widget */}
          <Card className="rounded-2xl border border-border bg-card p-4">
            <View className="mb-2 flex-row items-center justify-between gap-2">
              <View className="flex-row items-center flex-1 min-w-0">
                <Icon as={Target} size={18} className="me-2 text-primary shrink-0" />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  className="font-bold text-xs phone-md:text-sm text-foreground shrink"
                >
                  Current Month Collection Progress
                </Text>
              </View>
              <Text className="font-extrabold text-sm text-primary shrink-0">{collectionRate}%</Text>
            </View>
            <ProgressBar progress={collectionRate} className="mb-3 h-2 rounded-full" />
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">
                Collected:{' '}
                <Text className="font-semibold text-foreground">
                  {formatCurrency(totalCollected)}
                </Text>
              </Text>
              <Text className="text-xs text-muted-foreground">
                Billed:{' '}
                <Text className="font-semibold text-foreground">
                  {formatCurrency(grossDemand)}
                </Text>
              </Text>
            </View>
          </Card>

          {/* 3. Attention Required Box */}
          {pendingOfflineAmount > 0 ? (
            <View className="flex-row items-start justify-between rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
              <View className="me-3 flex-1 flex-row items-start">
                <Icon
                  as={Clock}
                  size={22}
                  className="me-3 mt-0.5 text-amber-600 dark:text-amber-400"
                />
                <View className="flex-1">
                  <Text className="font-extrabold text-sm text-amber-900 dark:text-amber-200">
                    Pending Offline Payment Verification
                  </Text>
                  <Text className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    {formatCurrency(pendingOfflineAmount)} across{' '}
                    {pendingOfflineCount} submission{pendingOfflineCount === 1 ? '' : 's'} awaiting
                    admin clearance.
                  </Text>
                </View>
              </View>
              <Button
                variant="outline"
                size="sm"
                className="border-amber-500/40 bg-amber-500/20"
                onPress={() =>
                  router.navigate({
                    pathname: '/(resident)/admin/billing/ledger',
                    params: { status: 'VERIFICATION_PENDING' },
                  } as any)
                }
                accessibilityRole="button"
                accessibilityLabel="Review pending offline payments">
                <Text className="font-bold text-xs text-amber-900 dark:text-amber-200">Review</Text>
              </Button>
            </View>
          ) : null}

          {/* 4. Quick Navigation Hub using ActionGrid */}
          <ActionGrid title="Quick Navigation" items={navItems} />

          {/* 5. Recent Invoices Feed Snippet (Strict 3-Item Limit) */}
          <View>
            <SectionHeader
              title="Recent Invoices"
              actionLabel="View All"
              onAction={() => router.navigate('/(resident)/admin/billing/ledger' as any)}
            />
            {recentTransactions.length === 0 ? (
              <Card className="mt-2 items-center justify-center rounded-xl border border-border bg-card p-4">
                <Text className="text-center text-xs text-muted-foreground">
                  No invoices found for this community.
                </Text>
              </Card>
            ) : (
              <View className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {recentTransactions.map((tx: any) => (
                  <ListItem
                    key={tx._id || tx.invoiceNumber}
                    title={`${tx.unitNumber || 'Unit'} - ${tx.targetUser || 'Resident'}`}
                    subtitle={`Inv #${tx.invoiceNumber || 'N/A'} - ${tx.status || 'UNPAID'} - ${formatCurrency(tx.totalDue || tx.totalAmount || tx.amount || 0)}`}
                    leftIcon={FileText}
                    onPress={() => router.navigate('/(resident)/admin/billing/ledger' as any)}
                  />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </ScreenShell>
  );
}

export default AdminBillingDashboardScreen;
