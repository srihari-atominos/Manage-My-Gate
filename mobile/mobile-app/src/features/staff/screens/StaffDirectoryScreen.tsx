import React, { useState, useMemo, useCallback } from 'react';
import { View, ScrollView, FlatList, RefreshControl } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/common/Chip';
import { useTranslation } from '@/src/utils/i18n';
import { useRefreshOnFocus } from '@/src/hooks/useRefreshOnFocus';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import Animated from 'react-native-reanimated';
import { EnterView, enter } from '@/lib/theme/motion';
import { useStaffManagement, DEPARTMENTS } from '../hooks/useStaffManagement';
import { useStaffToast } from '../hooks/useStaffToast';
import { useStaffDeleteImpact, buildStaffDeleteMessage } from '../hooks/useStaffDeleteImpact';
import { StaffCard } from '../components/StaffCard';
import { StaffFormModal } from '../components/StaffFormModal';
import { StaffDetailModal } from '../components/StaffDetailModal';
import { StaffFilterSheet } from '../components/StaffFilterSheet';
import { StaffBannerCard } from '../components/StaffBannerCard';
import { StaffMember, CreateStaffPayload, UpdateStaffPayload } from '../services/staffService';
import { ShieldAlert, RotateCw, Plus } from 'lucide-react-native';
import { SpinIcon } from '@/components/ui/SpinIcon';

export const StaffDirectoryScreen: React.FC = () => {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const listColumns = responsive.columns({ phone: 1, tablet: 2, tabletLandscape: 3 });
  const user = useSelector((state: RootState) => state.auth.user);

  const canAccess = useMemo(() => {
    return isFeatureAllowedForUser(
      { id: 'admin_staff_directory', permission: 'staff:view', categoryKey: 'staff_management' },
      user
    );
  }, [user]);

  const {
    hasViewPermission,
    hasManagePermission,
    staffList,
    metrics,
    attendanceStats,
    isLoading,
    isSubmitting,
    error,
    selectedStaff,
    searchQuery,
    setSearchQuery,
    selectedDepartment,
    setSelectedDepartment,
    selectedType,
    setSelectedType,
    selectedStatus,
    setSelectedStatus,
    loadStaff,
    loadAttendance,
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
  const [deletingStaff, setDeletingStaff] = useState<StaffMember | null>(null);
  const { showToast, toastNode } = useStaffToast();
  const deleteUnitCount = useStaffDeleteImpact(deletingStaff);

  // Active filter count for Directory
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

  const handleOpenEdit = useCallback((member: StaffMember) => {
    setEditingStaff(member);
    setShowFormModal(true);
  }, []);

  const handleOpenDetail = useCallback(
    (member: StaffMember) => {
      selectStaff(member);
      setShowDetailModal(true);
    },
    [selectStaff]
  );

  const handleAskDelete = useCallback((member: StaffMember) => setDeletingStaff(member), []);

  const handleConfirmDelete = async () => {
    if (!deletingStaff) return;
    try {
      await deleteStaff(deletingStaff._id);
      showToast(t('staff_dir_toast_removed', '{{name}} removed from the directory', { name: deletingStaff.name }));
      if (selectedStaff?._id === deletingStaff._id) {
        setShowDetailModal(false);
      }
    } catch {
      // The error banner below shows why; close the dialog so it is visible.
    } finally {
      setDeletingStaff(null);
    }
  };

  const handleFormSubmit = async (data: CreateStaffPayload | UpdateStaffPayload) => {
    if (editingStaff) {
      const updated = await updateStaff(editingStaff._id, data as UpdateStaffPayload);
      showToast(t('staff_dir_toast_saved', 'Staff details saved'));
      setEditingStaff(null);
      return updated;
    }
    const created = await createStaff(data as CreateStaffPayload);
    showToast(t('staff_dir_toast_added', 'Staff member added'));
    return created;
  };

  const handleRefresh = () => {
    loadStaff();
    loadAttendance();
  };

  useRefreshOnFocus(handleRefresh);

  // RBAC Guard
  if (!canAccess && !hasViewPermission) {
    return (
      <ScreenShell title={t('staff_dir_title', 'Staff Directory')} subtitle={t('cat_staff_management', 'Staff Management')}>
        <View className="flex-1 items-center justify-center p-6">
          <EmptyState
            title={t('staff_dir_denied_title', 'Access Restricted')}
            description={t('staff_dir_denied_desc', 'You do not have the required staff:view permissions to access the community staff registry.')}
            icon={ShieldAlert}
            actionLabel={t('staff_dir_return', 'Return')}
            onAction={() => router.back()}
          />
        </View>
      </ScreenShell>
    );
  }

  // Live on-site count derived from active gate attendance sessions
  const onSiteCount = attendanceStats?.openSessions ?? 0;

  return (
    <ScreenShell
      title={t('staff_dir_title', 'Staff Directory')}
      subtitle={t('staff_dir_subtitle', 'Community Staff Registry')}
      headerRight={
        <View className="flex-row items-center gap-2">
          {hasManagePermission && (
            <Button
              size="sm"
              variant="default"
              leftIcon={Plus}
              onPress={handleOpenCreate}
              accessibilityLabel="Add New Staff Member"
            >
              {t('staff_dir_add', 'Add Staff')}
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="rounded-full"
            onPress={handleRefresh}
            disabled={isLoading}
            accessibilityLabel="Refresh directory"
          >
            <SpinIcon as={RotateCw} spinning={!!isLoading} size={18} className="text-foreground" />
          </Button>
        </View>
      }
    >
      {toastNode}

      {/* Staff Management High-Resolution Feature Banner */}
      <View className="px-4 pt-2 pb-0">
        <StaffBannerCard showQuickPills={false} />
      </View>

      {/* Search & Filter Header */}
      <SearchFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={t('staff_dir_search', 'Search by name, phone, or code...')}
        onFilterPress={() => setShowFilterSheet(true)}
        activeFilterCount={activeFilterCount}
      />

      {/* Horizontal Quick Department Filter Chips */}
      <View className="px-4 py-2">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row items-center gap-2 pe-4"
        >
          <Animated.View entering={enter.pop(0)}>
            <Chip
              label={t('staff_dir_all', 'All Staff')}
              selected={selectedDepartment === 'ALL'}
              onPress={() => setSelectedDepartment('ALL')}
            />
          </Animated.View>
          {DEPARTMENTS.map((dept, index) => (
            <Animated.View key={dept} entering={enter.pop(Math.min(index + 1, 8))}>
              <Chip
                label={dept}
                selected={selectedDepartment === dept}
                onPress={() => setSelectedDepartment(dept)}
              />
            </Animated.View>
          ))}
        </ScrollView>
      </View>

      {/* Metrics Row: Total Staff, On-Site, Active, Vendors */}
      <EnterView index={1} className="flex-row items-stretch gap-2 px-4 py-2">
        <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
          <Text className="text-xl font-extrabold tracking-tight text-foreground" numberOfLines={1}>
            {metrics.total}
          </Text>
          <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            {t('staff_dir_total', 'Total Staff')}
          </Text>
        </View>
        <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
          <Text className="text-xl font-extrabold tracking-tight text-success" numberOfLines={1}>
            {onSiteCount}
          </Text>
          <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            {t('staff_dir_on_site', 'On-Site')}
          </Text>
        </View>
        <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
          <Text className="text-xl font-extrabold tracking-tight text-info" numberOfLines={1}>
            {metrics.active}
          </Text>
          <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            {t('staff_dir_active', 'Active')}
          </Text>
        </View>
        <View className="min-w-0 flex-1 items-center rounded-2xl bg-card border border-border/60 px-2 py-3 shadow-xs">
          <Text className="text-xl font-extrabold tracking-tight text-warning" numberOfLines={1}>
            {metrics.vendor}
          </Text>
          <Text className="mt-0.5 text-center text-2xs font-medium text-muted-foreground" numberOfLines={1}>
            {t('staff_dir_vendors', 'Vendors')}
          </Text>
        </View>
      </EnterView>

      {/* Main Staff Registry List */}
      <FlatList
        {...scrollHandlerProps}
        className="flex-1"
        key={`staff-directory-${listColumns}`}
        numColumns={listColumns}
        columnWrapperStyle={listColumns > 1 ? { gap: 12 } : undefined}
        data={staffList}
        keyExtractor={(item) => item._id}
        contentContainerClassName="px-4 pt-2 pb-32"
        contentContainerStyle={{ paddingBottom: 128 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={
          error ? (
            <View
              accessibilityRole="alert"
              className="mb-3 flex-row items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft py-1 pl-4 pr-1"
            >
              <Text className="min-w-0 flex-1 text-xs font-medium text-danger">{error}</Text>
              <Button variant="link" size="sm" onPress={clearError} accessibilityLabel="Dismiss error" textClassName="text-danger">
                {t('staff_dir_dismiss', 'Dismiss')}
              </Button>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          isLoading ? (
            <SkeletonLoader count={4} />
          ) : (
            <View className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
            <EmptyState
              title={t('staff_dir_empty_title', 'No Staff Members Found')}
              description={
                searchQuery || activeFilterCount > 0
                  ? t('staff_dir_empty_filtered', 'Try adjusting your search criteria or resetting filters.')
                  : t('staff_dir_empty_none', 'No staff members have been registered in this community yet.')
              }
              actionLabel={hasManagePermission && !searchQuery && activeFilterCount === 0 ? 'Add Staff' : undefined}
              onAction={hasManagePermission && !searchQuery && activeFilterCount === 0 ? handleOpenCreate : undefined}
            />
            </View>
          )
        }
        renderItem={({ item, index }) => {
          const cellStyle = listColumns > 1 ? ({ flex: 1, maxWidth: `${100 / listColumns}%` } as const) : undefined;
          const card = (
            <StaffCard
              member={item}
              canManage={hasManagePermission}
              onPress={handleOpenDetail}
              onEdit={handleOpenEdit}
              onDelete={handleAskDelete}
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

      {/* Modals & Sheets */}
      <StaffFormModal
        visible={showFormModal}
        member={editingStaff}
        isSubmitting={isSubmitting}
        onClose={() => {
          setShowFormModal(false);
          setEditingStaff(null);
        }}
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
            setShowDetailModal(false);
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

      <ConfirmationModal
        visible={Boolean(deletingStaff)}
        title={t('staff_dir_delete_title', 'Delete Staff Member')}
        message={buildStaffDeleteMessage(deletingStaff?.name, deleteUnitCount, t)}
        confirmLabel={t('staff_dir_delete_confirm', 'Delete')}
        cancelLabel={t('staff_dir_cancel', 'Cancel')}
        variant="danger"
        loading={isSubmitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingStaff(null)}
      />
    </ScreenShell>
  );
};

export default StaffDirectoryScreen;
