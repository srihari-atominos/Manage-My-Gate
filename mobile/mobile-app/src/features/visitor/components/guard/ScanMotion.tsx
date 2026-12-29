import React, { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Down and back up again. */
const LOOP_MS = 3600;
/** Where the line rests when nothing moves: a little below the middle. */
const REST = 0.3;
/** Thick, because the pictures are drawn large and shown at about half size. */
const LINE = 5;

type Clock = SharedValue<number>;
interface PartProps {
  clock: Clock;
  size: number;
  color: string;
}

/** Runs 0 to 1 over and over while the page is on screen. Still with Reduce Motion on. */
export function useScanClock(offset = 0): Clock {
  const clock = useSharedValue(REST);
  const still = useReducedMotion();
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      clock.value = offset;
      clock.value = withRepeat(withTiming(offset + 1, { duration: LOOP_MS, easing: Easing.linear }), -1);
      return () => {
        cancelAnimation(clock);
        clock.value = REST;
      };
    }, [clock, offset, still])
  );
  return clock;
}

/** The frame grows and shrinks slightly, like a camera finding focus. */
export function Breathe({ clock, children }: { clock: Clock; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + 0.035 * Math.sin(clock.value * 4 * Math.PI) }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** A bright line with a glow trailing behind it, whichever way it is going. */
export function ScanBeam({ clock, size, color }: PartProps) {
  const glow = size * 0.2;
  const style = useAnimatedStyle(() => {
    const turn = (clock.value % 1) * 2 * Math.PI;
    const speed = Math.sin(turn);
    return {
      transform: [
        { translateY: size * (0.5 - 0.36 * Math.cos(turn)) - glow },
        // Flat as it turns round, so the glow swaps sides without a jump.
        { scaleY: speed },
      ],
    };
  });
  const line = useAnimatedStyle(() => ({
    transform: [{ translateY: size * (0.5 - 0.36 * Math.cos((clock.value % 1) * 2 * Math.PI)) - LINE / 2 }],
  }));
  const id = `scan-${color.replace('#', '')}`;
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.beam, { height: glow * 2 }, style]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0} />
              <Stop offset="1" stopColor={color} stopOpacity={0.45} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="50%" fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.beam, styles.line, { backgroundColor: color }, line]} />
    </>
  );
}

/** Two eyes that blink once a loop. */
export function Eyes({ clock, size, color }: PartProps) {
  const unit = size / 100;
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: interpolate(clock.value % 1, [0, 0.68, 0.71, 0.74, 1], [1, 1, 0.1, 1, 1]) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 33 * unit }, style]}>
      <Svg width={size} height={14 * unit} viewBox="0 0 100 14">
        <Circle cx={34} cy={7} r={6.5} fill={color} />
        <Circle cx={66} cy={7} r={6.5} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** Somebody walks up to the gate, then a plus pops up beside them: a new visitor. */
export function ArrivingPerson({ clock, size, color, accent }: PartProps & { accent: string }) {
  const person = useAnimatedStyle(() => {
    const at = clock.value % 1;
    return {
      opacity: interpolate(at, [0, 0.08, 0.94, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(at, [0, 0.24, 1], [-size * 0.3, 0, 0]) },
        // Two small steps on the way in.
        { translateY: at < 0.24 ? -Math.abs(Math.sin((at / 0.24) * 2 * Math.PI)) * size * 0.06 : 0 },
      ],
    };
  });
  const plus = useAnimatedStyle(() => {
    const at = clock.value % 1;
    return {
      opacity: interpolate(at, [0, 0.24, 0.29, 0.94, 1], [0, 0, 1, 1, 0]),
      transform: [{ scale: interpolate(at, [0, 0.24, 0.31, 0.36, 0.6, 0.65, 0.7, 1], [0.3, 0.3, 1.25, 1, 1, 1.18, 1, 1]) }],
    };
  });
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, person]}>
        <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
          <Circle cx={40} cy={31} r={17} stroke={color} strokeWidth={9} />
          <Path d="M8 88 V82 Q8 62 28 62 H52 Q72 62 72 82 V88" stroke={color} strokeWidth={9} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 0, top: size * 0.24, width: size * 0.32, height: size * 0.32 }, plus]}>
        <Svg width="100%" height="100%" viewBox="0 0 32 32">
          <Path d="M16 4 V28 M4 16 H28" stroke={accent} strokeWidth={8} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  beam: { position: 'absolute', top: 0, left: 8, right: 8 },
  line: { height: LINE, borderRadius: LINE / 2 },
});
