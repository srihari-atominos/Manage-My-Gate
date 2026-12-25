import * as React from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './text';
import { getLucideIcon } from './iconRegistry';
import { cn } from '../../lib/utils';
import { useResponsive } from '../../lib/theme/responsive';
import { useTheme } from '../../lib/theme/useTheme';

export interface StatStripItem {
  /** Already-resolved label; `Text` translates it for display. */
  label: string;
  value: string | number;
  iconName?: string;
  /** Icon colour. Defaults to the readable brand ink. */
  iconColor?: string;
  caption?: string;
  /** Colour of the caption when it carries a state ("Needs action"). */
  captionColor?: string;
  onPress?: () => void;
  testID?: string;
}

export interface StatStripProps {
  items: StatStripItem[];
  /** Cells per row. By default: up to three share one row, four make 2 x 2. */
  columns?: number;
  className?: string;
}

/**
 * Figures on the page itself, divided by hairlines: not a row of cards.
 *
 * The number is the first line of every cell and the label the second, so
 * numbers share a baseline across the row even when one label wraps. All
 * figures stay visible; nothing is parked off the right edge in a carousel.
 */
export function StatStrip({ items, columns, className }: StatStripProps) {
  const { isTablet } = useResponsive();
  const { colors } = useTheme();
  if (items.length === 0) return null;

  const perRow =
    columns ??
    (items.length <= 3 ? items.length : isTablet ? Math.min(items.length, 6) : items.length === 4 ? 2 : 3);
  const rows: StatStripItem[][] = [];
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));

  return (
    <View className={cn('w-full border-y border-border', className)}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} className={cn('flex-row', rowIndex > 0 && 'border-t border-border')}>
          {row.map((item, index) => {
            const StatIcon = item.iconName ? getLucideIcon(item.iconName) : null;
            const cellClass = cn('min-w-0 flex-1 gap-0.5 px-3 py-3.5', index > 0 && 'border-s border-border');
            const body = (
              <>
                <View className="flex-row items-center gap-2">
                  <Text
                    skipTranslate
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                    className="min-w-0 flex-1 text-2xl font-extrabold tracking-tight text-foreground"
                  >
                    {item.value}
                  </Text>
                  {StatIcon ? (
                    <StatIcon size={18} color={item.iconColor ?? colors.primaryInk} strokeWidth={2.25} />
                  ) : null}
                </View>
                <Text numberOfLines={2} className="text-xs font-semibold leading-4 text-foreground">
                  {item.label}
                </Text>
                {item.caption ? (
                  <Text
                    numberOfLines={2}
                    className="text-2xs font-medium text-muted-foreground"
                    style={item.captionColor ? { color: item.captionColor } : undefined}
                  >
                    {item.caption}
                  </Text>
                ) : null}
              </>
            );

            return item.onPress ? (
              <Pressable
                key={`${item.label}-${index}`}
                onPress={item.onPress}
                testID={item.testID}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}: ${item.value}`}
                className={cn(cellClass, 'active:bg-muted')}
              >
                {body}
              </Pressable>
            ) : (
              <View key={`${item.label}-${index}`} testID={item.testID} className={cellClass}>
                {body}
              </View>
            );
          })}
          {/* Keep a short last row on the same column grid. */}
          {rows.length > 1 && row.length < perRow
            ? Array.from({ length: perRow - row.length }).map((_, i) => <View key={`pad-${i}`} className="flex-1" />)
            : null}
        </View>
      ))}
    </View>
  );
}

export default StatStrip;
