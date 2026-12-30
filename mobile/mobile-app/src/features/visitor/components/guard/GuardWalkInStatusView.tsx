import { Icon } from '@/components/ui/icon';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, TouchableOpacity, ScrollView } from 'react-native';
import { CallButton } from '@/components/ui/CallButton';
import { Text } from '@/components/ui/text';
import { ListCard } from '@/components/ui/ListCard';
import { StatusBadge, type StatusVariant } from '@/components/ui/StatusBadge';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { Button } from '@/components/ui/button';
import { Clock, Car, Building } from 'lucide-react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useVisitorPass } from '../../hooks/useVisitorPass';
import { fetchWalkInBoard } from '../../store/visitorPassSlice';
import { selectActiveOrgId, selectAuthUser } from '../../../auth/store/authSelectors';
import { useVisitorSocket } from '../../hooks/useVisitorSocket';
import { WalkInApprovalItem } from '../../mocks/visitorMocks';
import { groupWalkInsByBatch, type WalkInBatchGroup } from '../../utils/groupWalkInsByBatch';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { useTranslation } from '@/src/utils/i18n';
import { useFocusEffect } from 'expo-router';
import { useGateFlats } from '../../hooks/useGateFlats';
import { WaitingTime } from './WaitingTime';
import { AskAgainActions } from './AskAgainActions';
import { WalkInCallButton } from './WalkInCallButton';
import { StaffIdCardButton } from './StaffIdCardModal';
import { useUiPersona } from '@/src/features/persona/useUiPersona';

const CHIP_GAP = 8;

/** A host's answer normally arrives live; this catches one the connection missed. */
const RELOAD_MS = 30_000;

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const mapWalkInBadge = (status: 'PENDING' | 'APPROVED' | 'REJECTED'): { label: string; variant: StatusVariant } => {
  switch (status) {
    case 'APPROVED':
      return { label: 'APPROVED BY HOST', variant: 'success' };
    case 'REJECTED':
      return { label: 'DENIED BY HOST', variant: 'danger' };
    case 'PENDING':
    default:
      return { label: 'PENDING APPROVAL', variant: 'warning' };
  }
};

export const GuardWalkInStatusView: React.FC = () => {
  const { t } = useTranslation();
  const isGuard = useUiPersona() === 'guard';
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [filterRowWidth, setFilterRowWidth] = useState(0);

  // Activate real-time socket listener
  useVisitorSocket();

  const { walkIns, walkInSettings, loadPendingWalkIns, loadWalkInSettings, resolveWalkIn, askWalkInAgain } = useVisitorPass();
  const dispatch = useDispatch<any>();
  const activeOrgId = useSelector(selectActiveOrgId);
  const authUser = useSelector(selectAuthUser);
  const { flats } = useGateFlats(isGuard ? activeOrgId : undefined);

  // Only managers/admins can resolve walk-ins on the backend (assertWalkInResolutionAccess).
  const canOverrideWalkIn = isFeatureAllowedForUser(
    { id: 'visitor_admin_dashboard', permission: 'visitor:admin_console' },
    authUser
  );

  // Today's walk-ins in every status come from the backend, so outcomes survive an app restart.
  const loadBoard = useCallback(async () => {
    if (!activeOrgId) return;
    await Promise.all([
      dispatch(fetchWalkInBoard(activeOrgId)),
      loadPendingWalkIns(),
      loadWalkInSettings(),
    ]);
  }, [dispatch, activeOrgId, loadPendingWalkIns, loadWalkInSettings]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBoard();
    setRefreshing(false);
  }, [loadBoard]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBoard();
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [loadBoard]);

  // Tabs stay mounted, so this runs only while the guard is looking at the list.
  useFocusEffect(
    useCallback(() => {
      if (!isGuard) return;
      const timer = setInterval(() => void loadBoard(), RELOAD_MS);
      return () => clearInterval(timer);
    }, [isGuard, loadBoard])
  );

  const handleAskAgain = async (ids: string[]) => {
    try {
      await askWalkInAgain(ids);
    } catch (error) {
      // The host may have answered in the meantime.
      void loadBoard();
      throw error;
    }
  };

  // Loaded board, then live pending requests, then live outcomes: later sources win per request.
  const items: WalkInApprovalItem[] = useMemo(() => {
    const byId = new Map<string, WalkInApprovalItem>();
    [...(walkIns?.boardList || []), ...(walkIns?.pendingList || []), ...(walkIns?.resolvedList || [])].forEach((item) => {
      if (item?.id) byId.set(item.id, item);
    });
    return [...byId.values()].sort(
      (a, b) => new Date(b.requestTimestamp).getTime() - new Date(a.requestTimestamp).getTime()
    );
  }, [walkIns?.boardList, walkIns?.pendingList, walkIns?.resolvedList]);

  const groupedItems: WalkInBatchGroup[] = useMemo(
    () => groupWalkInsByBatch(items, walkInSettings.multiVillaApprovalMode),
    [items, walkInSettings.multiVillaApprovalMode]
  );

  const filteredGroups = useMemo(() => {
    if (filter === 'ALL') return groupedItems;
    return groupedItems.filter((group) => group.overallStatus === filter);
  }, [groupedItems, filter]);

  const filterChips = (['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((f) => (
    <TouchableOpacity
      key={f}
      onPress={() => setFilter(f)}
      accessibilityRole="button"
      accessibilityLabel={t('gate_filter_by', 'Filter by {status}', { status: t(`status_${f.toLowerCase()}`, f) })}
      accessibilityState={{ selected: filter === f }}
      hitSlop={4}
      // Four equal buttons across the row, with short words so all four fit; larger text may still widen one.
      style={isGuard && filterRowWidth ? { minWidth: (filterRowWidth - CHIP_GAP * 3) / 4 } : undefined}
      className={`items-center justify-center rounded-full border ${isGuard ? 'h-11 px-2' : 'min-h-[2.25rem] px-4'} ${
        filter === f
          ? 'bg-primary border-primary'
          : isGuard
            ? 'bg-card border-border'
            : 'bg-card border-transparent shadow-xs'
      }`}
    >
      <Text
        skipTranslate={isGuard}
        numberOfLines={1}
        className={`text-xs font-bold ${isGuard ? 'py-1 leading-5' : ''} ${filter === f ? 'text-primary-foreground' : 'text-muted-foreground'}`}
      >
        {isGuard ? t(`gate_short_${f.toLowerCase()}`, f) : f}
      </Text>
    </TouchableOpacity>
  ));

  const renderHeader = () => (
    <View className="mb-3">
      {/* Filter chips. Pulling the list down refreshes it. */}
      <View className="flex-row items-center justify-between gap-2">
        {isGuard ? (
          // One line at any text length: longer languages scroll instead of wrapping.
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="min-w-0 flex-1"
            onLayout={(e) => setFilterRowWidth(Math.floor(e.nativeEvent.layout.width))}
            contentContainerStyle={{ gap: CHIP_GAP, alignItems: 'center' }}
          >
            {filterChips}
          </ScrollView>
        ) : (
          <View className="flex-row flex-wrap gap-2 flex-1">{filterChips}</View>
        )}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      {/* Paginated Requests List */}
      <PaginatedList<WalkInBatchGroup>
        data={filteredGroups}
        pagination={{
          currentPage: 1,
          totalPages: 1,
          totalRecords: filteredGroups.length,
          limit: 20,
        }}
        onLoadMore={handleRefresh}
        onRefresh={handleRefresh}
        refreshing={refreshing}
        loading={walkIns?.status === 'loading' && !refreshing && items.length === 0}
        ListHeaderComponent={renderHeader()}
        emptyIcon="ShieldAlert"
        emptyTitle="No Walk-In Requests Found"
        emptySubtitle="Walk-in entry requests initiated at the gate will appear here with live status updates."
        contentContainerClassName="px-4 pt-3 pb-28"
        renderItem={(group) => {
          if (!group) return null;
          const item = group.primary;
          const isBatch = group.totalCount > 1;
          const badge = isBatch
            ? group.isClearedForEntry
              ? { label: `${t('gate_cleared', 'CLEARED')} (${group.approvedCount}/${group.totalCount})`, variant: 'success' as StatusVariant }
              : group.overallStatus === 'REJECTED'
              ? { label: `${t('gate_denied_caps', 'DENIED')} (${group.rejectedCount}/${group.totalCount})`, variant: 'danger' as StatusVariant }
              : { label: `${t('gate_waiting_caps', 'WAITING')} (${group.approvedCount}/${group.totalCount})`, variant: 'warning' as StatusVariant }
            : mapWalkInBadge(item.status);
          const subtitle = item.phone ? t('gate_ph', 'Ph: {phone}', { phone: item.phone }) : 'Unplanned Gate Visitor';

          return (
            <ListCard
              key={group.groupKey}
              title={item.visitorName}
              subtitle={subtitle}
              leftImage={item.photoUrl}
              leftIcon={item.photoUrl ? undefined : "ShieldAlert"}
              leftIconBgColor="bg-warning-soft"
              status={{
                label: badge.label,
                variant: badge.variant,
              }}
              titleAction={isGuard ? <WalkInCallButton group={group} flats={flats} /> : undefined}
              rightContent={isGuard ? null :
                <CallButton phone={item.phone} label={t('gate_call_visitor', 'Call visitor {name}', { name: item.visitorName })} />
              }
              showChevron={false}
              className="mb-3"
            >
              {/* Target Villas & Per-Destination Approval Status */}
              <View className="bg-muted p-3 rounded-xl gap-2 mt-1">
                {group.items.map((dest) => {
                  const destBadge =
                    dest.status === 'APPROVED'
                      ? { label: 'APPROVED', variant: 'success' as StatusVariant }
                      : dest.status === 'REJECTED'
                      ? { label: 'DENIED', variant: 'danger' as StatusVariant }
                      : { label: 'PENDING', variant: 'warning' as StatusVariant };
                  return (
                    <View key={dest.id} className="gap-1.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2 flex-1 min-w-0">
                          <Icon as={Building} size={14} className="text-primary shrink-0" />
                          <Text className="text-xs font-semibold text-foreground flex-1" numberOfLines={1}>
                            {dest.villaLabel || dest.purpose || 'Target Resident Host'}
                          </Text>
                        </View>
                        {isBatch && (
                          <StatusBadge label={destBadge.label} variant={destBadge.variant} size="sm" />
                        )}
                      </View>
                      {dest.resolvedByName && dest.status !== 'PENDING' ? (
                        <Text className="text-2xs font-medium text-muted-foreground ms-5">
                          {dest.status === 'APPROVED'
                            ? t('gate_approved_by', 'Approved by {name}', { name: dest.resolvedByName })
                            : t('gate_denied_by', 'Denied by {name}', { name: dest.resolvedByName })}
                        </Text>
                      ) : null}
                      {isGuard && dest.status === 'APPROVED' && dest.walkIn && ['SERVICE', 'GUEST', 'GROUP'].includes(dest.walkIn.passType) && dest.rawLog?.passId ? (
                        <StaffIdCardButton guest={dest.walkIn.passType !== 'SERVICE'} passId={String(dest.rawLog.passId._id || dest.rawLog.passId)} />
                      ) : null}
                      {dest.status === 'PENDING' && canOverrideWalkIn && (
                        <View className="flex-row gap-2 pt-1">
                          <Button
                            variant="destructive"
                            size="sm"
                            onPress={() => resolveWalkIn(dest.id, 'REJECT')}
                            className="flex-1 px-2"
                            accessibilityLabel="Deny Walk-In Entry"
                          >
                            <Text className="text-xs font-bold text-destructive-foreground">Deny</Text>
                          </Button>
                          <Button
                            variant="success"
                            size="sm"
                            onPress={() => resolveWalkIn(dest.id, 'APPROVE')}
                            className="flex-1 px-2"
                            accessibilityLabel="Approve Walk-In Entry"
                          >
                            <Text className="text-xs font-bold text-success-foreground">Approve</Text>
                          </Button>
                        </View>
                      )}
                    </View>
                  );
                })}
                {Boolean(item.gateName) && (
                  <Text className="text-2xs font-medium text-muted-foreground ms-5">
                    {t('gate_name_line', 'Gate: {gate}', { gate: item.gateName })}
                    {isBatch
                      ? ` · ${
                          walkInSettings.multiVillaApprovalMode === 'ALL_VILLAS'
                            ? t('gate_rule_all', 'Rule: All villas')
                            : t('gate_rule_any', 'Rule: Any 1 villa')
                        }`
                      : ''}
                  </Text>
                )}
              </View>

              {isGuard ? <AskAgainActions group={group} onAskAgain={handleAskAgain} /> : null}

              {/* Additional Metadata Footer */}
              <View className="flex-row items-center justify-between text-xs text-muted-foreground pt-2">
                {item.vehicleNo ? (
                  <View className="flex-row items-center gap-1">
                    <Icon as={Car} size={13} className="text-muted-foreground" />
                    <Text className="text-xs font-mono font-medium text-foreground">{item.vehicleNo}</Text>
                  </View>
                ) : (
                  <View />
                )}

                <View className="flex-row items-center gap-1">
                  <Icon as={Clock} size={12} className="text-muted-foreground" />
                  {isGuard && group.overallStatus === 'PENDING' ? (
                    <WaitingTime since={item.requestTimestamp} className="text-xs leading-5 font-semibold text-warning" />
                  ) : (
                  <Text className="text-2xs font-medium text-muted-foreground">
                    {group.overallStatus !== 'PENDING' && item.resolvedAt
                      ? (group.overallStatus === 'APPROVED'
                          ? t('gate_approved_at', 'Approved at {time}', { time: clock(item.resolvedAt) })
                          : t('gate_denied_at', 'Denied at {time}', { time: clock(item.resolvedAt) }))
                      : item.waitingDurationMinutes
                      ? t('gate_waiting_mins', 'Waiting {count} mins', { count: item.waitingDurationMinutes })
                      : 'Just now'}
                  </Text>
                  )}
                </View>
              </View>
            </ListCard>
          );
        }}
      />
    </View>
  );
};

export default GuardWalkInStatusView;
