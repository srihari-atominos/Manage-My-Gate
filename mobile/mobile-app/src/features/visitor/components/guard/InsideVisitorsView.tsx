import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Pressable } from 'react-native';
import { useSelector } from 'react-redux';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { ListCard } from '@/components/ui/ListCard';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { ConfirmationModal } from '@/components/ui/ConfirmationModal';
import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { selectActiveOrgId } from '@/src/features/auth/store/authSelectors';
import { useVisitorPass } from '../../hooks/useVisitorPass';
import {
  groupActiveVisitorsByBatch,
  type ActiveVisitorBatchGroup,
} from '../../utils/groupWalkInsByBatch';
import staffService, { StaffAttendanceRecord } from '@/src/features/staff/services/staffService';
import { LogOut, Users, UserCheck, HardHat } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';

export const InsideVisitorsView: React.FC = () => {
  const activeOrgId = useSelector(selectActiveOrgId);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
    activeVisitors,
    activeVisitorsStatus,
    fetchActiveVisitors,
    checkoutVisitor,
    checkoutBatch,
  } = useVisitorPass();

  const [activeCategory, setActiveCategory] = useState<'VISITORS' | 'STAFF'>('VISITORS');
  const [activeStaff, setActiveStaff] = useState<StaffAttendanceRecord[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [selectedStaffSessionId, setSelectedStaffSessionId] = useState<string | null>(null);
  const [staffCheckoutError, setStaffCheckoutError] = useState<string | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const groupedVisitors = useMemo(
    () => groupActiveVisitorsByBatch(activeVisitors),
    [activeVisitors]
  );

  const fetchLogs = useCallback(async () => {
    if (!activeOrgId) return;
    await fetchActiveVisitors(activeOrgId);
  }, [activeOrgId, fetchActiveVisitors]);

  const fetchStaffLogs = useCallback(async () => {
    try {
      setStaffLoading(true);
      const sessions = await staffService.getActiveAttendanceSessions();
      setActiveStaff(sessions);
    } catch (err: any) {
      console.warn('[InsideVisitorsView] Failed to fetch staff sessions:', err);
    } finally {
      setStaffLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
    fetchStaffLogs();
  }, [fetchLogs, fetchStaffLogs]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchLogs(), fetchStaffLogs()]);
    setRefreshing(false);
  }, [fetchLogs, fetchStaffLogs]);

  const handleConfirmCheckout = async () => {
    if (selectedBatchId) {
      try {
        await checkoutBatch(selectedBatchId);
        setCheckoutError(null);
      } catch (err: any) {
        setCheckoutError(err?.message || 'Failed to check out batch.');
        fetchLogs();
      } finally {
        setSelectedBatchId(null);
      }
      return;
    }
    if (selectedLogId) {
      try {
        await checkoutVisitor(selectedLogId);
        setCheckoutError(null);
      } catch (err: any) {
        // e.g. already checked out at another gate: tell the guard and refresh the list.
        setCheckoutError(err?.message || 'Failed to check out visitor.');
        fetchLogs();
      } finally {
        setSelectedLogId(null);
      }
    }
  };

  const handleConfirmStaffCheckout = async () => {
    if (selectedStaffSessionId) {
      try {
        await staffService.checkoutStaffSession(selectedStaffSessionId, { gateId: 'Main Gate' });
        setStaffCheckoutError(null);
        await fetchStaffLogs();
      } catch (err: any) {
        setStaffCheckoutError(err?.message || 'Failed to check out staff member.');
        await fetchStaffLogs();
      } finally {
        setSelectedStaffSessionId(null);
      }
    }
  };

  const renderHeader = () => (
    <>
      {checkoutError ? (
        <ErrorBanner message={checkoutError} onDismiss={() => setCheckoutError(null)} className="mb-3" />
      ) : null}
      {staffCheckoutError ? (
        <ErrorBanner message={staffCheckoutError} onDismiss={() => setStaffCheckoutError(null)} className="mb-3" />
      ) : null}

      {/* Category Segment Filter (Visitors vs Staff) */}
      <View className="flex-row items-center gap-2 mb-3">
        <Pressable
          onPress={() => setActiveCategory('VISITORS')}
          className={`flex-1 min-h-touch px-3 rounded-full border flex-row items-center justify-center gap-2 active:opacity-80 ${
            activeCategory === 'VISITORS'
              ? 'bg-primary border-primary'
              : 'bg-card border-transparent shadow-xs'
          }`}
          accessibilityRole="button"
          accessibilityState={{ selected: activeCategory === 'VISITORS' }}
          accessibilityLabel="View Visitors Inside"
        >
          <Users size={15} color={activeCategory === 'VISITORS' ? colors.onPrimary : colors.mutedForeground} />
          <Text
            numberOfLines={1}
            className={`shrink text-xs font-bold ${activeCategory === 'VISITORS' ? 'text-primary-foreground' : 'text-muted-foreground'
            }`}
          >
            {t('gate_visitors', 'Visitors')} ({activeVisitors.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setActiveCategory('STAFF');
            fetchStaffLogs();
          }}
          className={`flex-1 min-h-touch px-3 rounded-full border flex-row items-center justify-center gap-2 active:opacity-80 ${
            activeCategory === 'STAFF'
              ? 'bg-primary border-primary'
              : 'bg-card border-transparent shadow-xs'
          }`}
          accessibilityRole="button"
          accessibilityState={{ selected: activeCategory === 'STAFF' }}
          accessibilityLabel="View Staff On Duty"
        >
          <HardHat size={15} color={activeCategory === 'STAFF' ? colors.onPrimary : colors.mutedForeground} />
          <Text
            numberOfLines={1}
            className={`shrink text-xs font-bold ${activeCategory === 'STAFF' ? 'text-primary-foreground' : 'text-muted-foreground'
            }`}
          >
            {t('gate_staff_on_duty', 'Staff On-Duty')} ({activeStaff.length})
          </Text>
        </Pressable>
      </View>

      {/* Active Count Banner */}
      <View className="flex-row items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4 mb-3 shadow-xs">
        <View className="flex-1 min-w-0 flex-row items-center gap-2">
          {activeCategory === 'VISITORS' ? (
            <Icon as={Users} size={18} className="text-success" />
          ) : (
            <Icon as={UserCheck} size={18} className="text-success" />
          )}
          <Text numberOfLines={1} className="shrink text-base font-semibold text-foreground">
            {activeCategory === 'VISITORS' ? 'Active Visitors Inside' : 'Active Staff Inside'}
          </Text>
        </View>
        <Text className="text-2xs font-bold text-success bg-success-soft px-3 py-1 rounded-full overflow-hidden">
          {activeCategory === 'VISITORS' ? t('gate_n_on_premises', '{count} On-Premises', { count: activeVisitors.length }) : t('gate_n_on_duty', '{count} On-Duty', { count: activeStaff.length })}
        </Text>
      </View>
    </>
  );

  return (
    <View className="flex-1 bg-background">
      {activeCategory === 'VISITORS' ? (
        <PaginatedList<ActiveVisitorBatchGroup>
          data={groupedVisitors}
          pagination={{
            currentPage: 1,
            totalPages: 1,
            totalRecords: groupedVisitors.length,
            limit: 50,
          }}
          onLoadMore={handleRefresh}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          loading={activeVisitorsStatus === 'loading' && !refreshing && activeVisitors.length === 0}
          ListHeaderComponent={renderHeader()}
          emptyIcon="ShieldCheck"
          emptyTitle="No Active Visitors Inside"
          emptySubtitle="All entered visitors have been checked out at the security gate."
          contentContainerClassName="px-4 pt-3 pb-28 gap-3"
          renderItem={(group) => {
            if (!group) return null;
            const log = group.primary;
            const isBatch = group.logs.length > 1 && Boolean(group.batchId);

            const formatVilla = (entry: any) => {
              const v = entry.villaId || entry.passId?.villaId || entry.residentId?.villaId;
              const u = v?.unitNumber || v?.villaNumber || '';
              const b = v?.blockOrBuilding || v?.block ? ` (${v.blockOrBuilding || v.block})` : '';
              return u ? t('gate_villa_unit', 'Villa {unit}', { unit: `${u}${b}` }) : t('gate_community_premises', 'Community Premises');
            };

            const villaText = isBatch
              ? group.logs.map(formatVilla).join(', ')
              : formatVilla(log);

            const hostName = log.residentId?.name || log.residentId?.username || 'Host Resident';
            const vehiclePlate = log.snapshot?.vehicleNumber || log.passId?.vehicleDetails?.number || '';
            const passType = log.passId?.passType || log.entryType || 'VISITOR';
            const inTime = log.checkInTime
              ? new Date(log.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : 'Recently';

            const subtitle = `${villaText}${isBatch ? '' : ` • ${t('gate_host_line', 'Host: {name}', { name: hostName })}`}\n⏰ ${t('gate_in_line', 'In: {time}', { time: inTime })}${vehiclePlate ? ` • ${vehiclePlate}` : ''} • ${passType}`;

            return (
              <ListCard
                title={log.snapshot?.visitorName || log.visitorName || 'Visitor'}
                subtitle={subtitle}
                leftIcon="ShieldCheck"
                leftIconBgColor="bg-success-soft"
                status={{ label: isBatch ? t('gate_n_villas_caps', '{count} VILLAS', { count: group.logs.length }) : 'INSIDE', variant: 'success' }}
                rightContent={
                  <Button
                    variant="edit"
                    size="sm"
                    onPress={() => {
                      if (isBatch && group.batchId) {
                        setSelectedBatchId(group.batchId);
                      } else {
                        setSelectedLogId(log._id);
                      }
                    }}
                    className="px-3"
                    accessibilityLabel={isBatch ? 'Check Out All Villas' : 'Check Out Visitor'}
                  >
                    <Icon as={LogOut} size={14} className="text-success" />
                    <Text className="text-xs font-bold text-success">
                      {isBatch ? 'Check Out All' : 'Check Out'}
                    </Text>
                  </Button>
                }
              />
            );
          }}
        />
      ) : (
        <PaginatedList<StaffAttendanceRecord>
          data={activeStaff}
          pagination={{
            currentPage: 1,
            totalPages: 1,
            totalRecords: activeStaff.length,
            limit: 50,
          }}
          onLoadMore={handleRefresh}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          loading={staffLoading && !refreshing && activeStaff.length === 0}
          ListHeaderComponent={renderHeader()}
          emptyIcon="HardHat"
          emptyTitle="No Staff Currently Inside"
          emptySubtitle="All checked-in staff members have checked out at the security gate."
          contentContainerClassName="px-4 pt-3 pb-28 gap-3"
          renderItem={(session) => {
            if (!session) return null;

            const tech = typeof session.technicianId === 'object' && session.technicianId !== null
              ? (session.technicianId as any)
              : null;
            const staffName = tech?.name || tech?.username || session.staffCode || 'Staff Member';
            const staffDept = tech?.department || tech?.designation || 'Community Staff';
            const staffCode = tech?.staffCode || session.staffCode || '';
            const inTime = session.checkInTime
              ? new Date(session.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : 'Recently';
            const gate = session.checkInGate || 'Main Gate';

            const subtitle = `${staffDept}${staffCode ? ` • ${t('gate_code_line', 'Code: {code}', { code: staffCode })}` : ''}\n⏰ ${t('gate_in_line', 'In: {time}', { time: inTime })} • ${t('gate_name_line', 'Gate: {gate}', { gate })}`;

            return (
              <ListCard
                title={staffName}
                subtitle={subtitle}
                leftIcon="HardHat"
                leftIconBgColor="bg-success-soft"
                status={{ label: 'ON-SITE', variant: 'success' }}
                rightContent={
                  <Button
                    variant="edit"
                    size="sm"
                    onPress={() => setSelectedStaffSessionId(session._id)}
                    className="px-3"
                    accessibilityLabel="Check Out Staff"
                  >
                    <Icon as={LogOut} size={14} className="text-success" />
                    <Text className="text-xs font-bold text-success">Check Out</Text>
                  </Button>
                }
              />
            );
          }}
        />
      )}

      {/* Confirmation Modal for Visitor / Batch Checkout */}
      <ConfirmationModal
        visible={Boolean(selectedLogId || selectedBatchId)}
        title={selectedBatchId ? 'Check Out All Villas?' : 'Check Out Visitor?'}
        message={
          selectedBatchId
            ? 'This will mark every active villa visit for this visitor as checked out.'
            : 'Are you sure you want to mark this visitor as checked out at the gate desk?'
        }
        variant="info"
        confirmLabel={selectedBatchId ? 'Check Out All' : 'Confirm Check-Out'}
        onConfirm={handleConfirmCheckout}
        onCancel={() => {
          setSelectedLogId(null);
          setSelectedBatchId(null);
        }}
      />

      {/* Confirmation Modal for Staff Checkout */}
      <ConfirmationModal
        visible={Boolean(selectedStaffSessionId)}
        title="Check Out Staff Member?"
        message="Are you sure you want to mark this staff member as checked out at the security gate?"
        variant="info"
        confirmLabel="Confirm Staff Check-Out"
        onConfirm={handleConfirmStaffCheckout}
        onCancel={() => setSelectedStaffSessionId(null)}
      />
    </View>
  );
};

export default InsideVisitorsView;
