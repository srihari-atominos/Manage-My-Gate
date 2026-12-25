import React, { useEffect, useCallback } from 'react';
import { ScrollView, RefreshControl } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonAnalytics } from '@/components/ui/Skeleton';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { VisitorAnalyticsCard } from '@/src/features/visitor/components/admin/VisitorAnalyticsCard';
import { CategoryDistributionCard } from '@/src/features/visitor/components/admin/CategoryDistributionCard';
import { RealtimeMetricChart } from '@/components/analytics/RealtimeMetricChart';
import { ActivityHeatmap } from '@/components/analytics/ActivityHeatmap';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { ResponsiveContainer } from '@/components/ds/ResponsiveContainer';
import { EnterView } from '@/lib/theme';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
export default function AdminVisitorAnalyticsScreen() {
  const { analytics, status, error, loadAnalytics } = useAdminVisitor();

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleRefresh = useCallback(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Computed from real gate logs in fetchAdminAnalytics (today's arrivals, last 7 days' density).
  const hourlyTelemetry = analytics?.hourlyArrivals || [];
  const heatmapData = analytics?.weeklyDensity || [];

  return (
    <ScreenShell
      title="Gate Visitor Analytics"
      subtitle="Check-in trends, traffic hours & gate metrics"
      iconName="BarChart3"
      scrollable={false}
      loading={status === 'loading' && !analytics}
      skeleton={<SkeletonAnalytics count={2} />}
      error={error}
      onRetry={handleRefresh}
    >
      <ScrollView {...screenScrollProps}
        className="flex-1 bg-background"
        contentContainerClassName="py-4 pb-28"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={status === 'loading'} onRefresh={handleRefresh} />}
      >
        <ResponsiveContainer className="gap-4">
          {/* Error notification banner */}
          {status === 'failed' && error && (
            <ErrorBanner message={error} onRetry={handleRefresh} />
          )}

          {/* 1. Primary Gate Traffic KPI Summary */}
          <EnterView index={0}>
            <VisitorAnalyticsCard
              analytics={analytics}
              loading={status === 'loading'}
            />
          </EnterView>

          {/* Charts sit side by side on tablets in landscape */}
          <EnterView index={1}>
            <AdaptiveGrid columns={{ phone: 1, tablet: 1, tabletLandscape: 2 }}>
              {/* 2. Real-Time Hourly Arrival Telemetry Chart */}
              <RealtimeMetricChart
                title="Gate Traffic Volume (Hourly Arrivals)"
                data={hourlyTelemetry}
                currentValOverride={analytics?.totalEntriesToday ?? 0}
                subtitle={`Peak: ${analytics?.peakHour || '—'}`}
              />

              {/* 3. Pass Category Distribution Breakdown Card */}
              <CategoryDistributionCard
                categories={analytics?.categoryDistribution || []}
              />
            </AdaptiveGrid>
          </EnterView>

          {/* 4. Weekly Gate Traffic Density Heatmap */}
          <EnterView index={2}>
            <ActivityHeatmap
              title="Weekly Traffic Density Heatmap"
              data={heatmapData}
            />
          </EnterView>
        </ResponsiveContainer>
      </ScrollView>
    </ScreenShell>
  );
}
