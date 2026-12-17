import React, { useEffect } from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useBottomNavCompact } from './BottomNavScrollContext';

/**
 * 0 while the page header shows, 1 while it is tucked away. Follows the same scroll signal as the
 * bottom bar: scrolling down hides, any scroll up (or reaching the top) shows again.
 */
export function useHeaderCollapse(enabled: boolean = true) {
  const compact = useBottomNavCompact();
  const progress = useSharedValue(0);
  const hidden = enabled && compact;
  useEffect(() => {
    progress.value = withTiming(hidden ? 1 : 0, {
      duration: hidden ? 200 : 180,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [hidden, progress]);
  return progress;
}

export interface CollapsibleHeaderProps {
  children: React.ReactNode;
  /** Height left showing while hidden, usually the status-bar padding the header already has. */
  collapsedHeight?: number;
  /** Turn the behaviour off (e.g. while a search field is focused). Default true. */
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
  /** Reports the header's full (expanded) layout, never the animated in-between sizes. */
  onLayout?: (e: LayoutChangeEvent) => void;
}

/**
 * Wraps a screen's own header (screens that don't use ScreenShell's header) so it slides away while
 * the user scrolls down and comes back on scroll up. Works for in-flow and absolutely positioned
 * headers alike: the box shrinks to `collapsedHeight` and its content fades out.
 */
export function CollapsibleHeader({
  children,
  collapsedHeight = 0,
  enabled = true,
  style,
  className,
  onLayout,
}: CollapsibleHeaderProps) {
  const progress = useHeaderCollapse(enabled);
  const fullHeight = useSharedValue(0);

  const boxStyle = useAnimatedStyle(() => {
    // Fully shown: natural height, so content changes still resize the header.
    if (progress.value <= 0 || fullHeight.value <= 0) return { overflow: 'hidden' };
    return {
      overflow: 'hidden',
      height: fullHeight.value - (fullHeight.value - collapsedHeight) * progress.value,
    };
  });
  const contentStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));

  return (
    <Animated.View
      className={className}
      style={[style, boxStyle]}
      onLayout={(e) => {
        // Only the expanded size is the real header height.
        if (progress.value > 0) return;
        fullHeight.value = e.nativeEvent.layout.height;
        onLayout?.(e);
      }}
    >
      <Animated.View style={contentStyle}>{children}</Animated.View>
    </Animated.View>
  );
}

export default CollapsibleHeader;
