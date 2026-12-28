import React from 'react';
import { View, ScrollView, RefreshControl, Pressable } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { AdaptiveGrid } from '@/components/ds/AdaptiveGrid';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';
import { useResponsive } from '@/lib/theme/responsive';
import { EnterView } from '@/lib/theme/motion';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { EmptyState } from '@/components/feedback/EmptyState';
import { TextInput } from '@/components/forms/TextInput';
import { useResidentStaffAssociation } from '../hooks/useResidentStaffAssociation';
import { UnitStaffCard } from '../components/UnitStaffCard';
import { StaffInsideNowCard } from '../components/StaffInsideNowCard';
import { useStaffInsideNow } from '../hooks/useStaffInsideNow';
import { AssociateStaffModal } from '../components/AssociateStaffModal';
import { StaffBannerCard } from '../components/StaffBannerCard';
import { UsersRound, Search, Plus, Home } from 'lucide-react-native';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface ResidentStaffScreenProps {
  embeddedMode?: boolean;
}

export const ResidentStaffScreen: React.FC<ResidentStaffScreenProps> = ({ embeddedMode = false }) => {
  const {
    myUnits,
    eligibleStaff,
    associations,
    filteredAssociations,
    selectedVillaId,
    setSelectedVillaId,
    selectedStatusTab,
    setSelectedStatusTab,
    activeCount,
    pendingCount,
    isSuccessModalOpen,
    setIsSuccessModalOpen,
    successModalMessage,
    searchQuery,
    setSearchQuery,
    isLoading,
    isSubmitting,
    error,
    isAssociateModalOpen,
    setIsAssociateModalOpen,
    isRemoveModalOpen,
    targetAssociationToRemove,
    hasAssignPermission,
    loadData,
    handleCreateAssociation,
    handleRemoveAssociation,
    openRemoveModal,
    closeRemoveModal,
    clearError,
  } = useResidentStaffAssociation();

  const { colors } = useTheme();
  const { isTablet } = useResponsive();

  const { staffInside, refresh: refreshStaffInside } = useStaffInsideNow(hasAssignPermission);

  const removeModalMessage = targetAssociationToRemove
    ? `Are you sure you want to remove ${targetAssociationToRemove.technicianId?.name || 'this staff member'} from ${targetAssociationToRemove.villaId?.unitNumber || 'your unit'}? The staff profile will remain in the community registry.`
    : 'Are you sure you want to remove this staff association?';

  const statusTabs: { value: 'ALL' | 'Active' | 'Pending'; label: string; attention?: boolean }[] = [
    { value: 'ALL', label: `All Staff (${associations.length})` },
    { value: 'Active', label: `Active (${activeCount})` },
    { value: 'Pending', label: `Pending (${pendingCount})`, attention: pendingCount > 0 },
  ];

  const content = (
    <View className="flex-1 bg-background">
        {/* Error Banner */}
        {error && (
          <View
            accessibilityRole="alert"
            className="mx-4 mt-3 flex-row items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft py-1 pl-4 pr-1"
          >
            <Text className="min-w-0 flex-1 text-xs font-medium text-danger">
              {error}
            </Text>
            <Button variant="link" size="sm" onPress={clearError} textClassName="text-danger">
              Dismiss
            </Button>
          </View>
        )}

        {/* Staff Management High-Resolution Feature Banner */}
        <View className="px-4 pt-3 pb-0">
          <StaffBannerCard showQuickPills={false} />
        </View>

        {/* Search & Unit Filters Header */}
        <View className="px-4 pb-2 pt-4">
          {/* Search bar */}
          <TextInput
            accessibilityLabel={"Search by staff name, role, unit..."}
            placeholder="Search by staff name, role, unit..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={Search}
            clearable
            onClear={() => setSearchQuery('')}
            containerClassName="mb-3"
          />

          {/* Status Tabs (All, Active, Pending Approval) */}
          <View className="mb-3 flex-row items-center gap-2" accessibilityRole="tablist">
            {statusTabs.map((tab) => {
              const isSelected = selectedStatusTab === tab.value;
              return (
                <Pressable
                  key={tab.value}
                  onPress={() => setSelectedStatusTab(tab.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                  className={cn(
                    'min-h-touch min-w-0 flex-1 items-center justify-center rounded-full border px-2 active:opacity-80',
                    isSelected ? 'border-foreground bg-foreground' : 'border-border bg-card'
                  )}
                >
                  <Text
                    numberOfLines={1}
                    className={cn(
                      'text-xs font-semibold',
                      isSelected ? 'text-background' : tab.attention ? 'text-warning' : 'text-foreground'
                    )}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Unit Chips (shown when resident has multiple units) */}
          {myUnits.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="flex-row gap-2 py-1"
              keyboardShouldPersistTaps="handled"
            >
              <Pressable
                onPress={() => setSelectedVillaId('all')}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedVillaId === 'all' }}
                hitSlop={4}
                className={cn(
                  'min-h-9 items-center justify-center rounded-full px-4 active:opacity-80',
                  selectedVillaId === 'all' ? 'bg-primary' : 'bg-card'
                )}
              >
                <Text
                  className={cn(
                    'text-xs',
                    selectedVillaId === 'all' ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground'
                  )}
                >
                  All Units ({myUnits.length})
                </Text>
              </Pressable>

              {myUnits.map((unit) => {
                const isSelected = selectedVillaId === unit._id;
                const label = `${unit.unitNumber}${unit.blockOrBuilding ? ` (${unit.blockOrBuilding})` : ''}`;
                return (
                  <Pressable
                    key={unit._id}
                    onPress={() => setSelectedVillaId(unit._id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    hitSlop={4}
                    className={cn(
                      'min-h-9 flex-row items-center gap-2 rounded-full px-4 active:opacity-80',
                      isSelected ? 'bg-primary' : 'bg-card'
                    )}
                  >
                    <Icon
                      as={Home}
                      size={12}
                      className={isSelected ? 'text-primary-foreground' : 'text-muted-foreground'}
                    />
                    <Text
                      className={cn('text-xs', isSelected ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground')}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Main Content Area */}
        <KeyboardAwareScrollView {...screenScrollProps}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="p-4 pb-32"
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              tintColor={colors.primary}
              colors={[colors.primary]}
              onRefresh={() => {
                loadData();
                refreshStaffInside();
              }}
            />
          }
          keyboardShouldPersistTaps="handled"
        >
          <EnterView index={0}>
            <StaffInsideNowCard staff={staffInside} />
          </EnterView>

          {filteredAssociations.length === 0 ? (
            <EnterView index={1} className="rounded-3xl bg-card border border-border/60 p-4 shadow-sm">
            <EmptyState
              icon={UsersRound}
              title={
                searchQuery || selectedVillaId !== 'all'
                  ? 'No Matching Staff'
                  : 'No Household Staff'
              }
              description={
                searchQuery || selectedVillaId !== 'all'
                  ? 'No staff associations match your current filter criteria.'
                  : 'You have not associated any staff members with your unit yet. Associate trusted drivers, maids, cooks, or cleaners.'
              }
              actionLabel={undefined}
              onAction={undefined}
            />
            </EnterView>
          ) : (
            <AdaptiveGrid columns={{ phone: 1, tablet: 2, tabletLandscape: 3 }} gap={isTablet ? 12 : 0}>
              {filteredAssociations.map((assoc) => (
                <UnitStaffCard
                  key={assoc._id}
                  association={assoc}
                  canManage={hasAssignPermission}
                  onRemove={() => openRemoveModal(assoc)}
                />
              ))}
            </AdaptiveGrid>
          )}
        </KeyboardAwareScrollView>


        {/* Association Creation Bottom Sheet */}
        <AssociateStaffModal
          visible={isAssociateModalOpen}
          myUnits={myUnits}
          eligibleStaff={eligibleStaff}
          existingAssociations={associations}
          isSubmitting={isSubmitting}
          onClose={() => setIsAssociateModalOpen(false)}
          onSubmit={handleCreateAssociation}
        />

        {/* Confirmation Modal for Removal */}
        <ConfirmationModal
          visible={isRemoveModalOpen}
          title="Remove Staff Association"
          message={removeModalMessage}
          confirmLabel="Remove"
          cancelLabel="Keep Staff"
          variant="danger"
          loading={isSubmitting}
          onConfirm={() => handleRemoveAssociation('Deactivated by resident')}
          onCancel={closeRemoveModal}
        />

        {/* Success Confirmation Modal after Association Submission */}
        <ConfirmationModal
          visible={isSuccessModalOpen}
          title="Invitation Sent Successfully"
          message={
            successModalMessage ||
            'The staff association request has been sent. The staff member can now review and accept this allocation request on their Staff Portal.'
          }
          confirmLabel="Done"
          variant="success"
          onConfirm={() => setIsSuccessModalOpen(false)}
          onCancel={() => setIsSuccessModalOpen(false)}
        />
      </View>
  );

  if (embeddedMode) {
    return content;
  }

  return (
    <ScreenShell
      title="My Unit Staff"
      subtitle="Household & Private Associates"
      iconName="UsersRound"
      showBackButton
      headerRight={
        hasAssignPermission ? (
          <Button
            size="sm"
            variant="default"
            leftIcon={Plus}
            onPress={() => setIsAssociateModalOpen(true)}
            accessibilityLabel="Associate Staff to Unit"
          >
            Associate Staff
          </Button>
        ) : undefined
      }
    >
      {content}
    </ScreenShell>
  );
};

export default ResidentStaffScreen;
