import React, { useState, useMemo } from 'react';
import { View, ScrollView, FlatList, RefreshControl, TouchableOpacity, Alert, Modal } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import { ChevronLeft, ChevronRight, Plus, Hash, X, ShieldCheck } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { FAB } from '@/components/ui/FAB';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TextInput } from '@/components/forms/TextInput';
import { RowsPerPageDropdown } from '@/components/ui/RowsPerPageDropdown';
import { useTranslation } from '@/src/utils/i18n';
import { useRoles } from '@/src/features/roleBuilder/hooks/useRoles';
import { useRoleSocket } from '@/src/features/roleBuilder/hooks/useRoleSocket';
import { RoleCard } from '@/src/features/roleBuilder/components/RoleCard';
import { RoleFormSheetModal } from '@/src/features/roleBuilder/components/RoleFormSheetModal';
import { enter, EnterView, sizes, useResponsive, useTheme } from '@/lib/theme';
import Animated from 'react-native-reanimated';

export default function RoleBuilderScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  useRoleSocket();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const listColumns = responsive.columns({ phone: 1, tablet: 2, tabletLandscape: 3 });

  const {
    roles = [],
    isLoading = false,
    isPermissionsLoading = false,
    error = null,
    permissionsList = {},
    totalRecords = 0,
    currentPage = 1,
    totalPages = 1,
    rowsPerPage = 10,
    scopeCounts = {},
    scopeFilter = 'ALL',
    setScopeFilter,
    canReadRoles,
    canCreateRoles,
    canUpdateRoles,
    canDeleteRoles,
    isFormModalOpen = false,
    isDeleteModalOpen = false,
    selectedRole = null,
    searchQuery = '',
    openCreateModal,
    openEditModal,
    closeFormModal,
    openDeleteModal,
    closeDeleteModal,
    handleSaveRole,
    handleConfirmDeleteRole,
    handleRefresh,
    handleSearch,
    setCurrentPage,
    setRowsPerPage,
    loadPermissions,
    dismissError,
  } = useRoles();

  const [showPageJumpModal, setShowPageJumpModal] = useState(false);
  const [targetPageInput, setTargetPageInput] = useState('');

  // The scope filter runs on the server, so the list, totals and pagination agree.
  // Counts are community-wide and ignore the active filter.
  const scopeChips = useMemo(() => {
    const count = (scope: string) => scopeCounts[scope] || 0;
    const total = Object.values(scopeCounts).reduce((sum, n) => sum + n, 0);
    return [
      { id: 'ALL', label: t('all_roles', 'All Roles'), count: total, color: 'blue' },
      { id: 'GLOBAL', label: t('global', 'Global'), count: count('GLOBAL'), color: 'blue' },
      { id: 'UNIT', label: t('unit_scope', 'Unit Scope'), count: count('UNIT'), color: 'green' },
      { id: 'COMMUNITY_STAFF', label: t('community_staff_roles', 'Community Staff'), count: count('COMMUNITY_STAFF'), color: 'violet' },
      { id: 'STAFF', label: t('staff_roles', 'Unit Staff'), count: count('STAFF'), color: 'amber' },
    ];
  }, [scopeCounts, t]);

  if (!canReadRoles) {
    return (
      <ScreenShell
        title={t('feature_admin_role_builder_name', 'Role Builder')}
        subtitle="Access Restricted"
        iconName="ShieldCheck"
      >
        <View className="flex-1 items-center justify-center p-6">
          <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon as={ShieldCheck} size={28} className="text-muted-foreground" />
          </View>
          <Text className="text-center text-lg font-bold tracking-tight text-foreground">Role Builder access is restricted</Text>
          <Text className="mt-2 max-w-xs text-center text-xs font-medium text-muted-foreground">Your account needs the roles:read permission to view community roles.</Text>
        </View>
      </ScreenShell>
    );
  }

  const handleExecutePageJump = () => {
    const pageNum = parseInt(targetPageInput.trim(), 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum);
      setShowPageJumpModal(false);
      setTargetPageInput('');
    } else {
      Alert.alert('Invalid Page', `Please enter a valid page number between 1 and ${totalPages}.`);
    }
  };

  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;
  const endRecord = Math.min(currentPage * rowsPerPage, totalRecords);

  // Pagination Footer matching User Management exactly
  const renderPaginationFooter = () => {
    if (totalRecords === 0 || totalPages <= 1) return null;
    return (
      <View className="mt-3 flex-row items-center justify-between gap-2">
        <TouchableOpacity
          onPress={() => { if (currentPage > 1) setCurrentPage(currentPage - 1); }}
          disabled={currentPage <= 1 || isLoading}
          className={`min-h-touch flex-row items-center gap-1 rounded-full bg-card px-4 shadow-xs ${
            currentPage <= 1 || isLoading ? 'opacity-40' : 'active:bg-muted'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Previous page"
        >
          <Icon as={ChevronLeft} size={16} className="text-foreground" />
          <Text className="text-xs font-semibold text-foreground">
            {t('prev_page', 'Prev')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            if (totalPages > 1) {
              setTargetPageInput(String(currentPage));
              setShowPageJumpModal(true);
            }
          }}
          disabled={totalPages <= 1}
          className="min-h-touch flex-row items-center justify-center rounded-full bg-muted px-4 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Current page"
        >
          <Text className="text-xs font-bold text-foreground">
            {t('page_label', 'Page')} {currentPage} {t('of_users', 'of')} {totalPages}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); }}
          disabled={currentPage >= totalPages || isLoading}
          className={`min-h-touch flex-row items-center gap-1 rounded-full bg-card px-4 shadow-xs ${
            currentPage >= totalPages || isLoading ? 'opacity-40' : 'active:bg-muted'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Next page"
        >
          <Text className="text-xs font-semibold text-foreground">
            {t('next_page', 'Next')}
          </Text>
          <Icon as={ChevronRight} size={16} className="text-foreground" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <ScreenShell
      title={t('feature_admin_role_builder_name', 'Role Builder')}
      subtitle={t('feature_admin_role_builder_sub', 'Configure access roles & RBAC')}
      iconName="ShieldCheck"
      loading={false}
      error={error}
      onRetry={handleRefresh}
      headerRight={
        canCreateRoles ? (
          <HeaderActionButton
            onPress={openCreateModal}
            icon={Plus}
            label={t('create_role', 'Create Role')}
            accessibilityRole="button"
            accessibilityLabel="Create Role"
          />
        ) : undefined
      }
    >
      <View className="flex-1">
        {/* Search & Filter Bar (outside list, matching User Management) */}
        <SearchFilterBar
          searchValue={searchQuery}
          onSearchChange={handleSearch}
          searchPlaceholder={t('search_roles_placeholder', 'Search roles by name or scope...')}
        />

        {/* Scope Filter Chips (below search bar, outside list) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 6, gap: 8, alignItems: 'center' }}
        >
          {scopeChips.map((tab, chipIndex) => {
            const isActive = scopeFilter === tab.id;
            return (
              <EnterView key={tab.id} variant="pop" index={Math.min(chipIndex, 8)}>
                <TouchableOpacity
                  onPress={() => setScopeFilter(tab.id as any)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  hitSlop={{ top: 4, bottom: 4 }}
                  className={`min-h-8 flex-row items-center gap-1.5 rounded-full px-3 shadow-xs ${
                    isActive ? 'bg-primary' : 'bg-card'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                    {tab.label}
                  </Text>
                  <View className={`rounded-full px-1.5 py-0.5 ${isActive ? 'bg-primary-foreground/10' : 'bg-muted'}`}>
                    <Text className={`text-2xs font-bold ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                      {tab.count}
                    </Text>
                  </View>
                </TouchableOpacity>
              </EnterView>
            );
          })}
        </ScrollView>

        {/* Summary & Rows-Per-Page Selector (matching User Management exactly) */}
        <View className="flex-row flex-wrap items-center justify-between gap-2 px-4 pb-1 pt-1">
          <Text className="text-xs font-medium text-muted-foreground text-start">
            {t('showing_users', 'Showing')}{' '}
            <Text className="text-xs font-bold text-foreground">{startRecord}–{endRecord}</Text>{' '}
            {t('of_users', 'of')}{' '}
            <Text className="text-xs font-bold text-foreground">{totalRecords}</Text>{' '}
            {t('roles_label', 'Roles')}
          </Text>

          <RowsPerPageDropdown
            value={rowsPerPage}
            options={[10, 20, 50, 100]}
            onChange={setRowsPerPage}
          />
        </View>

        {/* List Content (matching User Management: FlatList, not PaginatedList) */}
        {isLoading && roles.length === 0 ? (
          <View className="px-4 pt-2">
            <SkeletonLoader count={4} variant="card" />
          </View>
        ) : roles.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={searchQuery || scopeFilter !== 'ALL' ? t('no_matching_roles', 'No Matching Roles') : t('no_roles_configured', 'No Roles Configured')}
            description={
              searchQuery
                ? `${t('no_roles_matching', 'No roles found matching')} "${searchQuery}".`
                : scopeFilter !== 'ALL'
                ? t('no_roles_in_scope', 'No roles in this scope.')
                : t('no_roles_desc', 'No roles configured yet. Tap the button below to create your first role.')
            }
            actionLabel={canCreateRoles && scopeFilter === 'ALL' ? t('create_role', 'Create Role') : undefined}
            onAction={canCreateRoles && scopeFilter === 'ALL' ? openCreateModal : undefined}
          />
        ) : (
          <FlatList
            key={`roles-${listColumns}`}
            {...scrollHandlerProps}
            style={{ flex: 1 }}
            data={roles}
            numColumns={listColumns}
            columnWrapperStyle={listColumns > 1 ? { gap: responsive.gridGap } : undefined}
            keyExtractor={(item, index) => item.id || item._id || `${item.name}-${index}`}
            renderItem={({ item, index }) => (
              <Animated.View
                entering={index <= 8 ? enter.rise(index) : undefined}
                style={listColumns > 1 ? { flex: 1, maxWidth: `${100 / listColumns}%` } : undefined}
              >
                <RoleCard
                  role={item}
                  onEdit={openEditModal}
                  onDelete={openDeleteModal}
                  canEdit={canUpdateRoles && !item.isShared}
                  canDelete={canDeleteRoles && !item.isShared}
                />
              </Animated.View>
            )}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: responsive.gutter,
              paddingTop: 4,
              paddingBottom: sizes.bottomNavClearance,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            alwaysBounceVertical={true}
            bounces={true}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={renderPaginationFooter}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={handleRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
          />
        )}
      </View>

      {/* Create / Edit Form Sheet Modal */}
      <RoleFormSheetModal
        visible={isFormModalOpen}
        role={selectedRole}
        permissionsList={permissionsList}
        isPermissionsLoading={isPermissionsLoading}
        onClose={closeFormModal}
        onSave={handleSaveRole}
        onLoadPermissions={loadPermissions}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={isDeleteModalOpen}
        title="Delete Role"
        message={`Are you sure you want to delete the role "${selectedRole?.name}"? This action will revoke access for assigned users.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={isLoading}
        onConfirm={handleConfirmDeleteRole}
        onCancel={closeDeleteModal}
      />

      {/* Quick Jump To Page Modal (matching User Management exactly) */}
      <Modal supportedOrientations={['portrait', 'portrait-upside-down', 'landscape']} visible={showPageJumpModal} transparent statusBarTranslucent={true} animationType="fade" onRequestClose={() => setShowPageJumpModal(false)}>
        <KeyboardAvoidingContainer
          style={{ flex: 1 }}
        >
          <View className="flex-1 items-center justify-center p-4" style={{ backgroundColor: colors.overlay }}>
            <View className="w-full max-w-xs rounded-3xl bg-popover p-5 shadow-2xl">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Icon as={Hash} size={18} className="text-primary" />
                  <Text className="text-lg font-bold tracking-tight text-foreground">Jump to Page</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowPageJumpModal(false)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  className="h-8 w-8 items-center justify-center rounded-full bg-muted"
                >
                  <Icon as={X} size={16} className="text-muted-foreground" />
                </TouchableOpacity>
              </View>

              <Text className="mb-3 text-xs font-medium text-muted-foreground text-start">
                Enter page number between <Text className="text-xs font-bold text-foreground">1</Text> and <Text className="text-xs font-bold text-foreground">{totalPages}</Text>:
              </Text>

              <TextInput
                accessibilityLabel={"Page number"}
                value={targetPageInput}
                onChangeText={setTargetPageInput}
                placeholder={`1 - ${totalPages}`}
                keyboardType="number-pad"
                autoFocus
                className="mb-4"
              />

              <View className="flex-row items-center justify-end gap-2">
                <Button variant="outline" size="sm" onPress={() => setShowPageJumpModal(false)}>
                  Cancel
                </Button>
                <Button variant="default" size="sm" onPress={handleExecutePageJump}>
                  Go to Page
                </Button>
              </View>
            </View>
          </View>
        </KeyboardAvoidingContainer>
      </Modal>
    </ScreenShell>
  );
}
