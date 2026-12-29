import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { countPendingWalkIns } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonCardList } from '@/components/ui/Skeleton';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { Text } from '@/components/ui/text';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { VisitorPassCard } from '@/src/features/visitor/components/VisitorPassCard';
import { VisitorPassDetailsModal } from '@/src/features/visitor/components/VisitorPassDetailsModal';
import { AdminVillaFilterSheet, type SelectedWalkInDestination } from '@/src/features/visitor/components/admin/AdminVillaFilterSheet';
import { VisitorInvitationTypeSheet } from '@/src/features/visitor/components/shared/VisitorInvitationTypeSheet';
import { useAdminVisitor } from '@/src/features/visitor/hooks/useAdminVisitor';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { VisitorPass } from '@/src/features/visitor/store/visitorPassSlice';
import { PassTypeKey } from '@/src/features/visitor/mocks/visitorMocks';
import { Button } from '@/components/ui/button';
import { Building2, Home, ShieldAlert, ChevronDown, Plus } from 'lucide-react-native';
import { EnterView, PressableScale, enter, useTheme } from '@/lib/theme';
import { VisitorFilterChip } from '@/src/features/visitor/components/shared/VisitorPanels';
import { useTranslation } from '@/src/utils/i18n';
import { usePassWording } from '@/src/features/visitor/utils/passWording';
import { useSelector } from 'react-redux';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { getAllowedVisitorPassTypes } from '@/src/features/visitor/utils/visitorPassPermissions';
import { useLiveVisitorConfig } from '@/src/features/visitor/hooks/useLiveVisitorConfig';

export default function AdminCommunityPassesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const word = usePassWording();
  const { colors } = useTheme();
  const authUser = useSelector(selectAuthUser);
  const liveUser = useLiveVisitorConfig(authUser);
  const allowedPassTypes = useMemo(() => getAllowedVisitorPassTypes(liveUser, 'communityPass'), [liveUser]);
  const {
    communityPasses,
    pagination,
    status,
    loadCommunityPasses,
  } = useAdminVisitor();

  const {
    activeVisitors,
    walkIns,
    fetchActiveVisitors,
    loadPendingWalkIns,
  } = useVisitorPass();

  const [adminViewScope, setAdminViewScope] = useState<'ALL' | 'COMMUNITY'>('ALL');
  const [search, setSearch] = useState('');
  const [activeStatusFilter, setActiveStatusFilter] = useState<string>('ALL');
  const [selectedFilterDestinations, setSelectedFilterDestinations] = useState<SelectedWalkInDestination[]>([]);
  const selectedVillaIds = useMemo(
    () => [...new Set(selectedFilterDestinations.map((d) => d.villaId).filter(Boolean))],
    [selectedFilterDestinations]
  );
  const selectedVillaName = useMemo(() => {
    if (adminViewScope === 'COMMUNITY') return 'Community Areas';
    if (selectedFilterDestinations.length === 0) return 'All Villas';
    if (selectedFilterDestinations.length === 1) return selectedFilterDestinations[0].villaName;
    return `${selectedVillaIds.length} villa${selectedVillaIds.length > 1 ? 's' : ''} selected`;
  }, [adminViewScope, selectedFilterDestinations, selectedVillaIds]);
  const [villaSheetOpen, setVillaSheetOpen] = useState(false);
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const [selectedPass, setSelectedPass] = useState<VisitorPass | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);

  const fetchPassesList = useCallback(
    (page = 1, append = false) => {
      loadCommunityPasses({
        page,
        append,
        search,
        status: activeStatusFilter === 'ALL' ? undefined : activeStatusFilter,
        villaIds: selectedVillaIds.length > 0 ? selectedVillaIds.join(',') : undefined,
        scope: adminViewScope === 'COMMUNITY' ? 'COMMUNITY' : 'ALL',
      });
      fetchActiveVisitors();
    },
    [loadCommunityPasses, fetchActiveVisitors, search, activeStatusFilter, selectedVillaIds, adminViewScope]
  );

  useEffect(() => {
    fetchPassesList(1);
    loadPendingWalkIns();
  }, [fetchPassesList, loadPendingWalkIns]);

  const handleRefresh = useCallback(() => {
    fetchPassesList(1);
    loadPendingWalkIns();
  }, [fetchPassesList, loadPendingWalkIns]);

  const handleLoadMore = useCallback(() => {
    if (pagination.currentPage < pagination.totalPages) {
      fetchPassesList(pagination.currentPage + 1, true);
    }
  }, [pagination, fetchPassesList]);

  const pendingWalkInCount = countPendingWalkIns(walkIns?.pendingList);

  const renderHeader = () => (
    <EnterView index={0} className="gap-3 mb-1">
      {/* Admin Scope Switcher */}
      <View className="flex-row flex-wrap gap-2">
        <VisitorFilterChip
          index={0}
          label="All Passes"
          selected={adminViewScope === 'ALL'}
          icon={<Home size={15} color={adminViewScope === 'ALL' ? colors.onPrimary : colors.mutedForeground} />}
          onPress={() => {
            setAdminViewScope('ALL');
            setSelectedFilterDestinations([]);
          }}
        />
        <VisitorFilterChip
          index={1}
          label="Community Only"
          selected={adminViewScope === 'COMMUNITY'}
          icon={<Building2 size={15} color={adminViewScope === 'COMMUNITY' ? colors.onPrimary : colors.mutedForeground} />}
          onPress={() => {
            setAdminViewScope('COMMUNITY');
            setSelectedFilterDestinations([]);
          }}
        />
      </View>

      {/* Villa Filter Trigger Pill in All Community Mode */}
      {adminViewScope === 'ALL' && (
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
      {pendingWalkInCount > 0 && (
        <PressableScale
          onPress={() => router.navigate('/(resident)/visitor/admin/walk-in-console' as any)}
          className="min-h-touch flex-row items-center justify-between gap-3 rounded-2xl bg-warning-soft p-4"
          accessibilityRole="button"
          accessibilityLabel="Review pending walk-in approvals"
        >
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
            <ShieldAlert size={18} color={colors.warning} />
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
      )}

      {/* Search & Filter Bar */}
    </EnterView>
  );

  return (
    <ScreenShell
      title={t('all_community_passes', 'All Community Passes')}
      subtitle={t('master_pass_registry_villa_level_securit', 'Master pass registry & villa-level security filters')}
      headerRight={
        allowedPassTypes.length > 0 ? (
          <HeaderActionButton
            onPress={() => setTypeSheetOpen(true)}
            icon={Plus}
            label={t('new_pass', 'New Pass')}
            accessibilityRole="button"
            accessibilityLabel={t('new_pass', 'New Pass')}
          />
        ) : undefined
      }
    >
      <View className="flex-1 bg-background">
        {/* Paginated List using Reusable VisitorPassCard */}
        <PaginatedList<VisitorPass>
          data={communityPasses}
          pagination={pagination}
          loading={status === 'loading'}
          skeleton={<SkeletonCardList count={4} />}
          onRefresh={handleRefresh}
          onLoadMore={handleLoadMore}
          paginationSummary
          stickyHeader={
  <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search visitor name, phone or pass code..."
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
          emptyTitle="No Community Passes Found"
          emptySubtitle="No passes matched your search or villa filter parameters."
          contentContainerClassName="px-4 pt-2 pb-28 gap-3"
          renderItem={(pass, index) => {
            const isInside = activeVisitors?.some((l: any) => {
              const lPassId = (l.passId?._id || l.passId)?.toString();
              return lPassId && (lPassId === pass._id || lPassId === (pass as any).id);
            });

            const villaRaw = (pass as any).villaId;
            const villaBadge = typeof villaRaw === 'object' && villaRaw !== null
              ? (villaRaw?.unitNumber ? `Villa ${villaRaw.unitNumber}${villaRaw.blockOrBuilding ? ` - ${villaRaw.blockOrBuilding}` : ''}` : (villaRaw?.name || 'Community'))
              : ((pass as any).villaName || (pass as any).villaNumber || 'Community');

            const card = (
              <VisitorPassCard
                key={pass._id}
                pass={pass}
                isInside={isInside}
                villaBadge={villaBadge}
                onPress={(p) => {
                  setSelectedPass(p);
                  setDetailsModalOpen(true);
                }}
                onShowQR={(p) => {
                  setSelectedPass(p);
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
          visible={typeSheetOpen}
          onClose={() => setTypeSheetOpen(false)}
          allowedTypes={allowedPassTypes}
          passScope="communityPass"
          onSelectType={(type: PassTypeKey) => {
            setTypeSheetOpen(false);
            router.navigate({
              pathname: '/(resident)/visitor/admin/create-pass' as any,
              params: { type },
            });
          }}
        />

        {/* Admin Villa Filter Bottom Sheet (Multi-Select) */}
        <AdminVillaFilterSheet
          visible={villaSheetOpen}
          mode="multi"
          maxSelections={50}
          allowEmptyConfirm
          title={t('select_multiple_residents', 'Select Villas & Residents')}
          selectedDestinations={selectedFilterDestinations}
          onClose={() => setVillaSheetOpen(false)}
          onSelectVilla={() => {}}
          onConfirmMulti={(destinations) => {
            setSelectedFilterDestinations(destinations);
            setVillaSheetOpen(false);
          }}
        />

        {/* Pass Details Modal */}
        <VisitorPassDetailsModal
          visible={detailsModalOpen}
          pass={selectedPass}
          onClose={() => setDetailsModalOpen(false)}
          revokeReason="Revoked by community admin"
          onRevokePress={() => fetchPassesList(1)}
        />
      </View>
    </ScreenShell>
  );
}
