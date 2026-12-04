import * as React from 'react';
import { View, type ViewProps } from 'react-native';
import { cn } from '../../lib/utils';
import { useResponsive, type ColumnSpec } from '../../lib/theme/responsive';

export interface AdaptiveGridProps extends ViewProps {
  /**
   * Columns per layout. Default: 1 on phones, 2 on tablets, 3 on tablets in landscape.
   * Pass a number for a fixed count.
   */
  columns?: number | ColumnSpec;
  /** Gap between cells in pt. Defaults to the responsive grid gap (12 phone / 16 tablet). */
  gap?: number;
  className?: string;
  children?: React.ReactNode;
}

const DEFAULT_COLUMNS: ColumnSpec = { phone: 1, tablet: 2, tabletLandscape: 3 };

/**
 * Grid that re-flows its children by screen size and orientation.
 *
 *   <AdaptiveGrid columns={{ phone: 2, tablet: 3, tabletLandscape: 4 }}>
 *     {stats.map((s) => <StatCard key={s.id} {...s} />)}
 *   </AdaptiveGrid>
 *
 * Children are given equal-width cells; an incomplete last row keeps the same
 * cell width (cards do not stretch).
 */
export function AdaptiveGrid({ columns = DEFAULT_COLUMNS, gap, className, style, children, ...props }: AdaptiveGridProps) {
  const responsive = useResponsive();
  const count = Math.max(1, typeof columns === 'number' ? columns : responsive.columns(columns));
  const cellGap = gap ?? responsive.gridGap;
  const items = React.Children.toArray(children).filter(Boolean);

  if (count === 1) {
    return (
      <View className={cn('w-full', className)} style={[{ gap: cellGap }, style]} {...props}>
        {items}
      </View>
    );
  }

  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += count) rows.push(items.slice(i, i + count));

  return (
    <View className={cn('w-full', className)} style={[{ gap: cellGap }, style]} {...props}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} className="flex-row" style={{ gap: cellGap }}>
          {row.map((child, index) => (
            <View key={(child as any)?.key ?? index} className="flex-1 min-w-0">
              {child}
            </View>
          ))}
          {/* Spacers keep cells in a short last row the same width as the rows above. */}
          {Array.from({ length: count - row.length }).map((_, index) => (
            <View key={`spacer-${index}`} className="flex-1" />
          ))}
        </View>
      ))}
    </View>
  );
}

export default AdaptiveGrid;
