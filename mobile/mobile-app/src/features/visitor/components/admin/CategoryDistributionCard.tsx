import { Icon } from '@/components/ui/icon';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { CategoryBarChart } from '@/components/analytics/CategoryBarChart';
import { Layers } from 'lucide-react-native';
import { cn } from '@/lib/utils';

export interface CategoryItem {
  category: string;
  count: number;
}

export interface CategoryDistributionCardProps {
  categories?: CategoryItem[] | Record<string, number>;
  className?: string;
}

export const CategoryDistributionCard: React.FC<CategoryDistributionCardProps> = ({
  categories,
  className,
}) => {
  // Normalize input data
  const normalizedList: CategoryItem[] = useMemo(() => {
    if (!categories) return [];
    if (Array.isArray(categories)) {
      return categories.map((item) => ({
        category: item.category || 'Other',
        count: typeof item.count === 'number' ? item.count : Number(item.count) || 0,
      }));
    }
    return Object.entries(categories).map(([category, count]) => ({
      category,
      count: typeof count === 'number' ? count : Number(count) || 0,
    }));
  }, [categories]);

  const totalPasses = useMemo(() => {
    return normalizedList.reduce((acc, curr) => acc + curr.count, 0);
  }, [normalizedList]);

  return (
    <View className={cn('gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs', className)}>
      {/* Header */}
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 min-w-0 flex-row items-center gap-3">
          <View className="h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Icon as={Layers} size={18} className="text-primary" />
          </View>
          <Text className="flex-1 text-base font-bold tracking-tight text-foreground" numberOfLines={2}>
            Pass Type Distribution
          </Text>
        </View>

        <View className="shrink-0 rounded-full bg-muted px-3 py-1">
          <Text className="text-2xs font-bold text-muted-foreground">
            {totalPasses} Total Passes
          </Text>
        </View>
      </View>

      {/* Visual Bar Chart */}
      <CategoryBarChart categories={normalizedList} containerHeight={100} />

      <View className="h-px bg-border" />

      {/* Itemized Category Breakdown List */}
      <View className="gap-3">
        {normalizedList.length === 0 ? (
          <View className="items-center py-2">
            <Text className="text-xs font-medium text-muted-foreground">No pass distribution records</Text>
          </View>
        ) : (
          normalizedList.map((item) => {
            const percentage = totalPasses > 0 ? Math.round((item.count / totalPasses) * 100) : 0;
            return (
              <View key={item.category} className="gap-2">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 min-w-0 text-xs font-semibold text-foreground" numberOfLines={1}>
                    {item.category}
                  </Text>
                  <Text className="text-xs font-bold text-foreground">
                    {item.count} <Text className="text-2xs font-medium text-muted-foreground">({percentage}%)</Text>
                  </Text>
                </View>

                {/* Progress bar line */}
                <View className="h-2 w-full overflow-hidden rounded-full bg-sunken">
                  <View
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, Math.max(4, percentage))}%` }}
                  />
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
};

export default CategoryDistributionCard;
