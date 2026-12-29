import Animated from 'react-native-reanimated';
import { EnterView, enter } from '@/lib/theme';
import React, { useState, useMemo } from 'react';
import { Alert, View } from 'react-native';
import { Download } from 'lucide-react-native';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { fetchAllSecurityLogs, securityLogsCsv } from '@/src/features/amenities/utils/securityLogsCsv';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { csvTime } from '@/src/utils/csv';
import { downloadCSVFile } from '@/src/utils/downloadHelper';
import { useTranslation } from '@/src/utils/i18n';
import { Redirect } from 'expo-router';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonSearchCards } from '@/components/ui/Skeleton';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { KPIRow } from '@/components/ui/KPIRow';
import { KPICardProps } from '@/components/ui/KPICard';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/ui/button';
import { AmenitySecurityLogCard } from '@/src/features/amenities/components/AmenitySecurityLogCard';
import { SecurityLogDetailModal } from '@/src/features/amenities/components/SecurityLogDetailModal';
import { SecurityLog } from '@/src/features/amenities/services/securityLogApi';
import { useSecurityLogs } from '@/src/features/amenities/hooks/useSecurityLogs';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

export default function AmenitySecurityLogsScreen() {
  // Access check only. Every other hook lives in AmenitySecurityLogsScreenContent, so a permission change while the
  // screen is open swaps components instead of changing the hook order (which crashes React).
  const { user } = useAuth();
  const hasLogsAccess =
    isFeatureAllowedForUser({ id: 'amenities_security_logs', permission: 'amenities:security_logs' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_dashboard', permission: 'amenities:dashboard' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_master', permission: 'amenities:amenities' }, user);
  if (user && !hasLogsAccess) {
    if (isFeatureAllowedForUser({ id: 'amenities_discover', permission: 'amenities:discover' }, user)) {
      return <Redirect href={'/(resident)/amenities/discover' as any} />;
    }
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return <AmenitySecurityLogsScreenContent />;
}

function AmenitySecurityLogsScreenContent() {
  const { user } = useAuth();

  // Guard: Users without security guard / log permissions are redirected

  const {
    logs,
    dashboard,
    pagination,
    filters,
    loading,
    error,
    loadData,
    handleFilterChange,
    handlePageChange,
    handleClearFilters,
    handleDeleteLog,
  } = useSecurityLogs();

  const { t } = useTranslation();
  const isGuard = useUiPersona() === 'guard';
  const [exporting, setExporting] = useState(false);
  const exportLogs = async () => {
    setExporting(true);
    try {
      const all = await fetchAllSecurityLogs(filters);
      if (all.length === 0) {
        Alert.alert(t('export_csv', 'Export CSV'), t('gate_no_logs_export', 'No logs to export.'));
        return;
      }
      await downloadCSVFile(securityLogsCsv(all), `amenity-security-logs-${csvTime(new Date().toISOString()).slice(0, 10)}.csv`);
    } catch {
      Alert.alert(t('error', 'Error'), t('gate_export_failed', 'Could not export the logs. Try again.'));
    } finally {
      setExporting(false);
    }
  };

  const [selectedLog, setSelectedLog] = useState<SecurityLog | null>(null);

  const scanTypeTabs = useMemo(
    () => [
      { value: '', label: 'All Types' },
      { value: 'Entry', label: 'Entry' },
      { value: 'Exit', label: 'Exit' },
      { value: 'Denied', label: 'Denied' },
      { value: 'Manual Verification', label: 'Manual' },
    ],
    []
  );

  const activeVisitors = Math.max(0, (dashboard?.entries || 0) - (dashboard?.exits || 0));

  const kpiCards: KPICardProps[] = useMemo(
    () => [
      {
        title: "Today's Entries",
        value: dashboard?.entries || 0,
        iconName: 'DoorOpen',
        variant: 'success',
      },
      {
        title: "Today's Exits",
        value: dashboard?.exits || 0,
        iconName: 'DoorClosed',
        variant: 'info',
      },
      {
        title: 'Denied Access',
        value: dashboard?.denied || 0,
        iconName: 'ShieldAlert',
        variant: 'destructive',
      },
      {
        title: 'Active in Facility',
        value: activeVisitors,
        iconName: 'Users',
        variant: 'default',
      },
    ],
    [dashboard?.entries, dashboard?.exits, dashboard?.denied, activeVisitors]
  );

  const renderHeader = () => (
    <EnterView index={0} className="mb-3 gap-3">
      {/* 2x2 Telemetry Header KPI Grid */}
      <KPIRow layout="grid" cards={kpiCards} loading={loading && logs.length === 0} className="px-0" />

      {/* Search & Moveable Slide Status Filter Bar */}
      <View className="gap-3">

        {Boolean(filters.search || filters.scanType) && (
          <Button
            variant="outline"
            size="sm"
            onPress={handleClearFilters}
            className="self-end"
          >
            Clear Filters
          </Button>
        )}
      </View>

      {/* Error Retry Banner */}
      {error && (
        <ErrorBanner
          message={error}
          onRetry={loadData}
          className="my-1"
        />
      )}
    </EnterView>
  );

  return (
    <ScreenShell
      title="Amenity Security Logs"
      subtitle="Gate scanner verification audit logs & real-time entry history"
      iconName="ClipboardList"
      headerRight={
        isGuard ? (
          <HeaderActionButton
            icon={Download}
            onPress={exportLogs}
            loading={exporting}
            accessibilityLabel={t('export_csv', 'Export CSV')}
            className="size-11"
          />
        ) : undefined
      }
      loading={loading && logs.length === 0}
      skeleton={<SkeletonSearchCards count={4} kpiCount={4} />}
      error={error}
      onRetry={loadData}
    >
      <View className="flex-1 bg-background">
        {/* Virtualized Paginated Log List */}
        <PaginatedList<SecurityLog>
          data={logs}
          renderItem={(item, index) => (
            <Animated.View key={item._id} entering={index <= 8 ? enter.rise(index) : undefined}>
              <AmenitySecurityLogCard log={item} onPress={setSelectedLog} />
            </Animated.View>
          )}
          pagination={{
            currentPage: (pagination as any).currentPage || pagination.page || 1,
            totalPages: pagination.totalPages || 1,
            totalRecords: (pagination as any).totalRecords || pagination.total || logs.length,
            limit: pagination.limit || 20,
          }}
          onLoadMore={() => {
            const current = (pagination as any).currentPage || pagination.page || 1;
            if (current < pagination.totalPages) {
              handlePageChange(current + 1);
            }
          }}
          onRefresh={loadData}
          loading={loading}
          paginationSummary
          stickyHeader={
  <SearchFilterBar
            searchValue={filters.search || ''}
            onSearchChange={(text) => handleFilterChange('search', text)}
            searchPlaceholder="Search resident, amenity, guard..."
            sortOptions={scanTypeTabs}
            currentSort={filters.scanType || ''}
            onSortChange={(tabKey) => handleFilterChange('scanType', tabKey)}
            variant="default"
            className="px-0 py-0 border-0"
          />
          }
          ListHeaderComponent={renderHeader()}
          emptyIcon="ClipboardList"
          emptyTitle="No Audit Logs Found"
          emptySubtitle="Security scanner logs matching your search and filter will appear here."
          contentContainerClassName="px-4 pt-2 pb-28"
        />
      </View>

      {/* Security Log Details Inspection Modal */}
      <SecurityLogDetailModal
        visible={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        onDelete={handleDeleteLog}
        log={selectedLog}
      />
    </ScreenShell>
  );
}
