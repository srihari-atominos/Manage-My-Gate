import { Icon } from './icon';
import { Skeleton } from './Skeleton';
import { AppLoader } from './AppLoader';
import { Text } from './text';
import { Button } from './button';
import { cn } from '../../lib/utils';
import { CloudOff, Inbox, type LucideIcon } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { useIsNetworkBannerVisible, useReconnectEffect } from '../../src/features/network/NetworkRecoveryProvider';
import * as React from 'react';
import { FlatList, RefreshControl, View, StyleProp, ViewStyle, Platform } from 'react-native';

import { useBottomNavScroll } from '../navigation/BottomNavScrollContext';
import { useTranslation } from '../../src/utils/i18n';

export interface PaginatedListProps<T> {
  data: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  pagination: { currentPage: number; totalPages: number; totalRecords: number; limit: number };
  onLoadMore: () => void;
  onRefresh: () => void;
  loading: boolean;
  refreshing?: boolean;
  emptyIcon?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  /** Optional next step shown under the empty message, e.g. "Browse amenities". */
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  ListHeaderComponent?: React.ReactNode;
  ListEmptyComponent?: React.ReactNode;
  keyExtractor?: (item: T, index: number) => string;
  contentContainerClassName?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onScroll?: (event: any) => void;
  extraData?: any;
  paginationSummary?: boolean;
}

const getEmptyIconComponent = (iconName?: string): LucideIcon => {
  if (iconName) {
    const resolved = getLucideIcon(iconName);
    if (resolved) return resolved;
  }
  return Inbox;
};

export function PaginatedList<T>({
  data,
  renderItem: renderItemProp,
  pagination,
  onLoadMore,
  onRefresh,
  loading,
  refreshing = false,
  emptyIcon,
  emptyTitle = 'Nothing here yet',
  emptySubtitle = '',
  emptyActionLabel,
  onEmptyAction,
  ListHeaderComponent,
  ListEmptyComponent,
  keyExtractor,
  contentContainerClassName,
  contentContainerStyle,
  onScroll: onScrollProp,
  extraData: extraDataProp,
  paginationSummary = false,
}: PaginatedListProps<T>) {
  const { language } = useTranslation();
  const { handleScroll, registerScrollRef } = useBottomNavScroll();
  const listRef = React.useRef<FlatList<T>>(null);

  React.useEffect(() => {
    if (typeof registerScrollRef === 'function') {
      return registerScrollRef(listRef);
    }
  }, [registerScrollRef]);

  const onEndReachedCalledDuringMomentum = React.useRef(false);
  const connectionIssue = useIsNetworkBannerVisible();
  // Reload automatically once the connection is back so stale or empty lists recover on their own
  useReconnectEffect(() => onRefresh?.());

  const currentPage = pagination?.currentPage ?? (pagination as any)?.page ?? 1;
  const totalPages = pagination?.totalPages ?? 1;
  const totalRecords = pagination?.totalRecords ?? data.length;

  React.useEffect(() => {
    onEndReachedCalledDuringMomentum.current = false;
  }, [loading, data.length, currentPage]);

  const handleEndReached = () => {
    if (
      !onEndReachedCalledDuringMomentum.current &&
      !loading &&
      !refreshing &&
      currentPage < totalPages
    ) {
      onEndReachedCalledDuringMomentum.current = true;
      onLoadMore();
    }
  };

  const handleMomentumScrollBegin = () => {
    onEndReachedCalledDuringMomentum.current = false;
  };

  const handleScrollBeginDrag = () => {
    onEndReachedCalledDuringMomentum.current = false;
  };

  const onScroll = React.useCallback(
    (event: any) => {
      handleScroll(event);
      onScrollProp?.(event);
    },
    [handleScroll, onScrollProp],
  );

  const defaultKeyExtractor = (item: T, index: number): string => {
    if (item && typeof item === 'object') {
      const itemRecord = item as Record<string, any>;
      const rawKey = itemRecord._id ?? itemRecord.id ?? itemRecord.bookingId ?? itemRecord.key;
      if (rawKey != null) {
        const keyStr = typeof rawKey === 'object' ? JSON.stringify(rawKey) : String(rawKey);
        return `${keyStr}-${index}`;
      }
    }
    return String(index);
  };

  const refreshControl = React.useMemo(
    () => (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        tintColor="#FF7A3D"
        colors={['#FF7A3D']}
      />
    ),
    [refreshing, onRefresh],
  );

  const renderFooter = () => {
    if (data.length > 0 && (paginationSummary || (loading && currentPage < totalPages))) {
      return (
        <View className="py-4 items-center justify-center">
          {loading && currentPage < totalPages ? (
            <AppLoader variant="inline" />
          ) : null}
          {paginationSummary ? (
            <Text className="mt-2 text-xs font-medium text-muted-foreground">
              {currentPage < totalPages
                ? `Showing ${Math.min(data.length, totalRecords)} of ${totalRecords}`
                : `${totalRecords} record${totalRecords === 1 ? '' : 's'} shown`}
            </Text>
          ) : null}
        </View>
      );
    }
    return null;
  };

  const renderEmptyOrSkeleton = () => {
    if (loading && data.length === 0) {
      return (
        <View className="p-4 flex-1 justify-center">
          <Skeleton variant="listItem" count={5} />
        </View>
      );
    }

    if (!loading && data.length === 0) {
      // Empty while offline almost always means the load failed, not that there is nothing to show
      if (connectionIssue) {
        return (
          <View className="flex-1 justify-center items-center p-6 min-h-[300px]">
            <Icon as={CloudOff} size={48} className="text-primary/70" />
            <Text className="text-center mt-4 text-foreground font-sans font-bold text-[18px]">
              Can't load right now
            </Text>
            <Text variant="muted" className="text-center mt-2 text-muted-foreground font-sans text-[14px]">
              Your information is safe. Reconnect and pull down to refresh.
            </Text>
          </View>
        );
      }
      const IconComponent = getEmptyIconComponent(emptyIcon);
      return (
        <View className="flex-1 justify-center items-center p-6 min-h-[300px]">
          <Icon as={IconComponent} size={48} className="text-muted-foreground/60" />
          <Text className="text-center mt-4 text-muted-foreground font-sans font-bold text-[18px]">
            {emptyTitle}
          </Text>
          {emptySubtitle ? (
            <Text variant="muted" className="text-center mt-2 text-muted-foreground font-sans text-[14px]">
              {emptySubtitle}
            </Text>
          ) : null}
          {emptyActionLabel && onEmptyAction ? (
            <Button onPress={onEmptyAction} className="mt-5 px-6 rounded-2xl">
              <Text className="font-bold text-primary-foreground">{emptyActionLabel}</Text>
            </Button>
          ) : null}
        </View>
      );
    }

    return null;
  };

  return (
    <FlatList
      ref={listRef}
      className="flex-1"
      style={{ flex: 1 }}
      data={data}
      extraData={extraDataProp !== undefined ? extraDataProp : language}
      
      // --- PERFORMANCE OPTIMIZATION PROPS ---
      initialNumToRender={8}
      maxToRenderPerBatch={6}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'} // iOS can leave blank cells; web breaks layout
      updateCellsBatchingPeriod={50}
      // ---------------------------------------
      
      renderItem={({ item, index }) => renderItemProp(item, index) as React.ReactElement | null}
      keyExtractor={keyExtractor || defaultKeyExtractor}
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.4}
      onMomentumScrollBegin={handleMomentumScrollBegin}
      onScrollBeginDrag={handleScrollBeginDrag}
      onScroll={onScroll}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      scrollEventThrottle={32}
      alwaysBounceVertical={true}
      bounces={true}
      overScrollMode="always"
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled={true}
      refreshControl={refreshControl}
      ListHeaderComponent={ListHeaderComponent as React.ReactElement | undefined}
      ListFooterComponent={renderFooter}
      ListEmptyComponent={
        ((ListEmptyComponent !== undefined
          ? ListEmptyComponent
          : renderEmptyOrSkeleton()) ?? undefined) as React.ReactElement | undefined
      }
      contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
      contentContainerClassName={cn(
        // A screen-supplied empty state belongs below its header/search controls.
        // Only vertically centre the built-in generic empty state.
        data.length === 0 && ListEmptyComponent === undefined && 'justify-center',
        contentContainerClassName
      )}
    />
  );
}

export default PaginatedList;
