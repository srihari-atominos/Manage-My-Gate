import * as React from 'react';
import { View } from 'react-native';
import { cn } from '../../lib/utils';
import { AppLoader } from '../ui/AppLoader';
import { Skeleton } from '../ui/Skeleton';

export interface LoadingStateProps {
  /**
   * skeleton: placeholder rows shaped like the content (preferred for lists and cards).
   * spinner: centred loader with an optional label (for actions and unknown layouts).
   */
  variant?: 'skeleton' | 'spinner';
  /** Number of skeleton rows. */
  count?: number;
  /** Skeleton shape. */
  shape?: React.ComponentProps<typeof Skeleton>['variant'];
  label?: string;
  /** Fill the available height and centre (spinner only). */
  fill?: boolean;
  className?: string;
}

/**
 * Standard loading state. Use this instead of ad-hoc ActivityIndicators so
 * loading looks and animates the same on every screen.
 */
export function LoadingState({
  variant = 'skeleton',
  count = 4,
  shape = 'listItem',
  label,
  fill = false,
  className,
}: LoadingStateProps) {
  if (variant === 'spinner') {
    return (
      <View className={cn('items-center justify-center py-10', fill && 'flex-1', className)}>
        <AppLoader variant="block" label={label} />
      </View>
    );
  }
  return (
    <View
      className={cn('w-full', className)}
      accessibilityRole="progressbar"
      accessibilityLabel={label || 'Loading'}
    >
      <Skeleton variant={shape} count={count} />
    </View>
  );
}

export default LoadingState;
