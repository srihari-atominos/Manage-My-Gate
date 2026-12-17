import React from 'react';
import { View, ScrollView } from 'react-native';
import { Redirect } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { KPIDashboardStrip } from '@/components/ui/KPIDashboardStrip';
import { type KPICardProps } from '@/components/ui/KPICard';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Compass } from 'lucide-react-native';
import { EnterView, useResponsive } from '@/lib/theme';
import { useAmenityDashboard } from '@/src/features/amenities/hooks/useAmenityDashboard';
import { MobileQuickNavHub } from '@/src/features/amenities/components/MobileQuickNavHub';
import { MobileLiveActivityWidget } from '@/src/features/amenities/components/MobileLiveActivityWidget';
import { useTranslation } from '@/src/utils/i18n';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
const parseRevenue = (val: any, fallback: number): number => {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val.replace(/[^0-9.]/g, ''));
    return isNaN(parsed) ? fallback : parsed;
  }
  if (typeof val === 'object') {
    if (typeof val.revenue === 'number') return val.revenue;
    if (typeof val.todayRevenue === 'number') return val.todayRevenue;
    if (typeof val.total === 'number') return val.total;
    if (typeof val.amount === 'number') return val.amount;
  }
  return fallback;
};

export default function AmenityExecutiveDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { dashboardStats, loading, error, loadData } = useAmenityDashboard();
  const { t } = useTranslation();
  const { gutter } = useResponsive();

  // Guard: Normal residents or non-admins must never land on the legacy executive analytics dashboard
  if (user && !isFeatureAllowedForUser({ id: 'amenities_dashboard', permission: 'amenities:dashboard' }, user)) {
    if (isFeatureAllowedForUser({ id: 'amenities_discover', permission: 'amenities:discover' }, user)) {
      return <Redirect href="/(resident)/amenities/discover" />;
    }
    if (isFeatureAllowedForUser({ id: 'amenities_scanner', permission: 'amenities:scanner' }, user)) {
      return <Redirect href="/(resident)/amenities/scanner" />;
    }
    return <Redirect href="/(resident)/dashboard" />;
  }

  // Amenity Management V2 headline numbers (/amenity-dashboard/kpi)
  const totalRevenue = parseRevenue(
    dashboardStats?.revenue?.monthlyRevenue ?? dashboardStats?.revenue?.dailyRevenue ?? dashboardStats?.kpis?.revenue ?? dashboardStats?.revenue,
    0
  );

  const todayRevenue = parseRevenue(
    dashboardStats?.revenue?.dailyRevenue ?? dashboardStats?.kpis?.todayRevenue ?? dashboardStats?.todayRevenue,
    0
  );

  const activeMaintenance =
    dashboardStats?.amenityKpis?.underMaintenance ??
    dashboardStats?.kpis?.activeMaintenance ??
    dashboardStats?.underMaintenance ??
    0;

  const totalFacilities =
    dashboardStats?.amenityKpis?.activeAmenities ??
    dashboardStats?.amenityKpis?.totalAmenities ??
    dashboardStats?.kpis?.totalAmenities ??
    dashboardStats?.totalAmenities ??
    0;

  const pendingApprovals = Number(dashboardStats?.bookingKpis?.pendingApprovals ?? 0);
  const needsDecision = Number(dashboardStats?.bookingKpis?.needsDecision ?? 0);

  const kpiCards: KPICardProps[] = [
    {
      title: t('amenity_dash_month', 'Collected this month'),
      value: `₹${totalRevenue.toLocaleString('en-IN')}`,
      subtitle: t('amenity_dash_month_sub', 'Wallet, online & cash'),
      iconName: 'IndianRupee',
      variant: 'default',
      onPress: () => router.navigate('/(resident)/amenities/ledgers' as any),
    },
    {
      title: t('amenity_dash_today', 'Collected today'),
      value: `₹${todayRevenue.toLocaleString('en-IN')}`,
      iconName: 'TrendingUp',
      variant: 'success',
    },
    {
      title: t('amenity_admin_kpi_approvals', 'Awaiting approval'),
      value: String(pendingApprovals),
      subtitle: t('amenity_admin_kpi_approvals_sub', 'Approve or reject'),
      iconName: 'Hourglass',
      variant: 'warning',
      onPress: () => router.push('/(resident)/amenities/admin-bookings' as any),
    },
    {
      title: t('amenity_admin_kpi_review', 'Needs decision'),
      value: String(needsDecision),
      subtitle: t('amenity_admin_kpi_review_sub', 'No-shows, unpaid, returns'),
      iconName: 'ShieldAlert',
      variant: 'destructive',
      onPress: () => router.push('/(resident)/amenities/admin-bookings' as any),
    },
    {
      title: t('under_maintenance', 'Maintenance'),
      value: `${activeMaintenance} ${t('active', 'Active')}`,
      subtitle: t('upkeep_tasks', 'Upkeep & Tasks'),
      iconName: 'Wrench',
      variant: 'warning',
      onPress: () => router.navigate('/(resident)/amenities/maintenance' as any),
    },
    {
      title: t('amenities_facilities', 'Facilities'),
      value: `${totalFacilities} ${t('active', 'Active')}`,
      subtitle: t('open_for_booking', 'Open for booking'),
      iconName: 'Building2',
      variant: 'info',
      onPress: () => router.navigate('/(resident)/amenities/admin-master' as any),
    },
  ];

  return (
    <ScreenShell
      title={t('amenities_facilities', 'Amenities & Facilities')}
      subtitle={t('feature_amenities_discover_sub', 'Facility bookings, ledger revenue & maintenance')}
      iconName="BarChart3"
      scrollable={false}
      loading={loading && !dashboardStats}
      error={error}
      onRetry={loadData}
      headerRight={
        <Button
          variant="default"
          size="sm"
          onPress={() => router.navigate('/(resident)/amenities/discover' as any)}
          className="rounded-full px-4"
          accessibilityRole="button"
          accessibilityLabel="Discover Amenities"
        >
          <Icon as={Compass} size={16} className="text-primary-foreground" />
          <Text className="text-xs font-bold text-primary-foreground">{t('discover', 'Discover')}</Text>
        </Button>
      }
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-6 pb-28 pt-4"
        contentContainerStyle={{ paddingHorizontal: gutter }}
      >
        {/* Universal Top KPI Metrics Strip */}
        <EnterView index={0}>
          <KPIDashboardStrip cards={kpiCards} loading={loading && !dashboardStats} />
        </EnterView>

        {/* 2. All Features Module Grid */}
        <EnterView index={1}>
          <MobileQuickNavHub />
        </EnterView>

        {/* 3. Live Gate Access Log Feed */}
        <EnterView index={2}>
          <MobileLiveActivityWidget />
        </EnterView>
      </ScrollView>
    </ScreenShell>
  );
}
