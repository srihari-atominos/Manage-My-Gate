import React, { useState, useMemo, useEffect } from 'react';
import { View, ScrollView, FlatList, RefreshControl, Alert, Pressable } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { FAB } from '@/components/ui/FAB';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { cn } from '@/lib/utils';
import Animated from 'react-native-reanimated';
import { EnterView, PressableScale, enter } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import {
  useStaffManagement,
  StaffCard,
  StaffAttendanceCard,
  StaffMemberAttendanceModal,
  StaffFormModal,
  StaffDetailModal,
  StaffFilterSheet,
  StaffAttendanceFilterSheet,
  StaffMember,
  CreateStaffPayload,
  UpdateStaffPayload,
  ResidentStaffScreen,
  StaffDashboardScreen,
  staffService,
} from '@/src/features/staff';
import { useTranslation } from '@/src/utils/i18n';
import { useStaffToast } from '@/src/features/staff/hooks/useStaffToast';
import { useStaffDeleteImpact, buildStaffDeleteMessage } from '@/src/features/staff/hooks/useStaffDeleteImpact';
import {
  Users,
  ShieldAlert,
  Plus,
  RotateCw,
  CalendarClock,
  Home,
  UserCheck,
  FileDown,
  Filter,
  FileSpreadsheet,
  FileText,
} from 'lucide-react-native';
import { downloadCSVFile, downloadExcelFile, downloadPDFFile } from '@/src/utils/downloadHelper';
import { SpinIcon } from '@/components/ui/SpinIcon';

export default function StaffManagementScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const listColumns = responsive.columns({ phone: 1, tablet: 2, tabletLandscape: 3 });
  const params = useLocalSearchParams<{ tab?: string }>();
  const user = useSelector((state: RootState) => state.auth.user);

  // Tab permissions
  const canAccessDirectory = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_directory', permission: 'staff:view', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  const canAccessAttendance = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_attendance', permission: 'staff:attendance', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  const canAccessAllocations = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_allocations', permission: 'staff:assign_unit', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  const canAccessPortal = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_portal', permission: 'staff:view_own', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  // Determine initial valid tab
  const getInitialTab = (): 'directory' | 'attendance' | 'allocations' | 'portal' => {
    const requested = params?.tab as 'directory' | 'attendance' | 'allocations' | 'portal' | undefined;
    if (requested === 'attendance' && canAccessAttendance) return 'attendance';
    if (requested === 'allocations' && canAccessAllocations) return 'allocations';
    if (requested === 'portal' && canAccessPortal) return 'portal';
    if (requested === 'directory' && canAccessDirectory) return 'directory';

    if (canAccessDirectory) return 'directory';
    if (canAccessAttendance) return 'attendance';
    if (canAccessAllocations) return 'allocations';
    if (canAccessPortal) return 'portal';
    return 'directory';
  };

  const [activeTab, setActiveTab] = useState<'directory' | 'attendance' | 'allocations' | 'portal'>(getInitialTab);

  // Sync tab param if it changes dynamically
  useEffect(() => {
    if (params?.tab) {
      const requested = params.tab as 'directory' | 'attendance' | 'allocations' | 'portal';
      if (requested === 'attendance' && canAccessAttendance) setActiveTab('attendance');
      else if (requested === 'allocations' && canAccessAllocations) setActiveTab('allocations');
      else if (requested === 'portal' && canAccessPortal) setActiveTab('portal');
      else if (requested === 'directory' && canAccessDirectory) setActiveTab('directory');
    }
  }, [params?.tab, canAccessDirectory, canAccessAttendance, canAccessAllocations, canAccessPortal]);

  const {
    hasViewPermission,
    hasManagePermission,
    activeOrgId,
    staffList,
    rawCount,
    metrics,
    isLoading,
    isSubmitting,
    error,
    selectedStaff,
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
    attendanceStaffFilter,
    setAttendanceStaffFilter,
    attendanceRoleFilter,
    setAttendanceRoleFilter,
    attendanceDepartmentOptions,
    attendanceRoleOptions,
    attendanceStartDate,
    setAttendanceStartDate,
    attendanceEndDate,
    setAttendanceEndDate,
    attendanceSearch,
    setAttendanceSearch,
    loadAttendance,
    searchQuery,
    setSearchQuery,
    selectedDepartment,
    setSelectedDepartment,
    selectedType,
    setSelectedType,
    selectedStatus,
    setSelectedStatus,
    loadStaff,
    createStaff,
    updateStaff,
    deleteStaff,
    selectStaff,
    clearError,
  } = useStaffManagement();

  // Modal visibility states
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [showAttendanceFilterSheet, setShowAttendanceFilterSheet] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);
  const { showToast, toastNode } = useStaffToast();
  const deleteUnitCount = useStaffDeleteImpact(deletingStaff);
  const [isExporting, setIsExporting] = useState(false);
  const [attendanceReportMember, setAttendanceReportMember] = useState<{
    member: StaffMember | { name: string; department?: string; _id: string };
    records: any[];
  } | null>(null);

  // Active filter count for Attendance logs (strictly 4 criteria)
  const activeAttendanceFilterCount = useMemo(() => {
    let count = 0;
    if (attendanceStatusFilter !== 'ALL') count++;
    if (attendanceDepartmentFilter !== 'ALL') count++;
    if (attendanceRoleFilter !== 'ALL') count++;
    if (attendanceStartDate || attendanceEndDate) count++;
    return count;
  }, [
    attendanceStatusFilter,
    attendanceDepartmentFilter,
    attendanceRoleFilter,
    attendanceStartDate,
    attendanceEndDate,
  ]);

  const attendanceRangeLabel = attendanceStartDate || attendanceEndDate
    ? `${attendanceStartDate || 'Start'} to ${attendanceEndDate || 'Today'}`
    : 'All attendance';

  const handleResetAttendanceFilters = () => {
    setAttendanceStatusFilter('ALL');
    setAttendanceDepartmentFilter('ALL');
    setAttendanceRoleFilter('ALL');
    setAttendanceStartDate('');
    setAttendanceEndDate('');
    setAttendanceGateFilter('ALL');
    setAttendanceStaffFilter('ALL');
    loadAttendance({
      status: undefined,
      department: undefined,
      staffCategory: undefined,
      startDate: undefined,
      endDate: undefined,
      search: attendanceSearch.trim() || undefined,
    });
  };

  const buildAttendanceExportQuery = () => {
    const query: Record<string, string> = {};
    if (attendanceStatusFilter !== 'ALL') query.status = attendanceStatusFilter;
    if (attendanceDepartmentFilter !== 'ALL') {
      if (attendanceDepartmentFilter.startsWith('trade:')) query.departmentOther = attendanceDepartmentFilter.slice(6);
      else query.department = attendanceDepartmentFilter;
    }
    if (attendanceRoleFilter !== 'ALL') {
      if (attendanceRoleFilter.startsWith('role:')) query.roleId = attendanceRoleFilter.slice(5);
      else query.staffCategory = attendanceRoleFilter;
    }
    if (attendanceStartDate) query.startDate = attendanceStartDate;
    if (attendanceEndDate) query.endDate = attendanceEndDate;
    if (attendanceSearch.trim()) query.search = attendanceSearch.trim();
    return query;
  };

  const handleExportAttendanceCSV = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildAttendanceExportQuery(), 'csv');
      await downloadCSVFile(typeof (blob as any)?.text === 'function' ? await (blob as any).text() : String(blob || ''), `staff_attendance_${new Date().toISOString().split('T')[0]}.csv`);
      Alert.alert('Export Successful', 'Attendance report exported with the selected filters.');
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export attendance records.');
    } finally { setIsExporting(false); }
  };

  const handleExportAttendancePDF = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildAttendanceExportQuery(), 'pdf');
      await downloadPDFFile(blob, `staff_attendance_${new Date().toISOString().split('T')[0]}.pdf`);
      Alert.alert('Export Successful', 'Attendance PDF exported with the selected filters.');
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export attendance PDF.');
    } finally { setIsExporting(false); }
  };
  const handleExportAttendanceExcel = async () => {
    try {
      setIsExporting(true);
      const blob = await staffService.exportAttendanceReport(buildAttendanceExportQuery(), 'xlsx');
      await downloadExcelFile(blob, `staff_attendance_${new Date().toISOString().split('T')[0]}.xlsx`);
      Alert.alert('Export Successful', 'Attendance report exported with the selected filters.');
    } catch (err: any) {
      Alert.alert('Export Failed', err?.message || 'Could not export attendance records.');
    } finally { setIsExporting(false); }
  };
  // Active filter count for Staff Directory
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedDepartment !== 'ALL') count++;
    if (selectedType !== 'ALL') count++;
    if (selectedStatus !== 'ALL') count++;
    return count;
  }, [selectedDepartment, selectedType, selectedStatus]);

  const handleResetFilters = () => {
    setSelectedDepartment('ALL');
    setSelectedType('ALL');
    setSelectedStatus('ALL');
  };

  const handleOpenCreate = () => {
    setEditingStaff(null);
    setShowFormModal(true);
  };

  const handleOpenEdit = (member: StaffMember) => {
    setEditingStaff(member);
    setShowFormModal(true);
  };

  const handleOpenDetails = (member: StaffMember) => {
    selectStaff(member);
    setShowDetailModal(true);
  };

  const handleFormSubmit = async (payload: CreateStaffPayload | UpdateStaffPayload) => {
    if (editingStaff?._id) {
      const updated = await updateStaff(editingStaff._id, payload as UpdateStaffPayload);
      showToast(t('staff_dir_toast_saved', 'Staff details saved'));
      return updated;
    } else {
      const created = await createStaff(payload as CreateStaffPayload);
      showToast(t('staff_dir_toast_added', 'Staff member added'));
      return created;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStaff?._id) return;
    try {
      await deleteStaff(deletingStaff._id);
      showToast(t('staff_dir_toast_removed', '{{name}} removed from the directory', { name: deletingStaff.name }));
      setDeletingStaff(null);
    } catch (err: any) {
      setDeletingStaff(null);
      Alert.alert('Could not delete', err?.message || 'Failed to delete staff member.');
    }
  };

  const handleRefresh = () => {
    if (activeTab === 'directory') {
      loadStaff();
    } else if (activeTab === 'attendance') {
      loadAttendance();
    }
  };

  const isCurrentLoading = activeTab === 'directory' ? isLoading : activeTab === 'attendance' ? isAttendanceLoading : false;

  const hasAnyStaffAccess = canAccessDirectory || canAccessAttendance || canAccessAllocations || canAccessPortal || hasViewPermission;

  // 1. RBAC Guard: Permission Denied View
  if (!hasAnyStaffAccess) {
    return (
      <ScreenShell title="Staff Management" subtitle="Administration & Security">
        <View className="flex-1 items-center justify-center p-6">
          <EmptyState
            title="Access Restricted"
            description="You do not have permissions to access Staff Management."
            icon={ShieldAlert}
            actionLabel="Return to Administration"
            onAction={() => router.back()}
          />
        </View>
      </ScreenShell>
    );
  }

  const getSubtitle = () => {
    switch (activeTab) {
      case 'directory':
        return 'Community Staff & Registry';
      case 'attendance':
        return 'Gate Attendance & Reports';
      case 'allocations':
        return 'Households & Unit Access';
      case 'portal':
        return 'Staff Member Portal & Pass';
      default:
        return 'Administration & Security';
    }
  };

  return (
    <ScreenShell
      title="Staff Management"
      subtitle={getSubtitle()}
      headerRight={
        <Button
          size="icon"
          variant="ghost"
          className="rounded-full"
          onPress={handleRefresh}
          disabled={isCurrentLoading}
          accessibilityLabel="Refresh current view"
        >
          <SpinIcon as={RotateCw} spinning={!!isCurrentLoading} size={18} className="text-foreground" />
        </Button>
      }
    >
      {/* Top Segmented Tab Switcher (4 Unified Hub Tabs) */}
      <View className="mx-4 mb-2 mt-2">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row gap-2"
        >
          {canAccessDirectory && (
            <Pressable
              onPress={() => setActiveTab('directory')}
              className={cn(
                'min-h-[44px] flex-row items-center justify-center gap-2 rounded-full px-4 active:opacity-80',
                activeTab === 'directory' ? 'bg-primary' : 'bg-card'
              )}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'directory' }}
              accessibilityLabel="Staff Directory Tab"
            >
              <Icon as={Users} size={14} className={activeTab === 'directory' ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text
                className={cn('text-xs', activeTab === 'directory' ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
              >
                Directory
              </Text>
            </Pressable>
          )}

          {canAccessAttendance && (
            <Pressable
              onPress={() => {
                setActiveTab('attendance');
                loadAttendance();
              }}
              className={cn(
                'min-h-[44px] flex-row items-center justify-center gap-2 rounded-full px-4 active:opacity-80',
                activeTab === 'attendance' ? 'bg-primary' : 'bg-card'
              )}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'attendance' }}
              accessibilityLabel="Attendance Logs Tab"
            >
              <Icon as={CalendarClock} size={14} className={activeTab === 'attendance' ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text
                className={cn('text-xs', activeTab === 'attendance' ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
              >
                Attendance Logs
              </Text>
              {attendanceStats && attendanceStats.missingCheckoutSessions > 0 ? (
                <View className="h-2 w-2 rounded-full bg-destructive" />
              ) : null}
            </Pressable>
          )}

          {canAccessAllocations && (
            <Pressable
              onPress={() => setActiveTab('allocations')}
              className={cn(
                'min-h-[44px] flex-row items-center justify-center gap-2 rounded-full px-4 active:opacity-80',
                activeTab === 'allocations' ? 'bg-primary' : 'bg-card'
              )}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'allocations' }}
              accessibilityLabel="Unit Allocations Tab"
            >
              <Icon as={Home} size={14} className={activeTab === 'allocations' ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text
                className={cn('text-xs', activeTab === 'allocations' ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
              >
                Unit Allocations
              </Text>
            </Pressable>
          )}

          {canAccessPortal && (
            <Pressable
              onPress={() => setActiveTab('portal')}
              className={cn(
                'min-h-[44px] flex-row items-center justify-center gap-2 rounded-full px-4 active:opacity-80',
                activeTab === 'portal' ? 'bg-primary' : 'bg-card'
              )}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'portal' }}
              accessibilityLabel="Staff Member Portal Tab"
            >
              <Icon as={UserCheck} size={14} className={activeTab === 'portal' ? 'text-primary-foreground' : 'text-muted-foreground'} />
              <Text
                className={cn('text-xs', activeTab === 'portal' ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
              >
                {'Staff Portal & Pass'}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </View>

      {toastNode}

      {/* TAB 1: STAFF DIRECTORY */}
      {activeTab === 'directory' ? (
        <>
          {/* Search & Filter Header */}
          <SearchFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search by name, phone, or code..."
            onFilterPress={() => setShowFilterSheet(true)}
            activeFilterCount={activeFilterCount}
          />

          {/* Metrics Row */}
          <EnterView index={0} className="flex-row items-stretch gap-2 px-4 py-2">
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-foreground'} numberOfLines={1}>
                  {metrics.total}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  Total Staff
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-success'} numberOfLines={1}>
                  {metrics.active}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  Active
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-primary-ink'} numberOfLines={1}>
                  {metrics.inHouse}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  In-House
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-foreground'} numberOfLines={1}>
                  {metrics.vendor}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  Vendors
                </Text>
              </View>
          </EnterView>

          {/* Main Staff Registry List */}
          <FlatList
            className="flex-1 px-4 pt-2"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 140 }}
            key={`staff-hub-directory-${listColumns}`}
            numColumns={listColumns}
            columnWrapperStyle={listColumns > 1 ? { gap: 12 } : undefined}
            data={staffList}
            keyExtractor={(item) => item._id}
            initialNumToRender={8}
            windowSize={7}
            removeClippedSubviews
            refreshControl={
              <RefreshControl refreshing={isLoading} onRefresh={loadStaff} tintColor={colors.primary} colors={[colors.primary]} />
            }
            ListHeaderComponent={
              error ? (
                <View
                  accessibilityRole="alert"
                  className="mb-4 flex-row items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2"
                >
                  <Text className="min-w-0 flex-1 text-xs font-medium text-danger">{error}</Text>
                  <Button size="sm" variant="destructive-outline" onPress={loadStaff}>
                    Retry
                  </Button>
                </View>
              ) : undefined
            }
            ListEmptyComponent={
              isLoading ? (
                <SkeletonLoader count={4} />
              ) : (
                <EmptyState
                  title={rawCount === 0 ? 'No Staff Registered' : 'No Results Found'}
                  description={
                    rawCount === 0
                      ? 'No staff members have been registered in this community yet.'
                      : 'No staff members match the selected search or filter criteria.'
                  }
                  icon={Users}
                  actionLabel={
                    rawCount === 0 && hasManagePermission
                      ? '+ Add First Staff Member'
                      : activeFilterCount > 0
                      ? 'Clear Filters'
                      : undefined
                  }
                  onAction={
                    rawCount === 0 && hasManagePermission
                      ? handleOpenCreate
                      : activeFilterCount > 0
                      ? handleResetFilters
                      : undefined
                  }
                />
              )
            }
            renderItem={({ item, index }) => {
              const cellStyle = listColumns > 1 ? ({ flex: 1, maxWidth: `${100 / listColumns}%` } as const) : undefined;
              const card = (
                <StaffCard
                  member={item}
                  canManage={hasManagePermission}
                  onPress={handleOpenDetails}
                  onEdit={handleOpenEdit}
                  onDelete={setDeletingStaff}
                />
              );
              // Only the first screenful animates in; later (virtualised) rows render at rest.
              return index <= 8 ? (
                <EnterView index={index} style={cellStyle}>
                  {card}
                </EnterView>
              ) : (
                <View style={cellStyle}>{card}</View>
              );
            }}
          />

          {/* Floating Action Button for Adding Staff */}
          {hasManagePermission ? (
            <FAB
              label="Add Staff"
              iconName="Plus"
              onPress={handleOpenCreate}
            />
          ) : null}
        </>
      ) : activeTab === 'attendance' ? (
        /* TAB 2: ATTENDANCE LOGS & REPORTING */
        <>
          {/* Attendance Summary Metrics */}
          <EnterView index={0} className="flex-row items-stretch gap-2 px-4 py-2">
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-foreground'} numberOfLines={1}>
                  {attendanceStats?.totalSessions ?? 0}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  Total
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-warning'} numberOfLines={1}>
                  {attendanceStats?.openSessions ?? 0}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  On-Site
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={'text-xl font-extrabold tracking-tight text-success'} numberOfLines={1}>
                  {attendanceStats?.closedSessions ?? 0}
                </Text>
                <Text className={'mt-0.5 text-center text-2xs font-medium text-muted-foreground'} numberOfLines={1}>
                  Completed
                </Text>
              </View>
              <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
                <Text className={cn('text-xl font-extrabold tracking-tight', (attendanceStats?.missingCheckoutSessions ?? 0) > 0 ? 'text-danger' : 'text-foreground')} numberOfLines={1}>
                  {attendanceStats?.missingCheckoutSessions ?? 0}
                </Text>
                <Text className={cn('mt-0.5 text-center text-2xs', (attendanceStats?.missingCheckoutSessions ?? 0) > 0 ? 'font-semibold text-danger' : 'font-medium text-muted-foreground')} numberOfLines={1}>
                  Exceptions
                </Text>
              </View>
          </EnterView>

          {/* Search, Filter & Export Action Bar */}
          <View className="px-4 py-2">
            <SearchFilterBar
              searchPlaceholder="Search staff name, code, gate..."
              searchValue={attendanceSearch}
              onSearchChange={setAttendanceSearch}
              onFilterPress={() => setShowAttendanceFilterSheet(true)}
              activeFilterCount={activeAttendanceFilterCount}
            />
            {/* Export Toolbar & Active Period Info */}
            <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2">
              <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                <Text className="text-xs font-medium text-muted-foreground">
                  {attendanceRecords.length} {attendanceRecords.length === 1 ? 'record' : 'records'}
                </Text>
                <View className="h-3 w-px bg-border" />
                <View className="rounded-full bg-muted px-2 py-0.5">
                  <Text className="text-2xs font-semibold text-foreground">
                    {attendanceRangeLabel}
                  </Text>
                </View>
              </View>
              <View className="flex-row gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={FileDown}
                  onPress={handleExportAttendanceCSV}
                  disabled={isExporting}
                  accessibilityLabel="Export Attendance CSV"
                >
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="edit"
                  leftIcon={FileSpreadsheet}
                  onPress={handleExportAttendanceExcel}
                  disabled={isExporting}
                  accessibilityLabel="Export Attendance Excel (.xlsx)"
                >
                  Excel
                </Button>
                <Button
                  size="sm"
                  variant="destructive-outline"
                  leftIcon={FileText}
                  onPress={handleExportAttendancePDF}
                  disabled={isExporting}
                  accessibilityLabel="Export Attendance PDF"
                >
                  PDF
                </Button>
              </View>
            </View>
          </View>

          {/* Status Filter Chips: Horizontally scrollable */}
          <View className="shrink-0 py-2">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="px-4 gap-2 items-center"
              keyboardShouldPersistTaps="handled"
            >
              {(['ALL', 'Open', 'Closed', 'Missing Checkout'] as const).map((status, index) => {
                const isSelected = attendanceStatusFilter === status;
                return (
                  <Animated.View key={status} entering={enter.pop(index)}>
                  <Pressable
                    onPress={() => setAttendanceStatusFilter(status)}
                    hitSlop={4}
                    className={cn(
                      'min-h-9 flex-row items-center justify-center rounded-full px-4 active:opacity-80',
                      isSelected ? 'bg-primary' : 'bg-card'
                    )}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Filter ${status}`}
                  >
                    <Text
                      className={cn('text-xs', isSelected ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
                    >
                      {status === 'ALL' ? 'All' : status}
                    </Text>
                  </Pressable>
                  </Animated.View>
                );
              })}
            </ScrollView>
          </View>

          {/* Attendance Sessions List */}
          <ScrollView
            className="flex-1 px-4 pt-2"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 140 }}
            refreshControl={
              <RefreshControl
                refreshing={isAttendanceLoading}
                onRefresh={loadAttendance}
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
                className="mb-4 flex-row items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger-soft px-4 py-2"
              >
                <Text className="min-w-0 flex-1 text-xs font-medium text-danger">{attendanceError}</Text>
                <Button size="sm" variant="destructive-outline" onPress={loadAttendance}>
                  Retry
                </Button>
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
                  attendanceStatusFilter !== 'ALL'
                    ? `No attendance records match status "${attendanceStatusFilter}".`
                    : 'No staff gate attendance records have been registered for this community yet.'
                }
                icon={CalendarClock}
                actionLabel={attendanceStatusFilter !== 'ALL' ? 'Clear Filter' : undefined}
                onAction={attendanceStatusFilter !== 'ALL' ? () => setAttendanceStatusFilter('ALL') : undefined}
              />
              </View>
            ) : (
              <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }} gap={responsive.isTablet ? 12 : 0}>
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
        </>
      ) : activeTab === 'allocations' ? (
        /* TAB 3: UNIT ALLOCATIONS & ASSIGNMENTS */
        <ResidentStaffScreen embeddedMode={true} />
      ) : activeTab === 'portal' ? (
        /* TAB 4: STAFF PORTAL & DIGITAL PASS */
        <StaffDashboardScreen embeddedMode={true} onSwitchToDirectory={() => setActiveTab('directory')} />
      ) : null}

      {/* Modals & Sheets */}
      <StaffFormModal
        visible={showFormModal}
        member={editingStaff}
        isSubmitting={isSubmitting}
        onClose={() => setShowFormModal(false)}
        onSubmit={handleFormSubmit}
        onSaved={loadStaff}
      />

      <StaffDetailModal
        visible={showDetailModal}
        member={selectedStaff}
        canManage={hasManagePermission}
        onClose={() => setShowDetailModal(false)}
        onEdit={() => {
          if (selectedStaff) {
            handleOpenEdit(selectedStaff);
          }
        }}
      />

      <StaffFilterSheet
        visible={showFilterSheet}
        selectedDepartment={selectedDepartment}
        selectedType={selectedType}
        selectedStatus={selectedStatus}
        onSelectDepartment={setSelectedDepartment}
        onSelectType={setSelectedType}
        onSelectStatus={setSelectedStatus}
        onReset={handleResetFilters}
        onClose={() => setShowFilterSheet(false)}
      />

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
        onApplyFilters={() => {
          loadAttendance();
        }}
        onReset={handleResetAttendanceFilters}
        onClose={() => setShowAttendanceFilterSheet(false)}
      />

      <StaffMemberAttendanceModal
        visible={Boolean(attendanceReportMember)}
        onClose={() => setAttendanceReportMember(null)}
        staffName={attendanceReportMember?.member?.name || 'Staff Member'}
        department={attendanceReportMember?.member?.department}
        records={attendanceReportMember?.records || []}
      />

      <ConfirmationModal
        visible={Boolean(deletingStaff)}
        title="Deactivate Staff Member"
        message={buildStaffDeleteMessage(deletingStaff?.name, deleteUnitCount, t)}
        confirmLabel="Deactivate"
        cancelLabel="Cancel"
        variant="danger"
        loading={isSubmitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingStaff(null)}
      />
    </ScreenShell>
  );
}








