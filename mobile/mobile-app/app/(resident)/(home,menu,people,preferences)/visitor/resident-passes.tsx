import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { countPendingWalkIns } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { View } from 'react-native';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonCardList } from '@/components/ui/Skeleton';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { VisitorPass } from '@/src/features/visitor/store/visitorPassSlice';
import { VisitorPassCard } from '@/src/features/visitor/components/VisitorPassCard';
import { VisitorPassDetailsModal } from '@/src/features/visitor/components/VisitorPassDetailsModal';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { VisitorInvitationTypeSheet } from '@/src/features/visitor/components/shared/VisitorInvitationTypeSheet';
import { AdminVillaFilterSheet } from '@/src/features/visitor/components/admin/AdminVillaFilterSheet';
import { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { ShieldAlert, Home, Building2, ChevronDown, Plus } from 'lucide-react-native';
import Animated from 'react-native-reanimated';
import { EnterView, PressableScale, enter, useTheme } from '@/lib/theme';
import { VisitorFilterChip } from '@/src/features/visitor/components/shared/VisitorPanels';

export default function ResidentPassesScreen() {
  const word = usePassWording();
  const router = useRouter();
  const { colors } = useTheme();
  const residentLook = useResidentLook();
  const authUser = useSelector(selectAuthUser);

  const rawRole = (
    authUser?.role?.name ||
    authUser?.role ||
    authUser?.user?.role ||
    authUser?.userRole ||
    'RESIDENT'
  ).toString().toUpperCase();

  const isAdmin =
    rawRole.includes('ADMIN') ||
    rawRole.includes('MANAGER') ||
    rawRole.includes('SUPER');

  const {
    passes,
    activePass,
    activeVisitors,
    walkIns,
    pagination,
    status,
    actionStatus,
    fetchPasses,
    fetchActiveVisitors,
    loadPendingWalkIns,
    revokePass,
    selectPass,
  } = useVisitorPass();

  const {
    communityPasses,
    pagination: adminPagination,
    status: adminStatus,
    loadCommunityPasses,
    forceRevoke,
  } = useAdminVisitor();

  const [adminViewScope, setAdminViewScope] = useState<'ALL' | 'COMMUNITY'>('ALL');
  const [selectedVillaId, setSelectedVillaId] = useState<string | undefined>(undefined);
  const [selectedVillaName, setSelectedVillaName] = useState<string>('All Villas');
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [activeStatusFilter, setActiveStatusFilter] = useState<string>('ALL');
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  const fetchFilteredPasses = useCallback((page: number = 1, append: boolean = false) => {
    const status = activeStatusFilter === 'ALL' ? undefined : activeStatusFilter;
    if (isAdmin) {
      loadCommunityPasses({
        page,
        append,
        search,
        villaId: selectedVillaId,
        status,
        scope: adminViewScope === 'COMMUNITY' ? 'COMMUNITY' : 'ALL',
      });
    } else {
      fetchPasses({
        page,
        append,
        statuses: activeStatusFilter === 'ALL' ? 'PENDING,ACTIVE,REVOKED,EXPIRED' : activeStatusFilter,
      });
    }
    fetchActiveVisitors();
  }, [isAdmin, adminViewScope, loadCommunityPasses, fetchPasses, fetchActiveVisitors, activeStatusFilter, search, selectedVillaId]);

  // Initial fetch on screen load
  useEffect(() => {
    fetchFilteredPasses(1, false);
    loadPendingWalkIns();
  }, [fetchFilteredPasses, loadPendingWalkIns]);

  const handleRefresh = useCallback(() => {
    fetchFilteredPasses(1, false);
    loadPendingWalkIns();
  }, [fetchFilteredPasses, loadPendingWalkIns]);

  const handleLoadMore = useCallback(() => {
    const currentPagination = isAdmin ? adminPagination : pagination;
    if (currentPagination.currentPage < currentPagination.totalPages) {
      fetchFilteredPasses(currentPagination.currentPage + 1, true);
    }
  }, [isAdmin, adminPagination, pagination, fetchFilteredPasses]);

  // Active pass dataset
  const currentPassesList = useMemo(() => {
    if (isAdmin) {
      return communityPasses;
    }
    return passes.filter((pass: VisitorPass) => {
      const matchesSearch =
        search.trim() === '' ||
        (pass.visitorName && pass.visitorName.toLowerCase().includes(search.toLowerCase())) ||
        (pass.phone && pass.phone.includes(search)) ||
        (pass.code && pass.code.toLowerCase().includes(search.toLowerCase())) ||
        (Boolean((pass as any).shortKey) && (pass as any).shortKey.toLowerCase().includes(search.toLowerCase()));

      const matchesStatus = activeStatusFilter === 'ALL' || pass.status === activeStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [isAdmin, communityPasses, passes, search, activeStatusFilter]);

  const handleSelectType = (type: PassTypeKey) => {
    setInviteSheetOpen(false);
    router.navigate({ pathname: '/(resident)/visitor/invite' as any, params: { type } });
  };



  const pendingWalkInCount = countPendingWalkIns(walkIns?.pendingList);

  const renderHeader = () => (
    <EnterView index={0} className="gap-3 mb-1">
      {/* Admin Scope Switcher */}
      {isAdmin && (
        <View className="flex-row flex-wrap gap-2">
          <VisitorFilterChip
            index={0}
            label="All Passes"
            selected={adminViewScope === 'ALL'}
            icon={<Home size={15} color={adminViewScope === 'ALL' ? colors.onPrimary : colors.mutedForeground} />}
            onPress={() => {
              setAdminViewScope('ALL');
              setSelectedVillaId(undefined);
              setSelectedVillaName('All Villas');
            }}
          />
          <VisitorFilterChip
            index={1}
            label="Community Only"
            selected={adminViewScope === 'COMMUNITY'}
            icon={<Building2 size={15} color={adminViewScope === 'COMMUNITY' ? colors.onPrimary : colors.mutedForeground} />}
            onPress={() => {
              setAdminViewScope('COMMUNITY');
              setSelectedVillaId(undefined);
              setSelectedVillaName('Community Areas');
            }}
          />
        </View>
      )}

      {/* Admin Villa Filter Trigger in All Community Mode */}
      {isAdmin && adminViewScope === 'ALL' && (
        <Button
          variant="outline"
          size="sm"
          onPress={() => setVillaSheetOpen(true)}
          className="justify-between px-4"
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Home size={15} color={colors.primaryInk} />
            <Text numberOfLines={1} className="shrink text-xs font-semibold text-foreground">
              Filter: {selectedVillaName}
            </Text>
          </View>
          <ChevronDown size={16} color={colors.mutedForeground} />
        </Button>
      )}

      {/* Pending Walk-In Approval Alert Banner */}
      {pendingWalkInCount > 0 ? (
        <PressableScale
          onPress={() => router.navigate('/(resident)/visitor/walk-ins' as any)}
          className="min-h-touch flex-row items-center justify-between gap-3 rounded-2xl bg-warning-soft p-4"
          accessibilityRole="button"
          accessibilityLabel="Review pending walk-in approvals"
        >
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
            <Icon as={ShieldAlert} size={18} className="text-warning" />
          </View>
          <Text className="flex-1 text-xs font-bold text-foreground">
            {pendingWalkInCount} Walk-In Approval{pendingWalkInCount > 1 ? 's' : ''} Waiting at Gate
          </Text>
          <View className="shrink-0 rounded-full bg-card px-3 py-2">
            <Text className="text-xs font-bold text-warning">
              Review →
            </Text>
          </View>
        </PressableScale>
      ) : null}

      {/* Search & Filter Bar */}
    </EnterView>
  );

  // Admin scopes are both backed by the community-pass endpoint. Keeping the
  // data, loading state, and pagination source together prevents skipped or
  // duplicated pages when switching between All Passes and Community Only.
  const activeLoading = (isAdmin ? adminStatus : status) === 'loading';
  const activePaginationData = isAdmin ? adminPagination : pagination;

  return (
    <ScreenShell
      title="Visitor Passes"
      subtitle={
        isAdmin && adminViewScope === 'COMMUNITY'
          ? 'All-community pass registry & security oversight'
          : 'Manage guest invitations & QR passes'
      }
      iconName="TicketCheck"
      headerRight={
        <HeaderActionButton
          onPress={() => (residentLook ? router.navigate('/(resident)/visitor/invite' as any) : setInviteSheetOpen(true))}
          icon={Plus}
          label="Create Pass"
          accessibilityRole="button"
          accessibilityLabel="Create Pass"
          testID="create-pass-button"
        />
      }
    >
      {/* Paginated List of Passes with ListHeaderComponent */}
      <PaginatedList<VisitorPass>
        data={currentPassesList}
        pagination={activePaginationData}
        loading={activeLoading}
        skeleton={<SkeletonCardList count={4} />}
        onRefresh={handleRefresh}
        onLoadMore={handleLoadMore}
        paginationSummary
          stickyHeader={
  <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search visitor name, phone or code..."
            sortOptions={[
              { label: 'All', value: 'ALL' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'Pending', value: 'PENDING' },
              { label: word('Revoked'), value: 'REVOKED' },
              { label: 'Expired', value: 'EXPIRED' },
            ]}
            currentSort={activeStatusFilter}
            onSortChange={setActiveStatusFilter}
            variant="default"
            className="px-0 py-0 border-0"
          />
          }
        ListHeaderComponent={renderHeader()}
        emptyIcon="QrCode"
        emptyTitle="No Visitor Passes Found"
        emptySubtitle="Create a visitor pass to pre-approve guests and send QR invites."
        contentContainerClassName="px-4 pt-2 pb-28 gap-3"
        renderItem={(pass, index) => {
          const isInside = activeVisitors?.some((l: any) => {
            const lPassId = (l.passId?._id || l.passId)?.toString();
            return lPassId && (lPassId === pass._id || lPassId === (pass as any).id);
          });

          const card = (
            <VisitorPassCard
              key={pass._id}
              pass={pass}
              isInside={isInside}
              onPress={(p) => {
                selectPass(p);
                setDetailsModalOpen(true);
              }}
              onShowQR={(p) => {
                selectPass(p);
                setDetailsModalOpen(true);
              }}
            />
          );

          // Only the first rows animate in; later rows of the paginated list render immediately.
          return index <= 8 ? (
            <Animated.View key={pass._id} entering={enter.rise(index)}>
              {card}
            </Animated.View>
          ) : (
            card
          );
        }}
      />

      {/* Invitation Type Selector Bottom Sheet */}
      <VisitorInvitationTypeSheet
        visible={inviteSheetOpen}
        onClose={() => setInviteSheetOpen(false)}
        onSelectType={handleSelectType}
      />

      {/* Pass Details Modal */}
      <VisitorPassDetailsModal
        visible={detailsModalOpen}
        pass={activePass}
        onClose={() => setDetailsModalOpen(false)}
        onRevokePress={() => {
          fetchFilteredPasses(1, false);
        }}
      />
      {/* Admin Villa Filter Sheet */}
      {isAdmin && (
        <AdminVillaFilterSheet
          visible={villaSheetOpen}
          onClose={() => setVillaSheetOpen(false)}
          selectedVillaId={selectedVillaId}
          onSelectVilla={(villaId, villaName) => {
            setSelectedVillaId(villaId);
            setSelectedVillaName(villaName || 'All Villas');
            setVillaSheetOpen(false);
          }}
        />
      )}
    </ScreenShell>
  );
}
