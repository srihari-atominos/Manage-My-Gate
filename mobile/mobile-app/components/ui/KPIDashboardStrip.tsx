import React from 'react';
import { View } from 'react-native';
import type { KPICardProps } from './KPICard';
import { Skeleton } from './Skeleton';
import { StatStrip, type StatStripItem } from './StatStrip';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import type { ThemePalette } from '../../lib/theme/tokens';

export interface KPIDashboardStripProps {
  cards: KPICardProps[];
  loading?: boolean;
  /** Kept for callers. `grid2x2` forces two per row on phones; the rest size themselves. */
  layout?: 'auto' | 'grid2x2' | 'carousel' | 'row';
  className?: string;
  skeletonCount?: number;
}

/** The variant colours only the glyph; the figure itself is always plain ink. */
const variantColor = (variant: KPICardProps['variant'], colors: ThemePalette): string => {
  switch (variant) {
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'destructive':
      return colors.danger;
    case 'info':
      return colors.info;
    case 'muted':
    case 'secondary':
      return colors.mutedForeground;
    default:
      return colors.primaryInk;
  }
};

export const toStatItem = (card: KPICardProps, colors: ThemePalette): StatStripItem => {
  const positive = card.trend?.tone ? card.trend.tone === 'positive' : card.trend?.direction === 'up';
  return {
    label: card.title,
    value: card.value,
    iconName: card.iconName,
    iconColor: variantColor(card.variant, colors),
    caption: card.trend?.value ?? card.subtitle,
    captionColor: card.trend ? (positive ? colors.success : colors.danger) : undefined,
    onPress: card.onPress,
  };
};

export function KPIDashboardStrip({
  cards = [],
  loading = false,
  layout = 'auto',
  className,
  skeletonCount,
}: KPIDashboardStripProps) {
  const { colors } = useTheme();

  if (loading) {
    const count = skeletonCount || cards.length || (layout === 'grid2x2' ? 4 : 3);
    const perRow = count === 4 ? 2 : Math.min(count, 3);
    return (
      <View className={cn('w-full gap-3', className)}>
        {Array.from({ length: Math.ceil(count / perRow) }).map((_, row) => (
          <View key={row} className="flex-row gap-3">
            {Array.from({ length: perRow }).map((__, cell) => (
              <View key={cell} className="min-w-0 flex-1">
                <Skeleton variant="kpi" className="h-20 w-full rounded-2xl" />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return <StatStrip items={cards.map((card) => toStatItem(card, colors))} className={className} />;
}

export default KPIDashboardStrip;
