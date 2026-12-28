import React from 'react';
import { View, ScrollView } from 'react-native';
import { KPICard, type KPICardProps } from './KPICard';
import { Skeleton } from './Skeleton';
import { cn } from '../../lib/utils';
import { useResponsive } from '../../lib/theme/responsive';

export interface KPIDashboardStripProps {
  cards: KPICardProps[];
  loading?: boolean;
  layout?: 'auto' | 'grid2x2' | 'carousel' | 'row';
  className?: string;
  contentContainerClassName?: string;
  skeletonCount?: number;
}

export function KPIDashboardStrip({
  cards = [],
  loading = false,
  layout = 'auto',
  className,
  contentContainerClassName,
  skeletonCount,
}: KPIDashboardStripProps) {
  const { isTablet } = useResponsive();

  // Determine layout mode
  const effectiveLayout = React.useMemo(() => {
    if (layout !== 'auto') return layout;
    if (cards.length === 4) return 'grid2x2';
    if (cards.length === 2 || cards.length === 3 || (isTablet && cards.length <= 6)) return 'row';
    return 'carousel';
  }, [layout, cards.length, isTablet]);

  // Compact density when fitting 3 KPI cards side-by-side on a phone screen (Android & iOS).
  const isCompactThreeUp = effectiveLayout === 'row' && !isTablet && cards.length === 3;

  const count = skeletonCount || (effectiveLayout === 'grid2x2' ? 4 : effectiveLayout === 'row' ? 2 : Math.max(cards.length, 3));

  // Phones show the four-metric grid as 2 x 2; tablets have room for one row of four.
  const perRow = isTablet ? 4 : 2;
  const chunk = <T,>(items: T[]): T[][] => {
    const rows: T[][] = [];
    for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
    return rows;
  };

  // Skeleton Loading State
  if (loading) {
    if (effectiveLayout === 'grid2x2') {
      return (
        <View className={cn('gap-3', className)}>
          {chunk([0, 1, 2, 3]).map((row) => (
            <View key={row[0]} className="flex-row gap-3">
              {row.map((cell) => (
                <View key={cell} className="min-w-0 flex-1">
                  <Skeleton variant="kpi" className="h-[7.75rem] w-full rounded-2xl" />
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }

    if (effectiveLayout === 'row') {
      return (
        <View className={cn('flex-row', isCompactThreeUp ? 'gap-2' : 'gap-3', className)}>
          {Array.from({ length: count }).map((_, idx) => (
            <View key={idx} className="min-w-0 flex-1">
              <Skeleton
                variant="kpi"
                className={cn(
                  'w-full rounded-2xl',
                  isCompactThreeUp ? 'h-[7.25rem]' : 'h-[7.75rem]'
                )}
              />
            </View>
          ))}
        </View>
      );
    }

    // Carousel skeleton
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className={cn('w-full', className)}
        contentContainerClassName={cn('flex-row gap-3', contentContainerClassName)}
      >
        {Array.from({ length: count }).map((_, idx) => (
          <View key={idx} className="w-[9.375rem]">
            <Skeleton variant="kpi" className="h-[7.75rem] w-full rounded-2xl" />
          </View>
        ))}
      </ScrollView>
    );
  }

  // 1. Grid layout (up to 4 metrics: 2 x 2 on phones, one row on tablets)
  if (effectiveLayout === 'grid2x2') {
    return (
      <View className={cn('gap-3', className)}>
        {chunk(cards.slice(0, 4)).map((row, rowIdx) => (
          <View key={rowIdx} className="flex-row gap-3">
            {row.map((card, idx) => (
              <View key={card.title || `${rowIdx}-${idx}`} className="min-w-0 flex-1">
                <KPICard {...card} className={cn('w-full min-w-0', card.className)} />
              </View>
            ))}
            {row.length % 2 === 1 && !isTablet && <View className="min-w-0 flex-1" />}
          </View>
        ))}
      </View>
    );
  }

  // 2. Balanced Row Layout (for 2 or 3 metrics on phones, up to 6 on tablets)
  if (effectiveLayout === 'row') {
    return (
      <View className={cn('flex-row', isCompactThreeUp ? 'gap-2' : 'gap-3', className)}>
        {cards.map((card, idx) => (
          <View key={card.title || idx} className="min-w-0 flex-1">
            <KPICard
              {...card}
              compact={card.compact ?? isCompactThreeUp}
              className={cn('w-full min-w-0', card.className)}
            />
          </View>
        ))}
      </View>
    );
  }

  // 3. Horizontal Scrollable Carousel Layout (for 3+ metrics)
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Pad the scroll content so the cards' soft shadows aren't clipped, and pull the
      // ScrollView out by the same amount so the layout doesn't move.
      className={cn('-mx-1 -my-3 w-full', className)}
      contentContainerClassName={cn('flex-row gap-3 px-1 py-3', contentContainerClassName)}
    >
      {cards.map((card, idx) => (
        <View key={card.title || idx} className="w-[9.375rem]">
          <KPICard {...card} className={cn('w-full', card.className)} />
        </View>
      ))}
    </ScrollView>
  );
}

export default KPIDashboardStrip;
