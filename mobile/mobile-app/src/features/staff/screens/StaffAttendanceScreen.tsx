import React, { useState, useMemo, useEffect } from 'react';
import { View, ScrollView, RefreshControl, Alert } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { EnterView, PressableScale } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import { useStaffManagement } from '../hooks/useStaffManagement';
import { StaffAttendanceCard } from '../components/StaffAttendanceCard';
import { StaffMemberAttendanceModal } from '../components/StaffMemberAttendanceModal';
import { StaffAttendanceFilterSheet } from '../components/StaffAttendanceFilterSheet';
import { StaffMember, staffService } from '../services/staffService';
import {
  ShieldAlert,
  RotateCw,
  CalendarClock,
  FileDown,
  Filter,
  FileSpreadsheet,
  FileText,
} from 'lucide-react-native';
import { downloadCSVFile, downloadExcelFile, downloadPDFFile } from '@/src/utils/downloadHelper';
import { SpinIcon } from '@/components/ui/SpinIcon';

export const StaffAttendanceScreen: React.FC = () => {
  const router = useRouter();
  const { colors } = useTheme();
  const { isTablet } = useResponsive();
  const user = useSelector((state: RootState) => state.auth.user);

  const canAccess = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_attendance', permission: 'staff:attendance', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  const {
    activeOrgId,
    staffList,
    attendanceStats,
    attendanceRecords,
    rawAttendanceCount,
    isAttendanceLoading,
    attendanceError,
    attendanceStatusFilter,
    setAttendanceStatusFilter,
    attendanceGateFilter,
    setAttendanceGateFilter,
    attendanceDepartmentFilter,
    setAttendanceDepartmentFilter,
    attendanceRoleFilter,
    setAttendanceRoleFilter,
    attendanceDepartmentOptions,
    attendanceRoleOptions,
    attendanceStaffFilter,
    setAttendanceStaffFilter,
    attendanceStartDate,
    setAttendanceStartDate,
    attendanceEndDate,
    setAttendanceEndDate,
    attendanceSearch,
    setAttendanceSearch,
    loadAttendance,
  } = useStaffManagement();

  // Load attendance logs on mount
  useEffect(() => {
    loadAttendance();
  }, []);

  const [showAttendanceFilterSheet, setShowAttendanceFilterSheet] = useState(false);
  const [showExportSheet, setShowExportSheet] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [attendanceReportMember, setAttendanceReportMember] = useState<{
    member: StaffMember | { name: string; department?: string; _id: string };
    records: any[];
  } | null>(null);

  // Active filter count for Attendance logs
  const activeAttendanceFilterCount = useMemo(() => {
    let count = 0;
    if (attendanceStatusFilter !== 'ALL') count++;
    if (attendanceGateFilter !== 'ALL') count++;
    if (attendanceDepartmentFilter !== 'ALL') count++;
    if (attendanceRoleFilter !== 'ALL') count++;
    if (attendanceStaffFilter !== 'ALL') count++;
    if (attendanceStartDate) count++;
    if (attendanceEndDate) count++;
    return count;
  }, [
    attendanceStatusFilter,
    attendanceGateFilter,
    attendanceDepartmentFilter,
    attendanceRoleFilter,
    attendanceStaffFilter,
    attendanceStartDate,
    attendanceEndDate,
  ]);

  const handleResetAttendanceFilters = () => {
    setAttendanceStatusFilter('ALL');
    setAttendanceGateFilter('ALL');
    setAttendanceDepartmentFilter('ALL');
    setAttendanceRoleFilter('ALL');
    setAttendanceStaffFilter('ALL');
    setAttendanceStartDate('');
    setAttendanceEndDate('');
    loadAttendance({
      status: 'ALL',
      department: 'ALL',
      staffCategory: 'ALL',
      startDate: '',
      endDate: '',
      search: attendanceSearch,
    });
  };

  const handleApplyAttendanceFilters = () => {
    loadAttendance({
      status: attendanceStatusFilter,
      department: attendanceDepartmentFilter,
      staffCategory: attendanceRoleFilter,
      startDate: attendanceStartDate,
      endDate: attendanceEndDate,
      search: attendanceSearch,
    });
  };

  // The server builds the file (readable dates/times, hours worked, absent days, summary sheets) from
  // the same filters shown on this screen, so the export always matches what the guard/admin sees.
  const buildExportQuery = () => {
    const query: Record<string, string> = {};
    if (attendanceStatusFilter !== 'ALL') query.status = attendanceStatusFilter;
    if (attendanceGateFilter !== 'ALL') query.gateId = attendanceGateFilter;
    if (attendanceDepartmentFilter !== 'ALL') {
      if (attendanceDepartmentFilter.startsWith('trade:')) query.departmentOther = attendanceDepartmentFilter.slice(6);
      else query.department = attendanceDepartmentFilter;
    }
    if (attendanceRoleFilter !== 'ALL') {
      if (attendanceRoleFilter.startsWith('role:')) query.roleId = attendanceRoleFilter.slice(5);
      else query.staffCategory = attendanceRoleFilter;
    }
    if (attendanceStaffFilter !== 'ALL') query.technicianId = attendanceStaffFilter;
    if (attendanceStartDate) query.startDate = attendanceStartDate;
    if (attendanceEndDate) query.endDate = attendanceEndDate;
    if (attendanceSearch.trim()) query.search = attendanceSearch.trim();
    return query;
  };

  const exportFileName = (ext: 'csv' | 'xlsx' | 'pdf') => {
    const today = new Date().toISOString().split('T')[0];
    const period =
      attendanceStartDate && attendanceEndDate && attendanceStartDate !== attendanceEndDate
        ? `${attendanceStartDate}_to_${attendanceEndDate}`
        : attendanceStartDate || today;
    return `staff_attendance_${period}.${ext}`;
  };

  const handleExportCSV = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildExportQuery(), 'csv');
      const text = typeof (blob as any)?.text === 'function' ? await blob.text() : String(blob || '');
      // Blob.text() drops the UTF-8 BOM; put it back so Excel shows non-English names correctly.
      await downloadCSVFile(text.startsWith('\uFEFF') ? text : `\uFEFF${text}`, exportFileName('csv'));
    } catch (err: any) {
      Alert.alert('Export Failed', err?.response?.data?.message || err?.message || 'Could not export attendance records.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildExportQuery(), 'pdf');
      await downloadPDFFile(blob, exportFileName('pdf'));
      Alert.alert('Export Successful', 'Attendance PDF downloaded successfully.');
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export attendance PDF.');
    } finally {
      setIsExporting(false);
    }
  };
  const handleExportExcel = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildExportQuery(), 'xlsx');
      await downloadExcelFile(blob, exportFileName('xlsx'));
    } catch (err: any) {
      Alert.alert('Export Failed', err?.response?.data?.message || err?.message || 'Could not export attendance records.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleRefresh = () => {
    loadAttendance();
  };

  // RBAC Guard
  if (!canAccess) {
    return (
      <ScreenShell title="Staff Attendance" subtitle="Staff Management">
        <View className="flex-1 items-center justify-center p-6">
          <EmptyState
            title="Access Restricted"
            description="You do not have the required staff:attendance permissions to view attendance logs."
            icon={ShieldAlert}
            actionLabel="Return"
            onAction={() => router.back()}
          />
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title="Staff Attendance"
      subtitle="Gate Attendance & Reports"
      headerRight={
        <Button
          size="icon"
          variant="ghost"
          className="rounded-full"
          onPress={handleRefresh}
          disabled={isAttendanceLoading}
          accessibilityLabel="Refresh attendance"
        >
          <SpinIcon as={RotateCw} spinning={!!isAttendanceLoading} size={18} className="text-foreground" />
        </Button>
      }
    >
      {/* Attendance Summary Metrics */}
      <EnterView index={0} className="flex-row items-stretch gap-2 px-4 py-2">
          <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
            <Text className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1}>
              {attendanceStats?.totalSessions ?? 0}
            </Text>
            <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              Total
            </Text>
          </View>
          <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
            <Text className="text-xl font-extrabold tracking-tight text-warning" numberOfLines={1}>
              {attendanceStats?.openSessions ?? 0}
            </Text>
            <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              On-Site
            </Text>
          </View>
          <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
            <Text className="text-xl font-extrabold tracking-tight text-success" numberOfLines={1}>
              {attendanceStats?.closedSessions ?? 0}
            </Text>
            <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
              Completed
            </Text>
          </View>
          <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
            <Text
              className={`text-xl font-extrabold tracking-tight ${
                (attendanceStats?.missingCheckoutSessions ?? 0) > 0 ? 'text-danger' : 'text-foreground'
              }`}
            >
              {attendanceStats?.missingCheckoutSessions ?? 0}
            </Text>
            <Text
              className={`mt-0.5 text-center text-2xs ${
                (attendanceStats?.missingCheckoutSessions ?? 0) > 0
                  ? 'font-semibold text-danger'
                  : 'font-medium text-muted-foreground'
              }`}
              numberOfLines={1}
            >
              Exceptions
            </Text>
          </View>
      </EnterView>

      {/* Search & Filter Bar */}
      <SearchFilterBar
        searchValue={attendanceSearch}
        onSearchChange={setAttendanceSearch}
        searchPlaceholder="Search logs by staff name or code..."
        onFilterPress={() => setShowAttendanceFilterSheet(true)}
        activeFilterCount={activeAttendanceFilterCount}
      />

      {/* Export Toolbar & Quick Actions */}
      <View className="mb-2 flex-row items-center justify-between gap-2 px-4">
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
          <Text className="text-xs font-medium text-muted-foreground">
            {attendanceRecords.length} record{attendanceRecords.length === 1 ? '' : 's'} displayed
          </Text>
          {activeAttendanceFilterCount > 0 ? (
            <View className="rounded-full bg-primary/10 px-2 py-0.5">
              <Text className="text-2xs font-bold text-primary-ink">
                {activeAttendanceFilterCount} filter{activeAttendanceFilterCount === 1 ? '' : 's'} active
              </Text>
            </View>
          ) : null}
        </View>

        {/* Single Export Button with CSV & Excel Options */}
        <Button
          variant="outline"
          size="sm"
          leftIcon={FileDown}
          onPress={() => setShowExportSheet(true)}
          disabled={isExporting}
          accessibilityLabel="Export Attendance Records"
        >
          Export
        </Button>
      </View>

      {/* Main Attendance Record List */}
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-4 pt-1 pb-24"
        refreshControl={
          <RefreshControl
            refreshing={isAttendanceLoading}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        {/* Error Banner */}
        {attendanceError ? (
          <View
            accessibilityRole="alert"
            className="mb-3 flex-row items-center rounded-xl border border-danger/20 bg-danger-soft px-4 py-3"
          >
            <Text className="min-w-0 flex-1 text-xs font-medium text-danger">{attendanceError}</Text>
          </View>
        ) : null}

        {/* Loading Skeletons */}
        {isAttendanceLoading && attendanceRecords.length === 0 ? (
          <SkeletonLoader count={4} />
        ) : attendanceRecords.length === 0 ? (
          <View className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
          <EmptyState
            title="No Attendance Records"
            description={
              activeAttendanceFilterCount > 0
                ? 'No attendance records match your active filter criteria.'
                : 'No staff gate attendance records have been registered for this community yet.'
            }
            icon={CalendarClock}
            actionLabel={activeAttendanceFilterCount > 0 ? 'Clear All Filters' : undefined}
            onAction={activeAttendanceFilterCount > 0 ? handleResetAttendanceFilters : undefined}
          />
          </View>
        ) : (
          <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }} gap={isTablet ? 12 : 0}>
            {attendanceRecords.map((record) => {
              const staffObj = typeof record.technicianId === 'object' && record.technicianId ? record.technicianId : null;
              const sName = staffObj?.name || record.staffCode || 'Staff Member';
              const sDept = staffObj?.department || 'General';
              const sId = staffObj?._id || String(record.technicianId);

              return (
                <PressableScale
                  key={record._id}
                  onPress={() => {
                    const memberRecords = attendanceRecords.filter((r) => {
                      const targetId = typeof r.technicianId === 'object' && r.technicianId ? r.technicianId._id : String(r.technicianId);
                      return targetId === sId;
                    });
                    setAttendanceReportMember({
                      member: { _id: sId, name: sName, department: sDept },
                      records: memberRecords,
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`View full attendance dossier for ${sName}`}
                >
                  <StaffAttendanceCard record={record} />
                </PressableScale>
              );
            })}
          </AdaptiveGrid>
        )}
      </ScrollView>

      {/* Filter Sheet & Dossier Modal */}
      <StaffAttendanceFilterSheet
        visible={showAttendanceFilterSheet}
        selectedStatus={attendanceStatusFilter}
        selectedDepartment={attendanceDepartmentFilter}
        selectedRole={attendanceRoleFilter}
        departmentOptions={attendanceDepartmentOptions}
        roleOptions={attendanceRoleOptions}
        startDate={attendanceStartDate}
        endDate={attendanceEndDate}
        onSelectStatus={setAttendanceStatusFilter}
        onSelectDepartment={setAttendanceDepartmentFilter}
        onSelectRole={setAttendanceRoleFilter}
        onChangeStartDate={setAttendanceStartDate}
        onChangeEndDate={setAttendanceEndDate}
        onApplyFilters={handleApplyAttendanceFilters}
        onReset={handleResetAttendanceFilters}
        onClose={() => setShowAttendanceFilterSheet(false)}
      />

      {/* Export Options Sheet */}
      <BottomSheet
        visible={showExportSheet}
        onClose={() => setShowExportSheet(false)}
        title="Export Attendance Records"
      >
        <View className="gap-3 p-4">
          <Text className="mb-1 text-xs font-medium leading-snug text-muted-foreground">
            Choose your preferred format to download the filtered staff gate attendance records:
          </Text>

          {/* CSV Option Card */}
          <PressableScale
            onPress={() => {
              setShowExportSheet(false);
              handleExportCSV();
            }}
            disabled={isExporting}
            className="flex-row items-center gap-3 rounded-2xl bg-muted p-4"
            accessibilityRole="button"
            accessibilityLabel="Download CSV report"
          >
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
              <Icon as={FileDown} size={20} className="text-primary" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">CSV Spreadsheet (.csv)</Text>
              <Text className="mt-0.5 text-xs font-medium leading-snug text-muted-foreground">
                Comma-separated file suitable for imports, text editors, and data pipelines.
              </Text>
            </View>
          </PressableScale>

          {/* Excel Option Card */}
          <PressableScale
            onPress={() => {
              setShowExportSheet(false);
              handleExportExcel();
            }}
            disabled={isExporting}
            className="flex-row items-center gap-3 rounded-2xl bg-muted p-4"
            accessibilityRole="button"
            accessibilityLabel="Download Excel workbook"
          >
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-success-soft">
              <Icon as={FileSpreadsheet} size={20} className="text-success" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">Microsoft Excel (.xlsx)</Text>
              <Text className="mt-0.5 text-xs font-medium leading-snug text-muted-foreground">
                Formatted workbook with styled columns for Excel, Numbers, and Google Sheets.
              </Text>
            </View>
          </PressableScale>

          <PressableScale
            onPress={() => { setShowExportSheet(false); handleExportPDF(); }}
            disabled={isExporting}
            className="flex-row items-center gap-3 rounded-2xl bg-muted p-4"
            accessibilityRole="button"
            accessibilityLabel="Download PDF report"
          >
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-soft">
              <Icon as={FileText} size={20} className="text-danger" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="text-sm font-bold text-foreground">PDF Document (.pdf)</Text>
              <Text className="mt-0.5 text-xs font-medium leading-snug text-muted-foreground">
                Printable attendance report using the selected filters.
              </Text>
            </View>
          </PressableScale>
          <Button
            variant="outline"
            className="mt-2 w-full"
            onPress={() => setShowExportSheet(false)}
          >
            Cancel
          </Button>
        </View>
      </BottomSheet>

      <StaffMemberAttendanceModal
        visible={Boolean(attendanceReportMember)}
        onClose={() => setAttendanceReportMember(null)}
        staffName={attendanceReportMember?.member?.name || 'Staff Member'}
        department={attendanceReportMember?.member?.department}
        records={attendanceReportMember?.records || []}
      />
    </ScreenShell>
  );
};

export default StaffAttendanceScreen;





