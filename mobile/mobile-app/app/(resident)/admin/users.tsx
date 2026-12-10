import React, { useState } from 'react';
import { View, FlatList, RefreshControl, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { Users, Mail, UserPlus } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { useTranslation } from '@/src/utils/i18n';
import {
  useUserList,
  UserCard,
  UserFilterSheet,
  UserData,
  AssignedUnit,
  InviteUserData,
  InviteUserModal,
  BulkInviteModal,
  ConfigureInviteTemplateModal,
  ManageRolesModal,
  EditUserModal,
} from '@/src/features/userManagement';
import { AppLoader } from '@/components/ui/AppLoader';
import { Text } from '@/components/ui/text';
import { DraggableSpeedDial, SpeedDialAction } from '@/components/ui/DraggableSpeedDial';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { Icon } from '@/components/ui/icon';
import { enter, EnterView, sizes, useResponsive, useTheme } from '@/lib/theme';
import Animated from 'react-native-reanimated';

export default function UserManagementScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const router = useRouter();
  const { t } = useTranslation();
  const { user } = useAuth();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const listColumns = responsive.columns({ phone: 1, tablet: 2, tabletLandscape: 3 });
  const userRoleStr = String(
    (user?.role as any)?.name ||
    (user?.role as any)?.roleName ||
    user?.role ||
    (Array.isArray(user?.roles) ? (user.roles[0] as any)?.name || user.roles[0] : '') ||
    ''
  ).toLowerCase().trim();

  const canInviteUsers = Boolean(
    user?.isPlatform ||
    user?.permissions?.includes('*') ||
    user?.permissions?.includes('users:create') ||
    user?.permissions?.includes('user:invite') ||
    ['admin', 'community admin', 'super admin', 'platform super admin'].includes(userRoleStr)
  );

  // Controller Hook
  const {
    currentUserId,
    searchQuery,
    selectedRoles,
    statusFilter,
    users,
    currentPage,
    rowsPerPage,
    totalRecords,
    totalPages,
    ROLES,
    STATUS_OPTIONS,
    setSearchQuery,
    toggleRole,
    toggleStatus,
    clearRoleFilter,
    setCurrentPage,
    setRowsPerPage,
    deleteUser,
    inviteUser,
    bulkInviteUsers,
    editUser,
    selectedUserForRoles,
    selectedUnitForRoles,
    openManageRolesModal,
    closeManageRolesModal,
    handleSaveRoles,
    isLoading,
    error,
    refreshUsers,
    loadMoreUsers,
  } = useUserList();

  // Local UI State
  // Speed Dial Actions for DraggableSpeedDial
  const speedDialActions: SpeedDialAction[] = [
    {
      id: 'invite_user',
      label: t('invite_user', 'Invite User'),
      icon: <Icon as={UserPlus} size={22} className="text-primary" />,
      accessibilityLabel: t('invite_user', 'Invite User'),
      onPress: () => setShowInviteModal(true),
    },
    {
      id: 'bulk_create',
      label: t('bulk_invite', 'Bulk Invite'),
      icon: <Icon as={Users} size={22} className="text-primary" />,
      accessibilityLabel: t('bulk_invite', 'Bulk Invite'),
      onPress: () => setShowBulkInviteModal(true),
    },
    {
      id: 'email_template',
      label: t('email_template', 'Email Template'),
      icon: <Icon as={Mail} size={22} className="text-primary" />,
      accessibilityLabel: t('email_template', 'Email Template'),
      onPress: () => setShowTemplateModal(true),
    },
  ];

  
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showBulkInviteModal, setShowBulkInviteModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserData | null>(null);
  const [userToEdit, setUserToEdit] = useState<UserData | null>(null);
  const [deleting, setDeleting] = useState(false);



  const handleSendInvite = async (inviteData: InviteUserData) => {
    const res = await inviteUser(inviteData);
    refreshUsers();
    return res;
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      const userId = userToDelete.id || userToDelete._id || '';
      await deleteUser({ userId });
      Alert.alert('Success', `User ${userToDelete.name} has been deleted.`);
      setUserToDelete(null);
    } catch (err: any) {
      Alert.alert('Delete Error', err?.message || 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const activeFilterCount = (selectedRoles?.length || 0) + (statusFilter?.length < 3 ? 1 : 0);

  // Infinite Scroll Footer Component
  const renderPaginationFooter = () => {
    if (!isLoading || users.length === 0) return null;
    return (
      <View className="mt-3 py-4 items-center justify-center">
        <AppLoader variant="inline" />
      </View>
    );
  };

  return (
    <ScreenShell
      title={t('feature_admin_users_name', 'User Management')}
      subtitle={t('residents_and_staff', 'Residents & Staff')}
      iconName="Users"
      domainName="Administration & Security"
      sharedSlice="userSlice.ts"
      loading={false}
      error={error}
      onRetry={refreshUsers}
      headerRight={
        canInviteUsers ? (
          <HeaderActionButton
            onPress={() => setShowInviteModal(true)}
            icon={UserPlus}
            label={t('invite_user', 'Invite User')}
            accessibilityRole="button"
            accessibilityLabel={t('invite_user', 'Invite User')}
          />
        ) : undefined
      }
    >
      <View className="flex-1 bg-background">
        <SearchFilterBar
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={t('search_users_placeholder', 'Search users, email, unit...')}
          onFilterPress={() => setShowFilterSheet(true)}
          activeFilterCount={activeFilterCount}
        />

        {/* Premium Pill Tabs */}
        <View className="pb-2">
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false} 
            contentContainerClassName="px-4 gap-2"
          >
            {['All', 'Resident', 'Guard', 'Staff'].map((tabRole, chipIndex) => {
              const isActive = tabRole === 'All' 
                ? selectedRoles.length === 0 
                : selectedRoles.includes(tabRole);
              
              return (
                <EnterView key={tabRole} variant="pop" index={Math.min(chipIndex, 8)}>
                  <TouchableOpacity
                    onPress={() => {
                      clearRoleFilter();
                      if (tabRole !== 'All') {
                        toggleRole(tabRole);
                      }
                    }}
                    hitSlop={{ top: 4, bottom: 4 }}
                    className={`min-h-9 flex-row items-center justify-center rounded-full px-4 shadow-xs ${
                      isActive 
                        ? 'bg-primary'
                        : 'bg-card'
                    }`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Text className={`text-xs font-semibold ${
                      isActive ? 'text-primary-foreground' : 'text-muted-foreground'
                    }`}>
                      {tabRole === 'All' ? t('all_users', 'All Users') : tabRole}
                    </Text>
                  </TouchableOpacity>
                </EnterView>
              );
            })}
          </ScrollView>
        </View>

        {/* List Content */}
        {isLoading && users.length === 0 ? (
          <View className="px-4 pt-2">
            <SkeletonLoader count={4} variant="card" />
          </View>
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t('no_users_found', 'No Users Found')}
            description={
              searchQuery || selectedRoles.length > 0
                ? t('no_users_match', 'No users match your active search or filter criteria.')
                : t('no_users_registered', 'No community users registered yet. Tap the button below to bulk create users.')
            }
            actionLabel={t('bulk_create', 'Bulk Create')}
            onAction={() => canInviteUsers ? setShowBulkInviteModal(true) : Alert.alert('Permission required', 'Your role cannot invite users.')}
          />
        ) : (
          <FlatList
            key={`users-${listColumns}`}
            style={{ flex: 1 }}
            data={users}
            numColumns={listColumns}
            columnWrapperStyle={listColumns > 1 ? { gap: responsive.gridGap } : undefined}
            keyExtractor={(item) => item.id || item._id || item.email}
            renderItem={({ item, index }) => (
              <Animated.View
                entering={index <= 8 ? enter.rise(index) : undefined}
                style={listColumns > 1 ? { flex: 1, maxWidth: `${100 / listColumns}%` } : undefined}
              >
                <UserCard
                  user={item}
                  currentUserId={currentUserId}
                  onManageRoles={(u: UserData, unit?: AssignedUnit | null) => openManageRolesModal(u, unit)}
                  onDeleteUser={(u: UserData) => setUserToDelete(u)}
                  onViewDetails={(u: UserData) => setUserToEdit(u)}
                />
              </Animated.View>
            )}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: responsive.gutter,
              paddingTop: 8,
              paddingBottom: sizes.bottomNavClearance + 50,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            alwaysBounceVertical={true}
            bounces={true}
            showsVerticalScrollIndicator={false}
            onEndReached={loadMoreUsers}
            onEndReachedThreshold={0.5}
            ListFooterComponent={renderPaginationFooter}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={refreshUsers}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
          />
        )}
      </View>

      {/* Anchored Speed Dial FAB */}
      <DraggableSpeedDial
        actions={speedDialActions}
        initialBottom={112}
        initialRight={20}
        accessibilityLabel={t('user_actions', 'User Actions')}
      />

      {/* Modals & Bottom Sheets */}
      {/* Lazy Loaded Heavy Modals & Bottom Sheets */}

        {userToEdit && (
          <EditUserModal
            visible={!!userToEdit}
            user={userToEdit}
            onClose={() => setUserToEdit(null)}
            onSave={async (id, data) => {
              await editUser(id, data);
              Alert.alert('Success', 'Profile updated successfully.');
            }}
          />
        )}

        

        {showInviteModal && (
          <InviteUserModal
            visible={showInviteModal}
            onClose={() => setShowInviteModal(false)}
            onSendInvite={handleSendInvite}
          />
        )}

        {showBulkInviteModal && (
          <BulkInviteModal
            visible={showBulkInviteModal}
            onClose={() => setShowBulkInviteModal(false)}
            onBulkInvite={bulkInviteUsers}
          />
        )}

        {showTemplateModal && (
          <ConfigureInviteTemplateModal
            visible={showTemplateModal}
            onClose={() => setShowTemplateModal(false)}
          />
        )}

        {selectedUserForRoles && (
          <ManageRolesModal
            visible={!!selectedUserForRoles}
            user={selectedUserForRoles}
            unit={selectedUnitForRoles}
            onClose={closeManageRolesModal}
            onSave={handleSaveRoles}
            availableRoles={ROLES}
          />
        )}


      <UserFilterSheet
        visible={showFilterSheet}
        onClose={() => setShowFilterSheet(false)}
        availableRoles={ROLES}
        selectedRoles={selectedRoles}
        onToggleRole={toggleRole}
        onClearRoles={clearRoleFilter}
        statusOptions={STATUS_OPTIONS}
        selectedStatuses={statusFilter}
        onToggleStatus={toggleStatus}
      />

      {/* Delete User Confirmation Modal */}
      <ConfirmationModal
        visible={!!userToDelete}
        title={t('delete_user_title', 'Delete User')}
        message={`${t('delete_user_confirm', 'Are you sure you want to delete user')} "${userToDelete?.name}"? ${t('action_cannot_be_undone', 'This action cannot be undone.')}`}
        confirmLabel={t('role_delete', 'Delete')}
        cancelLabel={t('cancel', 'Cancel')}
        variant="danger"
        onConfirm={confirmDeleteUser}
        onCancel={() => setUserToDelete(null)}
        loading={deleting}
      />
    </ScreenShell>
  );
}
