import * as React from 'react';
import { View } from 'react-native';
import type { KPICardProps } from './KPICard';
import { KPIDashboardStrip } from './KPIDashboardStrip';
import { cn } from '../../lib/utils';

export interface KPIRowProps {
  cards: KPICardProps[];
  loading?: boolean;
  /** Kept for callers; every layout is now the one stat strip. */
  layout?: 'scroll' | 'grid';
  className?: string;
  skeletonCount?: number;
}

/** `KPIDashboardStrip` with the screen gutter built in. Pass `px-0` inside a padded parent. */
export function KPIRow({ cards = [], loading = false, className, skeletonCount = 3 }: KPIRowProps) {
  return (
    <View className={cn('w-full px-4', className)}>
      <KPIDashboardStrip cards={cards} loading={loading} skeletonCount={skeletonCount} />
    </View>
  );
}

export default KPIRow;
