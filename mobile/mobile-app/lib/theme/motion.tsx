import { cssInterop } from 'nativewind';
import * as React from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
  SlideInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { motion } from './tokens';

/**
 * Motion primitives. Every animation in the app should come from here so
 * timing stays consistent and the OS "Reduce Motion" setting is honoured in
 * one place.
 */

const standardEasing = Easing.bezier(0.2, 0, 0, 1);

/** Timing config for opacity/position transitions. */
export function timing(duration: number = motion.duration.base) {
  return { duration, easing: standardEasing, reduceMotion: ReduceMotion.System };
}

// Not a real hook: Reanimated reads the OS setting once at app start and returns that constant.
const readReducedMotion = useReducedMotion;

/**
 * Drops an `entering`/`exiting`/`layout` animation when the OS "Reduce Motion" (iOS) or
 * "Remove animations" (Android) setting is on. Reanimated's own skipping leaves the view
 * at its first frame there, i.e. invisible, so the animation must not be attached at all.
 */
export function unlessReducedMotion<T>(animation: T): T | undefined {
  return readReducedMotion() ? undefined : animation;
}

/**
 * Entering-animation presets for `Animated.View entering={...}`.
 * `index` staggers siblings (list rows, dashboard sections).
 * With Reduce Motion on, `enter.*` returns undefined and the final state renders at once.
 */
const presets = {
  fade: (index = 0) =>
    FadeIn.duration(motion.duration.base)
      .delay(index * motion.duration.stagger)
      .reduceMotion(ReduceMotion.System),
  /** Content rising into place: screens, cards, list rows. */
  rise: (index = 0) =>
    FadeInDown.duration(motion.duration.slow)
      .delay(index * motion.duration.stagger)
      .easing(standardEasing)
      .reduceMotion(ReduceMotion.System),
  /** Content dropping in from above: headers, banners, toasts. */
  drop: (index = 0) =>
    FadeInUp.duration(motion.duration.slow)
      .delay(index * motion.duration.stagger)
      .easing(standardEasing)
      .reduceMotion(ReduceMotion.System),
  /** A sheet rising from the bottom edge, with the backdrop fading separately. */
  sheet: (index = 0) =>
    SlideInDown.springify()
      .damping(22)
      .stiffness(220)
      .mass(0.7)
      .delay(index * motion.duration.stagger)
      .reduceMotion(ReduceMotion.System),
  /** Small items popping in with a soft spring: icon tiles, chips, badges. */
  pop: (index = 0) =>
    ZoomIn.springify()
      .damping(14)
      .stiffness(210)
      .mass(0.7)
      .delay(index * motion.duration.stagger)
      .reduceMotion(ReduceMotion.System),
};

type EnterPreset = keyof typeof presets;

/**
 * Builds a preset defensively: environments with a partial Reanimated (some
 * Jest mocks) lack the chained builder methods. There the entrance is simply
 * skipped, which renders the final state.
 */
function safePreset(name: EnterPreset) {
  return (index = 0) => {
    try {
      return unlessReducedMotion(presets[name](index));
    } catch {
      return undefined;
    }
  };
}

export const enter = {
  fade: safePreset('fade'),
  rise: safePreset('rise'),
  drop: safePreset('drop'),
  pop: safePreset('pop'),
  sheet: safePreset('sheet'),
} as const;

/**
 * Press-scale feedback. Returns handlers to spread on a Pressable and an
 * animated style for the element that should shrink.
 */
export function usePressScale(scaleTo: number = motion.pressScale) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onPressIn = React.useCallback(() => {
    if (reduced) return;
    scale.value = withTiming(scaleTo, { duration: motion.duration.instant });
  }, [reduced, scale, scaleTo]);

  const onPressOut = React.useCallback(() => {
    if (reduced) return;
    scale.value = withSpring(1, motion.spring.snappy);
  }, [reduced, scale]);

  return { animatedStyle, onPressIn, onPressOut };
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
// NativeWind does not apply `className` to Reanimated components on web (cards and buttons lost their
// size/background there). Map it to `style` explicitly; native already works, so leave it alone.
if (Platform.OS === 'web') {
  cssInterop(AnimatedPressable, { className: 'style' });
  cssInterop(Animated.View, { className: 'style' });
}

export interface PressableScaleProps extends PressableProps {
  /** Scale while pressed. Default 0.97. */
  scaleTo?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Drop-in Pressable with spring press feedback. Use for tappable cards,
 * tiles and list rows. Buttons already include this behaviour.
 */
export const PressableScale = React.forwardRef<React.ComponentRef<typeof Pressable>, PressableScaleProps>(
  ({ scaleTo, style, onPressIn, onPressOut, children, ...props }, ref) => {
    const press = usePressScale(scaleTo);
    return (
      <AnimatedPressable
        ref={ref as any}
        {...props}
        onPressIn={(event) => {
          press.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          press.onPressOut();
          onPressOut?.(event);
        }}
        style={[press.animatedStyle, style]}
      >
        {children}
      </AnimatedPressable>
    );
  },
);
PressableScale.displayName = 'PressableScale';

export interface EnterViewProps extends ViewProps {
  /** Position among siblings; later items start slightly later. */
  index?: number;
  variant?: keyof typeof enter;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Wrapper that plays an entrance animation once on mount.
 *
 *   <EnterView index={0}><Greeting /></EnterView>
 *   <EnterView index={1}><Stats /></EnterView>
 */
export function EnterView({ index = 0, variant = 'rise', children, ...props }: EnterViewProps) {
  // Cap the stagger so long lists never wait on late rows.
  const cappedIndex = Math.min(index, 5);
  return (
    <Animated.View entering={enter[variant](cappedIndex)} {...props}>
      {children}
    </Animated.View>
  );
}

export { useReducedMotion };
