import React, { useState } from 'react';
import { View, ScrollView, RefreshControl, Alert } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EnterView, PressableScale } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { StaffProfileCard } from '../components/StaffProfileCard';
import { StaffQrPassModal } from '../components/StaffQrPassModal';
import { StaffAttendanceCard } from '../components/StaffAttendanceCard';
import { StaffMemberAttendanceModal } from '../components/StaffMemberAttendanceModal';
import { useStaffDashboard } from '../hooks/useStaffDashboard';
import {
  LogOut,
  ClipboardList,
  ChevronRight,
  ShieldAlert,
  CalendarClock,
  DoorOpen,
  Mail,
  Home,
  UserCheck,
  Check,
  X,
  History,
} from 'lucide-react-native';

import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
interface StaffDashboardScreenProps {
  embeddedMode?: boolean;
  onSwitchToDirectory?: () => void;
}

export const StaffDashboardScreen: React.FC<StaffDashboardScreenProps> = ({
  embeddedMode = false,
  onSwitchToDirectory,
}) => {
  const router = useRouter();
  const { colors } = useTheme();
  const [showQrModal, setShowQrModal] = useState(false);
  const [showAttendanceHistoryModal, setShowAttendanceHistoryModal] = useState(false);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);
  const [rejectingAllocationId, setRejectingAllocationId] = useState<string | null>(null);

  const {
    myProfile,
    isLoading,
    error,
    activeOrgId,
    hasStaffAccess,
    activeAllocations,
    pendingAllocations,
    handleAcceptAllocation,
    handleRejectAllocation,
    myAttendanceRecords,
    isAttendanceLoading,
    showLogoutConfirm,
    refreshProfile,
    confirmLogout,
    cancelLogout,
    executeLogout,
    canViewWorkOrders,
    canViewAttendance,
    canViewAllocations,
  } = useStaffDashboard();

  const activeSession = myAttendanceRecords?.find((s) => s.status === 'Open');
  const recentAttendance = (myAttendanceRecords || []).slice(0, 3);

  const handleNavigateToDirectory = () => {
    if (onSwitchToDirectory) {
      onSwitchToDirectory();
    } else {
      router.push('/admin/staff');
    }
  };

  const onAcceptPress = async (allocId: string) => {
    try {
      setActionInProgressId(allocId);
      await handleAcceptAllocation(allocId);
      Alert.alert('Assignment Accepted', 'You have successfully accepted the unit allocation.');
      refreshProfile();
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Could not accept the assignment. Please try again.');
    } finally {
      setActionInProgressId(null);
    }
  };

  const onConfirmReject = async () => {
    if (!rejectingAllocationId) return;
    try {
      setActionInProgressId(rejectingAllocationId);
      await handleRejectAllocation(rejectingAllocationId, 'Declined by staff member');
      Alert.alert('Assignment Declined', 'The household allocation request has been rejected.');
      refreshProfile();
    } catch (err: any) {
      Alert.alert('Action Failed', err?.message || 'Could not decline the assignment. Please try again.');
    } finally {
      setActionInProgressId(null);
      setRejectingAllocationId(null);
    }
  };

  const content = (
    <View className="flex-1">
      <ScrollView {...screenScrollProps}
        className="flex-1"
        contentContainerClassName="w-full max-w-[720px] native:tablet:max-w-full self-center p-4 gap-4 pb-32"
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refreshProfile}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* 1. Unauthorized Access Guard */}
        {!hasStaffAccess ? (
          <EmptyState
            title="Access Restricted"
            description="Your user account does not have staff self-service permissions. Please contact your Community Administrator to assign staff authorization."
            icon={ShieldAlert}
          />
        ) : isLoading && !myProfile ? (
          /* 2. Loading Skeleton */
          <View className="py-4">
            <SkeletonLoader count={4} />
          </View>
        ) : !myProfile ? (
          /* 3. Unlinked / Missing Staff Profile */
          <View className="py-6">
            <EmptyState
              title="Staff Portal & Digital Pass"
              description={
                'You are currently logged in as an Administrator/Resident.\n\nThis portal displays personal staff QR attendance passes, assigned work orders, and household assignment requests when your account is registered as a staff member.\n\nTo manage staff members or register yourself as staff, visit the Staff Directory.'
              }
              icon={UserCheck}
            />
          </View>
        ) : (
          /* 4. Staff Experience (Portal & Pass vs Staff Dual) */
          <View className="gap-6">
            {/* Staff Profile Card */}
            <EnterView index={0}>
              <StaffProfileCard member={myProfile} activeOrgId={activeOrgId} onOpenQrPass={() => setShowQrModal(true)} />
            </EnterView>

            {/* Quick metrics only include allocations where this staff member may work in units. */}
            {canViewAttendance ? (
              <EnterView index={1} className="flex-row items-stretch gap-3">
                {canViewAllocations ? (
                  <>
                    <View className="min-w-0 flex-1 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
                      <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                        <Icon as={Home} size={20} className="text-primary" />
                      </View>
                      <Text className="text-2xl font-extrabold tracking-tight text-foreground">{activeAllocations.length}</Text>
                      <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>Allocated Units</Text>
                    </View>
                    <View className="min-w-0 flex-1 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
                      <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-warning-soft">
                        <Icon as={Mail} size={20} className="text-warning" />
                      </View>
                      <Text className="text-2xl font-extrabold tracking-tight text-warning">{pendingAllocations.length}</Text>
                      <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>Pending Invites</Text>
                    </View>
                  </>
                ) : null}
                <View className="min-w-0 flex-1 rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
                  <View className={`mb-2 h-10 w-10 items-center justify-center rounded-full ${activeSession ? 'bg-success-soft' : 'bg-muted'}`}>
                    <Icon as={DoorOpen} size={20} className={activeSession ? 'text-success' : 'text-muted-foreground'} />
                  </View>
                  <Text
                    className={`text-lg font-extrabold tracking-tight ${activeSession ? 'text-success' : 'text-muted-foreground'}`}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    {activeSession ? 'On-Site' : 'Off-Site'}
                  </Text>
                  <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={2}>Gate Status</Text>
                </View>
              </EnterView>
            ) : null}
            {/* A. Pending Household Assignment Requests (Dual / Allocations permission only) */}
            {canViewAllocations && pendingAllocations.length > 0 && (
              <EnterView index={2} className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
                    Household Allocation Requests ({pendingAllocations.length})
                  </Text>
                  <StatusBadge label="Pending Action" variant="warning" size="sm" className="self-center" />
                </View>

                {pendingAllocations.map((alloc) => {
                  const unitLabel = `${alloc.villaId?.unitNumber || 'Unit'}${
                    alloc.villaId?.blockOrBuilding ? ` (${alloc.villaId.blockOrBuilding})` : ''
                  }`;
                  const requestedBy = alloc.associatedBy?.name || 'Resident';
                  const isBusy = actionInProgressId === alloc._id;

                  return (
                    <View
                      key={alloc._id}
                      className="rounded-2xl border border-warning/30 bg-card p-4 shadow-xs"
                    >
                      <View className="mb-3 flex-row items-center justify-between gap-2">
                        <View className="min-w-0 flex-1 flex-row items-center gap-3">
                          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-warning-soft">
                            <Icon as={Home} size={20} className="text-warning" />
                          </View>
                          <View className="min-w-0 flex-1">
                            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                              {unitLabel}
                            </Text>
                            <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                              {alloc.roleOrTrade || 'Staff Duty'}
                            </Text>
                          </View>
                        </View>
                        <StatusBadge label="Awaiting Response" variant="warning" size="sm" className="self-center" />
                      </View>

                      <Text className="mb-3 text-xs font-medium leading-snug text-muted-foreground">
                        Resident <Text className="font-semibold text-foreground">{requestedBy}</Text> has invited you to assist their household.
                        {alloc.notes ? ` Note: "${alloc.notes}"` : ''}
                      </Text>

                      {/* Schedule info if specified */}
                      {alloc.accessSchedule?.timeWindow?.start && alloc.accessSchedule?.timeWindow?.end ? (
                        <View className="mb-3 flex-row items-center gap-2 rounded-xl bg-muted px-3 py-2">
                          <Icon as={CalendarClock} size={14} className="shrink-0 text-primary" />
                          <Text className="min-w-0 flex-1 text-2xs font-semibold text-foreground">
                            {alloc.accessSchedule.timeWindow.start} - {alloc.accessSchedule.timeWindow.end}
                            {alloc.accessSchedule.days && alloc.accessSchedule.days.length > 0
                              ? ` • ${alloc.accessSchedule.days.join(', ')}`
                              : ''}
                          </Text>
                        </View>
                      ) : null}

                      {/* Visible Action Row */}
                      <View className="flex-row items-center gap-2 border-t border-border/60 pt-3">
                        <Button
                          variant="destructive-outline"
                          size="sm"
                          className="flex-1"
                          leftIcon={X}
                          onPress={() => setRejectingAllocationId(alloc._id)}
                          disabled={isBusy}
                          accessibilityLabel={`Decline allocation for ${unitLabel}`}
                        >
                          Decline
                        </Button>
                        <Button
                          variant="default"
                          size="sm"
                          className="flex-1"
                          leftIcon={Check}
                          onPress={() => onAcceptPress(alloc._id)}
                          disabled={isBusy}
                          loading={isBusy}
                          accessibilityLabel={`Accept allocation for ${unitLabel}`}
                        >
                          Accept
                        </Button>
                      </View>
                    </View>
                  );
                })}
              </EnterView>
            )}

            {/* B. Allocated Units Section (Dual / Allocations permission only) */}
            {canViewAllocations && (
              <EnterView index={3} className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
                    Allocated Units ({activeAllocations.length})
                  </Text>
                  {activeAllocations.length > 0 && (
                    <Text className="text-2xs font-medium text-muted-foreground">
                      Active Household Access
                    </Text>
                  )}
                </View>

                {activeAllocations.length === 0 ? (
                  <View className="items-center justify-center gap-2 rounded-3xl bg-card border border-border/60 p-5 shadow-sm">
                    <Icon as={Home} size={22} color={colors.subtle} />
                    <Text className="text-center text-xs font-medium leading-snug text-muted-foreground">
                      No residential units currently allocated. Accepted household invitations will appear here.
                    </Text>
                  </View>
                ) : (
                  activeAllocations.map((alloc) => {
                    const unitLabel = `${alloc.villaId?.unitNumber || 'Unit'}${
                      alloc.villaId?.blockOrBuilding ? ` (${alloc.villaId.blockOrBuilding})` : ''
                    }`;
                    return (
                      <View
                        key={alloc._id}
                        className="flex-row items-center justify-between gap-2 rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
                      >
                        <View className="min-w-0 flex-1 flex-row items-center gap-3">
                          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                            <Icon as={Home} size={20} className="text-primary" />
                          </View>
                          <View className="min-w-0 flex-1">
                            <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
                              {unitLabel}
                            </Text>
                            <Text className="mt-0.5 text-xs font-medium text-muted-foreground" numberOfLines={1}>
                              {alloc.roleOrTrade || 'Household Staff'} • {alloc.associatedBy?.name || 'Resident'}
                            </Text>
                            {alloc.accessSchedule?.timeWindow?.start && alloc.accessSchedule?.timeWindow?.end ? (
                              <Text className="mt-0.5 text-2xs font-medium text-success">
                                {alloc.accessSchedule.timeWindow.start} - {alloc.accessSchedule.timeWindow.end}
                                {alloc.accessSchedule.days && alloc.accessSchedule.days.length > 0
                                  ? ` (${alloc.accessSchedule.days.join(', ')})`
                                  : ''}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        <StatusBadge label="Active" variant="success" size="sm" className="self-center" />
                      </View>
                    );
                  })
                )}
              </EnterView>
            )}

            {/* C. Assigned Work Orders (Dual / Work Orders permission only) */}
            {canViewWorkOrders && (
              <EnterView index={4} className="gap-3">
                <Text accessibilityRole="header" className="text-lg font-bold tracking-tight text-foreground">
                  Work Orders & Tickets
                </Text>

                <PressableScale
                  onPress={() => router.push('/(resident)/complaints/assignee' as any)}
                  className="flex-row items-center justify-between gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
                  accessibilityRole="button"
                  accessibilityLabel="View assigned work orders"
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10">
                      <Icon as={ClipboardList} size={20} className="text-primary" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-sm font-bold text-foreground">
                        Assigned Work Orders
                      </Text>
                      <Text className="mt-0.5 text-xs font-medium text-muted-foreground">
                        Review, accept, and update assigned tickets
                      </Text>
                    </View>
                  </View>
                  <Icon as={ChevronRight} size={16} className="text-muted-foreground" />
                </PressableScale>
              </EnterView>
            )}

            {/* D. Gate Attendance & History (Dual / Attendance permission only) */}
            {canViewAttendance && (
              <EnterView index={5} className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text accessibilityRole="header" className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground">
                    Gate Attendance
                  </Text>
                  <View className="shrink-0 flex-row items-center gap-1">
                    {activeSession ? (
                      <StatusBadge label="On-Site" variant="success" size="sm" dot className="self-center" />
                    ) : (
                      <StatusBadge label="Off-Site" variant="neutral" size="sm" className="self-center" />
                    )}

                  {myAttendanceRecords && myAttendanceRecords.length > 0 && (
                    <Button
                      variant="link"
                      size="sm"
                      leftIcon={History}
                      onPress={() => setShowAttendanceHistoryModal(true)}
                      accessibilityLabel="View all attendance records"
                    >
                      {`All (${myAttendanceRecords.length})`}
                    </Button>
                  )}
                </View>
              </View>

              {/* Attendance Preview List (Strict Max 3 Items) */}
              {isAttendanceLoading && recentAttendance.length === 0 ? (
                <SkeletonLoader count={2} />
              ) : recentAttendance.length === 0 ? (
                <View className="items-center justify-center gap-2 rounded-3xl bg-card border border-border/60 p-5 shadow-sm">
                  <Icon as={CalendarClock} size={22} color={colors.subtle} />
                  <Text className="text-center text-xs font-medium leading-snug text-muted-foreground">
                    No gate check-in or checkout activity recorded yet. Show your QR pass at the security gate to record attendance.
                  </Text>
                </View>
              ) : (
                recentAttendance.map((rec) => (
                  <StaffAttendanceCard key={rec._id} record={rec} hideStaffHeader={true} />
                ))
              )}
            </EnterView>
          )}
          </View>
        )}
      </ScrollView>

      {/* Staff QR Pass Modal */}
      {myProfile ? (
        <StaffQrPassModal
          visible={showQrModal}
          onClose={() => setShowQrModal(false)}
          staffMember={myProfile}
        />
      ) : null}

      {/* Staff Attendance History Dossier Modal */}
      {myProfile ? (
        <StaffMemberAttendanceModal
          visible={showAttendanceHistoryModal}
          onClose={() => setShowAttendanceHistoryModal(false)}
          staffName={myProfile.name || 'Staff Member'}
          department={myProfile.department}
          records={myAttendanceRecords || []}
        />
      ) : null}

      {/* Decline Assignment Confirmation Modal */}
      <ConfirmationModal
        visible={Boolean(rejectingAllocationId)}
        title="Decline Household Allocation"
        message="Are you sure you want to decline this resident household allocation request?"
        confirmLabel="Decline"
        cancelLabel="Keep Pending"
        onConfirm={onConfirmReject}
        onCancel={() => setRejectingAllocationId(null)}
        variant="danger"
        loading={Boolean(actionInProgressId)}
      />

      {/* Logout Confirmation Dialog */}
      <ConfirmationModal
        visible={showLogoutConfirm}
        title="Sign Out"
        message="Are you sure you want to sign out of your staff account?"
        confirmLabel="Sign Out"
        cancelLabel="Cancel"
        onConfirm={executeLogout}
        onCancel={cancelLogout}
        variant="danger"
      />
    </View>
  );

  if (embeddedMode) {
    return content;
  }

  return (
    <ScreenShell
      title="Staff Dashboard"
      subtitle="Personal Self-Service Portal"
      showBackButton={true}
      headerRight={
        <Button
          variant="destructive-outline"
          size="icon"
          onPress={confirmLogout}
          accessibilityLabel="Sign out of staff portal"
        >
          <Icon as={LogOut} size={18} className="text-danger" />
        </Button>
      }
    >
      {content}
    </ScreenShell>
  );
};

export default StaffDashboardScreen;




