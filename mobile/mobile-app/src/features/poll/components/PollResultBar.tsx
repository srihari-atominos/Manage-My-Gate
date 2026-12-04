import React, { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { timing } from '@/lib/theme';

export interface PollResultBarProps {
  /** Share of votes, 0 to 100. Values outside the range are clamped. */
  percentage: number;
  /** Classes for the fill (colour, radius, positioning). */
  className?: string;
}

/**
 * Animated fill for poll results. Grows from the leading edge to `percentage`
 * of its parent's width, and re-animates when the share changes.
 * `timing()` honours the system Reduce Motion setting (the fill then jumps to
 * its final width).
 */
export function PollResultBar({ percentage, className }: PollResultBarProps) {
  const target = Math.min(100, Math.max(0, Number(percentage) || 0));
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(target, timing());
  }, [progress, target]);

  const animatedStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));

  return <Animated.View pointerEvents="none" className={className} style={animatedStyle} />;
}

export default PollResultBar;
