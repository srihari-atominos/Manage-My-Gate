import { Platform } from 'react-native';
import React, { memo } from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import { cn } from '../../lib/utils';
import { EmptyState } from '../feedback/EmptyState';
import { LayoutGrid } from 'lucide-react-native';

export interface GridColumn<T> {
  key: string;
  header: string;
  flex?: number;
  width?: number;
  render?: (item: T, index: number) => React.ReactNode;
}

export interface OptimizedDataGridProps<T> {
  data: T[];
  columns: GridColumn<T>[];
  keyExtractor: (item: T, index: number) => string;
  onRefresh?: () => void;
  refreshing?: boolean;
  onEndReached?: () => void;
  emptyMessage?: string;
  className?: string;
  scrollEnabled?: boolean;
}

const OptimizedDataGridComponent = <T extends any>({
  data,
  columns,
  keyExtractor,
  onRefresh,
  refreshing = false,
  onEndReached,
  emptyMessage = 'No data available',
  className,
  scrollEnabled = true,
}: OptimizedDataGridProps<T>) => {
  const { colors } = useTheme();
  const renderHeader = () => (
    <View className="flex-row border-b border-border bg-muted px-4 py-3">
      {columns.map((col) => (
        <View
          key={col.key}
          style={{ flex: col.flex || (col.width ? undefined : 1), width: col.width }}
        >
          <Text skipTranslate numberOfLines={1} className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            {col.header}
          </Text>
        </View>
      ))}
    </View>
  );

  const renderItem = ({ item, index }: { item: T; index: number }) => (
    <View key={keyExtractor(item, index)} className="min-h-touch flex-row items-center border-b border-border/60 px-4 py-3">
      {columns.map((col) => (
        <View
          key={col.key}
          style={{ flex: col.flex || (col.width ? undefined : 1), width: col.width }}
        >
          {col.render ? (
            col.render(item, index)
          ) : (
            <Text
              skipTranslate
              className="text-sm font-medium text-foreground"
              numberOfLines={1}
            >
              {String((item as any)[col.key] || '')}
            </Text>
          )}
        </View>
      ))}
    </View>
  );

  if (!scrollEnabled) {
    return (
      <View className={cn('rounded-2xl overflow-hidden border border-border/60 bg-card shadow-xs', className)}>
        {renderHeader()}
        {data.length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            title="No records"
            description={emptyMessage}
          />
        ) : (
          data.map((item, index) => renderItem({ item, index }))
        )}
      </View>
    );
  }

  return (
    <View className={cn('flex-1 rounded-2xl overflow-hidden border border-border/60 bg-card shadow-xs', className)}>
      {renderHeader()}
      <FlatList
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        scrollEnabled={scrollEnabled}
        nestedScrollEnabled={true}
        ListEmptyComponent={
          <EmptyState
            icon={LayoutGrid}
            title="No records"
            description={emptyMessage}
          />
        }
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        removeClippedSubviews={Platform.OS !== 'web'}
        maxToRenderPerBatch={15}
        initialNumToRender={10}
        windowSize={5}
      />
    </View>
  );
};

export const OptimizedDataGrid = memo(OptimizedDataGridComponent) as typeof OptimizedDataGridComponent;
