import React, { useState, useEffect, useCallback } from 'react';
import { countPendingWalkIns } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { View, ScrollView, RefreshControl, Platform } from 'react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonSectionHome } from '@/components/ui/Skeleton';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { TabBar } from '@/components/ui/TabBar';
import { VisitorStatStrip } from '@/src/features/visitor/components/shared/VisitorPanels';
import { EnterView } from '@/lib/theme';
import { WalkInApprovalsView } from '@/src/features/visitor/components/walkin/WalkInApprovalsView';
import { InsideVisitorsView } from '@/src/features/visitor/components/guard/InsideVisitorsView';
import { AdminVillaFilterSheet } from '@/src/features/visitor/components/admin/AdminVillaFilterSheet';
import { AdminWalkInRegistrationCard } from '@/src/features/visitor/components/admin/AdminWalkInRegistrationCard';
import type { SelectedWalkInDestination } from '@/src/features/visitor/components/guard/WalkInDestinationChips';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { useSelector } from 'react-redux';
import { selectActiveOrgId, selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { useTranslation } from '@/src/utils/i18n';

const ADMIN_WALK_IN_TABS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'REGISTER', label: 'Register' },
  { key: 'INSIDE', label: 'Inside' },
];

export default function AdminWalkInConsoleScreen() {
  const { scrollHandlerProps } = useBottomNavScroll();
  const { t } = useTranslation();
  const activeOrgId = useSelector(selectActiveOrgId);
  const authUser = useSelector(selectAuthUser);
  const {
    walkIns,
    walkInSettings,
    loadPendingWalkIns,
    loadWalkInSettings,
    submitWalkIn,
    fetchActiveVisitors,
  } = useVisitorPass();

  const [activeTab, setActiveTab] = useState<'PENDING' | 'REGISTER' | 'INSIDE'>('PENDING');
  const [refreshing, setRefreshing] = useState(false);
  const [insideCount, setInsideCount] = useState<number>(0);

  // Target Villa / Resident multi-selection state
  const [destinations, setDestinations] = useState<SelectedWalkInDestination[]>([]);
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    if (!activeOrgId) return;
    try {
      const activeList = await fetchActiveVisitors(activeOrgId);
      setInsideCount(activeList.length);
    } catch {
      // Handled silently
    }
  }, [activeOrgId, fetchActiveVisitors]);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadPendingWalkIns(), fetchMetrics(), loadWalkInSettings()]);
    setRefreshing(false);
  }, [loadPendingWalkIns, fetchMetrics, loadWalkInSettings]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegisterWalkIn = async (data: {
    visitorName: string;
    phone: string;
    idProofNumber?: string;
    vehicleNumber?: string;
    destinations: SelectedWalkInDestination[];
  }) => {
    setFormSuccess(null);
    setRegisterLoading(true);

    try {
      const apiDestinations = data.destinations.map((d) => ({
        villaId: d.villaId,
        ...(d.residentId ? { residentId: d.residentId } : {}),
      }));

      await submitWalkIn({
        orgId: activeOrgId,
        guardId: authUser?.id || authUser?._id,
        destinations: apiDestinations,
        entryType: 'WALK_IN',
        snapshot: {
          visitorName: data.visitorName,
          phone: data.phone?.trim() || undefined,
          idProofNumber: data.idProofNumber,
          vehicleNumber: data.vehicleNumber,
        },
      });

      const summary =
        data.destinations.length === 1
          ? data.destinations[0].residentName || data.destinations[0].villaName
          : `${data.destinations.length} villas`;
      setFormSuccess(`Walk-in gate notification sent to ${summary}`);
      setDestinations([]);

      // Switch to pending approvals queue
      setActiveTab('PENDING');
      loadData();
    } catch (err: any) {
      const detail = err?.response?.data?.details?.[0]?.message;
      // The card shows this and keeps what was typed, so the admin can correct it and retry.
      throw new Error(detail || err?.response?.data?.message || err?.message || 'Failed to initiate walk-in request');
    } finally {
      setRegisterLoading(false);
    }
  };

  const pendingCount = countPendingWalkIns(walkIns?.pendingList);

  return (
    <ScreenShell
      title={t('master_gate_walk_in_console', 'Master Gate Walk-In Console')}
      subtitle={t('override_monitor_pending_gate_verificati', 'Override & monitor pending gate verification requests')}
      iconName="ShieldAlert"
      loading={refreshing && insideCount === 0 && pendingCount === 0}
      skeleton={<SkeletonSectionHome count={2} />}
    >
      <View className="flex-1 bg-background">
        {/* Top stat row */}
        <EnterView index={0} className="px-4 pt-3">
          <VisitorStatStrip
            items={[
              {
                label: 'Pending Approvals',
                value: String(pendingCount),
                caption: 'Awaiting Host',
                iconName: 'Clock',
                tone: pendingCount > 0 ? 'warning' : 'primary',
                onPress: () => setActiveTab('PENDING'),
              },
              {
                label: 'Inside Community',
                value: String(insideCount),
                caption: 'Active Visitors',
                iconName: 'Users',
                tone: 'success',
                onPress: () => setActiveTab('INSIDE'),
              },
              {
                label: 'Security Desk',
                value: 'Online',
                caption: 'Supervisor Mode',
                iconName: 'ShieldCheck',
                tone: 'info',
              },
            ]}
          />
        </EnterView>

        {/* TabBar navigation */}
        <TabBar
          tabs={ADMIN_WALK_IN_TABS}
          activeTab={activeTab}
          onTabChange={(key) => setActiveTab(key as any)}
          variant="pill"
          className="mx-4 mt-3 mb-2"
        />

        {activeTab === 'PENDING' ? (
          <WalkInApprovalsView />
        ) : activeTab === 'INSIDE' ? (
          <InsideVisitorsView />
        ) : (
          <ScrollView
            {...scrollHandlerProps}
            className="flex-1"
            contentContainerClassName="px-4 gap-4 pb-28 pt-2"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
          >
            {/* Extracted Reusable Walk-In Registration Card */}
            <AdminWalkInRegistrationCard
              onSubmit={handleRegisterWalkIn}
              loading={registerLoading}
              onOpenVillaPicker={() => setVillaSheetOpen(true)}
              selectedDestinations={destinations}
              onRemoveDestination={(key) =>
                setDestinations((prev) => prev.filter((item) => item.key !== key))
              }
              maxDestinations={walkInSettings.maxDestinations}
              formSuccess={formSuccess}
            />
          </ScrollView>
        )}
      </View>

      {/* Target Villa Selection Modal (Multi-Select) */}
      <AdminVillaFilterSheet
        visible={villaSheetOpen}
        mode="multi"
        maxSelections={walkInSettings.maxDestinations}
        selectedDestinations={destinations}
        onClose={() => setVillaSheetOpen(false)}
        onSelectVilla={() => {}}
        onConfirmMulti={(selected) => setDestinations(selected)}
      />
    </ScreenShell>
  );
}
