/**
 * The assistant's opening motion. Launched from the floating button, the page
 * grows out of that button; launched from anywhere else, or with Reduce Motion
 * on, it is a quick fade.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { takeLaunchOrigin } from './launchOrigin';

const GROW_MS = 320;
const FADE_MS = 140;
/** If the window never reports that it is up, open anyway rather than stay invisible. */
const SHOW_TIMEOUT_MS = 500;
/** Roughly the button's width as a fraction of a phone screen. */
const START_SCALE = 0.12;
/** Large because it is drawn at START_SCALE; it relaxes to square corners. */
const START_RADIUS = 200;

export function AssistantReveal({
  shown,
  backgroundColor,
  children,
}: {
  /** True once the modal window is on screen; starting sooner plays the motion unseen. */
  shown: boolean;
  backgroundColor: string;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const [origin] = useState(takeLaunchOrigin);
  const [timedOut, setTimedOut] = useState(false);
  const ready = shown || timedOut;
  const grow = origin !== null && !reduceMotion;
  const progress = useSharedValue(0);

  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), SHOW_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!ready) return;
    progress.value = withTiming(1, {
      duration: grow ? GROW_MS : FADE_MS,
      easing: grow ? Easing.bezier(0.2, 0, 0, 1) : Easing.linear,
      // Reduce Motion already gets the plain fade above.
      reduceMotion: ReduceMotion.Never,
    });
  }, [ready, grow, progress]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    if (!grow) return { opacity: p, borderRadius: 0, transform: [{ scale: 1 }] };
    return {
      opacity: interpolate(p, [0, 0.25], [0, 1], 'clamp'),
      borderRadius: interpolate(p, [0, 1], [START_RADIUS, 0]),
      transform: [{ scale: interpolate(p, [0, 1], [START_SCALE, 1]) }],
    };
  });

  return (
    <Animated.View
      style={[
        styles.fill,
        { backgroundColor },
        grow && origin ? { transformOrigin: [origin.x, origin.y, 0] } : null,
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } });

export default AssistantReveal;
