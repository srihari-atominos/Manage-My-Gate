import React, { useEffect } from 'react';
import { Platform } from 'react-native';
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

/**
 * Clips like 'hidden', but the native layout engine then lets the content keep its full height.
 * With 'hidden' it squeezes the content into the shrunken box, and the header stayed cut off.
 */
const CLIP = Platform.OS === 'web' ? 'hidden' : 'scroll';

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
    // Not measured yet: natural height.
    if (fullHeight.value <= 0) return { overflow: CLIP };
    return {
      overflow: CLIP,
      height: fullHeight.value - (fullHeight.value - collapsedHeight) * progress.value,
    };
  });
  const contentStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));

  return (
    <Animated.View className={className} style={[style, boxStyle]}>
      {/* Measured here, not on the box: this keeps its full height while the box shrinks, so a
          half-collapsed size can never be taken for the real one and leave the header cut off. */}
      <Animated.View
        style={[{ flexShrink: 0 }, contentStyle]}
        onLayout={(e) => {
          // `y` is the top padding a screen puts on the box itself.
          const { y, height } = e.nativeEvent.layout;
          fullHeight.value = y + height;
          onLayout?.(e);
        }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export default CollapsibleHeader;
