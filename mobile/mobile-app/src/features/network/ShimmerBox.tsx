import React, { createContext, useContext, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const SWEEP_MS = 1100;
const Clock = createContext<SharedValue<number> | null>(null);

/** One clock for every box inside, so the light passes over the page as a whole. */
export function ShimmerGroup({ children }: { children: React.ReactNode }) {
  const progress = useSharedValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    if (still) return;
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) }), -1);
  }, [progress, still]);
  return <Clock.Provider value={still ? null : progress}>{children}</Clock.Provider>;
}

/** A grey box with a band of light passing over it. */
export function ShimmerBox({ className }: { className?: string }) {
  const progress = useContext(Clock);
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} className={cn('overflow-hidden rounded-2xl bg-border', className)}>
      {progress && width > 0 ? <Light progress={progress} width={width} /> : null}
    </View>
  );
}

function Light({ progress, width }: { progress: SharedValue<number>; width: number }) {
  const { isDark } = useTheme();
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.value * 2 - 1) * width }] }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="light" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={isDark ? 0.14 : 0.85} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#light)" />
      </Svg>
    </Animated.View>
  );
}
