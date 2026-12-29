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
import { RefreshControl, View, StyleSheet, StyleProp, ViewStyle, Platform } from 'react-native';
import { FlashList, type FlashListProps, type FlashListRef } from '@shopify/flash-list';
import { cssInterop } from 'nativewind';

import { useBottomNavScroll } from '../navigation/BottomNavScrollContext';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';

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
  /**
   * A band pinned directly above the list, outside the scroll. Put the search
   * and filter controls here: in `ListHeaderComponent` they scroll away with
   * the first rows, so on a long list there is no way to search without
   * scrolling back to the top.
   */
  stickyHeader?: React.ReactNode;
  ListEmptyComponent?: React.ReactNode;
  keyExtractor?: (item: T, index: number) => string;
  contentContainerClassName?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onScroll?: (event: any) => void;
  extraData?: any;
  paginationSummary?: boolean;
  /** Cells per row. Defaults to 1 on phones, 2 on tablets and 3 on wide tablets. */
  numColumns?: number;
  /**
   * The placeholder shown while the first page is loading and there is nothing
   * to show yet. Pass the preset from `components/ui/Skeleton` that matches this
   * list's rows (e.g. `<SkeletonCardList />` for card rows); omitted, compact
   * avatar rows are used.
   */
  skeleton?: React.ReactNode;
}

/**
 * FlashList recycles rows and lays them out absolutely, so a `gap` on the content
 * container no longer spaces the rows. Resolve the NativeWind class into a style,
 * then turn its row gap into a separator so every screen keeps its spacing.
 */
type RecyclingListProps = FlashListProps<any> & {
  contentContainerClassName?: string;
  listRef?: React.Ref<FlashListRef<any>>;
};

function RecyclingList({ contentContainerStyle, listRef, ...rest }: RecyclingListProps) {
  const { containerStyle, rowGap } = React.useMemo(() => {
    // On web, class names arrive as `$$css` objects that must stay separate from plain style values:
    // flattening both into one object makes react-native-web read the numbers as class names.
    const plain = [contentContainerStyle as any].flat(Infinity).filter((s) => s && !s.$$css);
    const flat = (StyleSheet.flatten(plain as StyleProp<ViewStyle>) || {}) as ViewStyle;
    const gap = Number(flat.rowGap ?? flat.gap ?? 0) || 0;
    return { containerStyle: Platform.OS === 'web' ? contentContainerStyle : flat, rowGap: gap };
  }, [contentContainerStyle]);

  const Separator = React.useMemo(
    () => (rowGap > 0 ? () => <View style={{ height: rowGap }} /> : undefined),
    [rowGap],
  );

  return (
    <FlashList
      ref={listRef}
      {...rest}
      contentContainerStyle={contentContainerStyle}
      ItemSeparatorComponent={Separator}
    />
  );
}

cssInterop(RecyclingList, { contentContainerClassName: 'contentContainerStyle' });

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
  stickyHeader,
  ListEmptyComponent,
  keyExtractor,
  contentContainerClassName,
  contentContainerStyle,
  onScroll: onScrollProp,
  extraData: extraDataProp,
  paginationSummary = false,
  numColumns: requestedColumns,
  skeleton,
}: PaginatedListProps<T>) {
  const { language, t } = useTranslation();
  const { colors } = useTheme();
  const { isTablet, width, gutter } = useResponsive();
  const numColumns = requestedColumns ?? (!isTablet ? 1 : width >= 1200 ? 3 : 2);
  // Grid cells and the header share this inset so their edges stay aligned.
  const cellPadding = numColumns > 1 ? 6 : 0;
  const { handleScroll, registerScrollRef } = useBottomNavScroll();
  const listRef = React.useRef<FlashListRef<T>>(null);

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
        tintColor={colors.primary}
        colors={[colors.primary]}
        progressBackgroundColor={colors.card}
      />
    ),
    [refreshing, onRefresh, colors.primary, colors.card],
  );

  const renderFooter = () => {
    if (data.length > 0 && (paginationSummary || (loading && currentPage < totalPages))) {
      return (
        <View className="items-center justify-center py-4">
          {loading && currentPage < totalPages ? (
            <AppLoader variant="inline" />
          ) : null}
          {paginationSummary ? (
            <Text className="mt-2 text-2xs font-medium text-muted-foreground">
              {currentPage < totalPages
                ? t('list_showing_of', 'Showing {shown} of {total}', {
                    shown: Math.min(data.length, totalRecords),
                    total: totalRecords,
                  })
                : totalRecords === 1
                  ? t('list_one_record', '1 record shown')
                  : t('list_all_records', '{total} records shown', { total: totalRecords })}
            </Text>
          ) : null}
        </View>
      );
    }
    return null;
  };

  const renderEmptyOrSkeleton = () => {
    if (loading && data.length === 0) {
      // A preset passed in from the screen brings its own gutter; the fallback
      // is a bare block, so it still needs one.
      return skeleton ? (
        <View className="flex-1">{skeleton}</View>
      ) : (
        <View className="flex-1 p-4">
          <Skeleton variant="listItem" count={5} />
        </View>
      );
    }

    if (!loading && data.length === 0) {
      // Empty while offline almost always means the load failed, not that there is nothing to show
      if (connectionIssue) {
        return (
          <View className="min-h-[300px] flex-1 items-center justify-center p-6">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-warning-soft">
              <Icon as={CloudOff} size={28} className="text-warning" />
            </View>
            <Text className="mt-4 text-center text-lg font-bold tracking-tight text-foreground">
              Can't load right now
            </Text>
            <Text className="mt-2 max-w-[320px] text-center text-sm font-medium text-muted-foreground">
              Your information is safe. Reconnect and pull down to refresh.
            </Text>
          </View>
        );
      }
      const IconComponent = getEmptyIconComponent(emptyIcon);
      return (
        <View className="min-h-[300px] flex-1 items-center justify-center p-6">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Icon as={IconComponent} size={28} className="text-primary" />
          </View>
          <Text className="mt-4 text-center text-lg font-bold tracking-tight text-foreground">
            {emptyTitle}
          </Text>
          {emptySubtitle ? (
            <Text className="mt-2 max-w-[320px] text-center text-sm font-medium text-muted-foreground">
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

  const renderItem = React.useCallback(
    ({ item, index }: { item: T; index: number }) =>
      (cellPadding
        ? <View style={{ paddingHorizontal: cellPadding }}>{renderItemProp(item, index)}</View>
        : renderItemProp(item, index)) as React.ReactElement | null,
    [renderItemProp, cellPadding],
  );

  const list = (
    <RecyclingList
      listRef={listRef}
      style={{ flex: 1, minHeight: 0 }}
      data={data}
      numColumns={numColumns}
      // FlashList cannot change column count in place (rotation, window resize).
      key={numColumns}
      extraData={extraDataProp !== undefined ? extraDataProp : language}
      // FlashList recycles row views instead of mounting new ones, which keeps
      // long lists smooth and lets screens open without rendering every row.
      drawDistance={400}
      renderItem={renderItem}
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
      ListHeaderComponent={
        (cellPadding && ListHeaderComponent
          ? <View style={{ paddingHorizontal: cellPadding }}>{ListHeaderComponent}</View>
          : ListHeaderComponent) as React.ReactElement | undefined
      }
      ListFooterComponent={renderFooter}
      ListEmptyComponent={
        (ListEmptyComponent !== undefined
          ? (ListEmptyComponent as React.ReactElement | undefined)
          : renderEmptyOrSkeleton()) ?? undefined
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

  if (!stickyHeader) return list;

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      {/* The band sits outside the scroll, so it carries the screen gutter
          itself — the list's contentContainerStyle no longer reaches it. */}
      <View style={{ paddingHorizontal: gutter }} className="pb-2 pt-3">
        {stickyHeader}
      </View>
      {list}
    </View>
  );
}

export default PaginatedList;
