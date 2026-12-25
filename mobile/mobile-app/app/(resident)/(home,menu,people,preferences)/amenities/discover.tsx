import React, { useState, useMemo } from 'react';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SkeletonSearchCards } from '@/components/ui/Skeleton';
import { SearchFilterBar, SortOption } from '@/components/ui/SearchFilterBar';
import { PaginatedList } from '@/components/ui/PaginatedList';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { CalendarCheck } from 'lucide-react-native';
import Animated from 'react-native-reanimated';
import { EnterView, enter, sizes, useResponsive } from '@/lib/theme';

import { useResidentAmenities } from '@/src/features/amenities/hooks/useResidentAmenities';
import { ResidentAmenityDetailSheet } from '@/src/features/amenities/components/ResidentAmenityDetailSheet';
import { AmenityCatalogCard } from '@/src/features/amenities/components/AmenityCatalogCard';
import { AmenityFacility, AmenityArchetype } from '@/src/features/amenities/types/amenityDomain.types';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

const ARCHETYPE_FILTER_OPTIONS: SortOption[] = [
  { label: 'All Facilities', value: 'All' },
  { label: 'Shared Capacity', value: 'SHARED_CAPACITY' },
  { label: 'Exclusive Hourly', value: 'EXCLUSIVE_HOURLY' },
  { label: 'Event Space', value: 'EVENT_SPACE' },
  { label: 'Room Resource', value: 'ROOM_RESOURCE' },
  { label: 'Inventory & Tools', value: 'INVENTORY_TOOLS' },
];

import { useTranslation } from '@/src/utils/i18n';

export default function DiscoverAmenitiesScreen() {
  // Access check only. Every other hook lives in DiscoverAmenitiesScreenContent, so a permission change while the
  // screen is open swaps components instead of changing the hook order (which crashes React).
  const { user } = useAuth();
  const hasDiscoverAccess =
    isFeatureAllowedForUser({ id: 'amenities_discover', permission: 'amenities:discover' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_dashboard', permission: 'amenities:dashboard' }, user) ||
    isFeatureAllowedForUser({ id: 'amenities_master', permission: 'amenities:amenities' }, user);
  if (user && !hasDiscoverAccess) {
    if (isFeatureAllowedForUser({ id: 'amenities_scanner', permission: 'amenities:scanner' }, user)) {
      return <Redirect href={'/(resident)/amenities/scanner' as any} />;
    }
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return <DiscoverAmenitiesScreenContent />;
}

function DiscoverAmenitiesScreenContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { t, language } = useTranslation();

  // Guard: Users without discover/resident amenity permissions are redirected


  const {
    facilities,
    selectedFacility,
    resources,
    selectedArchetype,
    searchQuery,
    pagination,
    loading,
    error,
    setSelectedArchetype,
    setSearchQuery,
    selectFacility,
    handleLoadMore,
    handleRefresh,
    clearError,
  } = useResidentAmenities();

  const { gutter, gridGap, columns: pickColumns } = useResponsive();
  const columns = pickColumns({ phone: 1, tablet: 2, tabletLandscape: 3 });

  const [previewFacility, setPreviewFacility] = useState<AmenityFacility | null>(null);

  const stats = useMemo(() => {
    let activeCount = 0;
    let maintenanceCount = 0;

    facilities.forEach((f) => {
      if (f.status === 'ACTIVE') {
        activeCount++;
      } else if (f.status === 'MAINTENANCE') {
        maintenanceCount++;
      }
    });

    return {
      totalCount: pagination.totalRecords || facilities.length,
      activeCount,
      maintenanceCount,
    };
  }, [facilities, pagination.totalRecords]);

  const handleArchetypeChange = (value: string) => {
    if (value === 'All') {
      setSelectedArchetype(undefined);
    } else {
      setSelectedArchetype(value as AmenityArchetype);
    }
  };

  const handleCardPress = async (facility: AmenityFacility) => {
    setPreviewFacility(facility);
    const targetId = facility?._id || (facility as any)?.id;
    try {
      if (targetId) {
        await selectFacility(String(targetId));
      }
    } catch (e) {}
  };

  const navigateToBooking = (facilityId: string) => {
    setPreviewFacility(null);
    router.push({
      pathname: '/(resident)/amenities/booking/[id]' as any,
      params: { id: facilityId },
    });
  };

  const renderHeader = () => (
    <EnterView index={0} className="mb-3 gap-3">
      {/* Unified Search & Exact v2 Archetype Filter Bar */}

      {/* Discovery Quick Stats Bar */}
      {!loading && stats.totalCount > 0 ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Animated.View entering={enter.pop(0)} className="min-h-9 justify-center rounded-full bg-info-soft px-4">
            <Text className="text-xs font-semibold text-info">
              {stats.totalCount} {t('facilities', 'Facilities')}
            </Text>
          </Animated.View>
          <Animated.View entering={enter.pop(1)} className="min-h-9 justify-center rounded-full bg-success-soft px-4">
            <Text className="text-xs font-semibold text-success">
              {stats.activeCount} {t('available', 'Available')}
            </Text>
          </Animated.View>
          {stats.maintenanceCount > 0 ? (
            <Animated.View entering={enter.pop(2)} className="min-h-9 justify-center rounded-full bg-warning-soft px-4">
              <Text className="text-xs font-semibold text-warning">
                {stats.maintenanceCount} {t('maintenance', 'Maintenance')}
              </Text>
            </Animated.View>
          ) : null}
        </View>
      ) : null}
    </EnterView>
  );

  const renderAmenityCard = (item: AmenityFacility) => (
    <AmenityCatalogCard
      key={`${item._id}-${language}`}
      amenity={item}
      onPress={handleCardPress}
      onBookClick={navigateToBooking}
    />
  );

  // Tablets lay the same cards out in 2-3 columns: the first card of each row renders
  // the whole row, so the list data (and its pagination) stays untouched.
  const renderAmenityItem = (item: AmenityFacility, index: number) => {
    // Only the first screenful animates in; later (virtualised) rows render immediately.
    if (columns <= 1) {
      return index <= 8 ? (
        <Animated.View entering={enter.rise(index)}>{renderAmenityCard(item)}</Animated.View>
      ) : (
        renderAmenityCard(item)
      );
    }
    if (index % columns !== 0) return null;
    const row = facilities.slice(index, index + columns);
    const rowIndex = index / columns;
    return (
      <Animated.View
        entering={rowIndex <= 8 ? enter.rise(rowIndex) : undefined}
        className="flex-row"
        style={{ gap: gridGap }}
      >
        {row.map((facility) => (
          <View key={`${facility._id}-${language}`} className="min-w-0 flex-1">
            {renderAmenityCard(facility)}
          </View>
        ))}
        {Array.from({ length: columns - row.length }).map((_, spacerIndex) => (
          <View key={`spacer-${spacerIndex}`} className="flex-1" />
        ))}
      </Animated.View>
    );
  };

  return (
    <ScreenShell
      title={t('discover_amenities', 'Discover Amenities')}
      subtitle={t('discover_amenities_subtitle', 'Browse & reserve community facilities')}
      iconName="Search"
      loading={loading && facilities.length === 0}
      skeleton={<SkeletonSearchCards count={4} />}
      error={error?.message || null}
      onRetry={() => {
        clearError();
        handleRefresh();
      }}
      headerRight={
        <HeaderActionButton
          icon={CalendarCheck}
          label={t('my_bookings', 'My Bookings')}
          skipTranslate
          onPress={() => router.navigate('/(resident)/amenities/my-bookings' as any)}
        />
      }
    >
      <View className="flex-1 bg-background">
        {/* Catalog Paginated List */}
        <PaginatedList
          data={facilities}
          renderItem={renderAmenityItem}
          extraData={`${language}-${columns}`}
          keyExtractor={(item) => `${item._id}-${language}`}
          pagination={pagination}
          onLoadMore={handleLoadMore}
          onRefresh={handleRefresh}
          loading={loading}
          paginationSummary
          stickyHeader={
  <SearchFilterBar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={t('search_amenities_placeholder', 'Search facilities, gym, courts, tools...')}
            sortOptions={ARCHETYPE_FILTER_OPTIONS}
            currentSort={selectedArchetype || 'All'}
            onSortChange={handleArchetypeChange}
            className="px-0 py-0 border-0"
          />
          }
          ListHeaderComponent={renderHeader()}
          emptyIcon="Building2"
          emptyTitle={searchQuery ? t('no_matching_amenities', 'No Matching Amenities') : t('no_amenities_found', 'No Amenities Found')}
          emptySubtitle={
            searchQuery
              ? t('adjust_search_filter', 'Try adjusting your search query or filter category.')
              : t('no_facilities_registered', 'There are currently no community facilities registered in this community.')
          }
          contentContainerClassName="pt-2"
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: sizes.bottomNavClearance }}
        />
      </View>

      {/* Resident Amenity Specification & Detail Sheet */}
      <ResidentAmenityDetailSheet
        visible={!!previewFacility}
        onClose={() => setPreviewFacility(null)}
        amenity={selectedFacility || previewFacility}
        resources={resources}
        onBookClick={navigateToBooking}
      />
    </ScreenShell>
  );
}
