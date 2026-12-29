/**
 * The AI assistant, as a compact floating button.
 *
 * It used to be a tab in the dock, which made the assistant feel like a
 * destination you navigate to. It is a tool, so it rides above the page
 * instead: a small circle the resident can drag anywhere, which settles
 * against the nearer edge when released and remembers where it was put for
 * the rest of the session. A tap opens the assistant; a drag never does.
 *
 * Touching it presses the orb in and lights a glow; letting go pops it and
 * sends out a ring while the assistant grows from the same spot.
 */
import React from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { useTheme } from '../../lib/theme/useTheme';
import { elevation, motion } from '../../lib/theme/tokens';
import { haptics } from '../../lib/theme/haptics';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { setLaunchOrigin } from './launchOrigin';
import { useAiAssistantLauncher, canUseAiAssistant } from './useAiAssistantLauncher';

/** The assistant's own mark: a glowing orb, supplied as artwork. */
const ORB = require('../../assets/images/ai-assistant-orb.png');

/** Diameter in points. Small enough to sit over content without blocking it. */
const SIZE = 48;
const MARGIN = 14;
/** Clears the floating dock so the button never lands on top of it. */
const DOCK_CLEARANCE = 94;
/** Past this much travel the gesture is a drag, so the tap is suppressed. */
const DRAG_SLOP = 6;

/**
 * Survives remounts (every tab switch) so the button stays where it was put.
 * Module state, not Redux: it is pure view position, and nothing else reads it.
 */
const lastPosition: { x: number | null; y: number | null } = { x: null, y: null };

export const FloatingAiButton: React.FC = () => {
  const user = useSelector((s: any) => s.auth?.user);
  const { colors } = useTheme();
  // The artwork is the same for every role; residents get a neutral shadow under it instead of an orange one.
  const calm = useResidentLook();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { launch } = useAiAssistantLauncher();
  const reduceMotion = useReducedMotion();

  const minX = MARGIN;
  const maxX = Math.max(MARGIN, width - SIZE - MARGIN);
  const minY = insets.top + MARGIN + 44;
  const maxY = Math.max(minY, height - SIZE - insets.bottom - DOCK_CLEARANCE);

  const x = useSharedValue(lastPosition.x ?? maxX);
  const y = useSharedValue(lastPosition.y ?? maxY);
  const scale = useSharedValue(1);
  /** 0 at rest, 1 while a finger is down. */
  const press = useSharedValue(0);
  const pop = useSharedValue(1);
  /** 0 to 1 as the ring travels outwards; invisible at both ends. */
  const ring = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const dragged = useSharedValue(false);

  const remember = React.useCallback((nx: number, ny: number) => {
    lastPosition.x = nx;
    lastPosition.y = ny;
  }, []);

  // Set by the pan gesture the moment travel passes the slop, and cleared on
  // the next press-in. The press itself is an ordinary Pressable so the
  // button stays reachable by keyboard and by the accessibility APIs.
  const draggedRef = React.useRef(false);
  const markDragged = React.useCallback(() => {
    draggedRef.current = true;
  }, []);

  const pressIn = React.useCallback(() => {
    draggedRef.current = false;
    press.value = withSpring(1, motion.spring.snappy);
  }, [press]);
  const pressOut = React.useCallback(() => {
    press.value = withTiming(0, { duration: motion.duration.base });
  }, [press]);

  const open = React.useCallback(() => {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    haptics.tap();
    if (!reduceMotion) {
      pop.value = withSequence(
        withTiming(1.18, { duration: motion.duration.fast }),
        withSpring(1, motion.spring.snappy)
      );
      ring.value = 0;
      ring.value = withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) });
    }
    setLaunchOrigin({ x: x.value + SIZE / 2, y: y.value + SIZE / 2 });
    launch();
  }, [launch, pop, reduceMotion, ring, x, y]);

  const clamp = (v: number, lo: number, hi: number) => {
    'worklet';
    return Math.min(Math.max(v, lo), hi);
  };

  const pan = Gesture.Pan()
    .onStart(() => {
      startX.value = x.value;
      startY.value = y.value;
      dragged.value = false;
      scale.value = withSpring(1.08, motion.spring.snappy);
    })
    .onUpdate((e) => {
      if (
        !dragged.value &&
        (Math.abs(e.translationX) > DRAG_SLOP || Math.abs(e.translationY) > DRAG_SLOP)
      ) {
        dragged.value = true;
        runOnJS(markDragged)();
      }
      x.value = clamp(startX.value + e.translationX, minX, maxX);
      y.value = clamp(startY.value + e.translationY, minY, maxY);
    })
    .onEnd(() => {
      // Settle against whichever edge is nearer, the way a floating control
      // on a phone is expected to behave.
      const target = x.value + SIZE / 2 < width / 2 ? minX : maxX;
      x.value = reduceMotion ? target : withSpring(target, motion.spring.gentle);
      scale.value = withSpring(1, motion.spring.snappy);
      runOnJS(remember)(target, y.value);
    });

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value * pop.value * (1 - 0.12 * press.value) },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.3 * press.value,
    transform: [{ scale: 1 + 0.45 * press.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : 0.7 * (1 - ring.value),
    transform: [{ scale: 1 + 1.1 * ring.value }],
  }));

  if (!canUseAiAssistant(user)) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              width: SIZE,
              height: SIZE,
              borderRadius: SIZE / 2,
              alignItems: 'center',
              justifyContent: 'center',
              // The artwork carries its own glow, so the button only needs a
              // cast shadow underneath it to lift it off the page.
              ...elevation.floating,
              shadowColor: calm ? colors.shadow : colors.primary,
              // Scaled to the button: a wide glow would tint the content around it.
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: calm ? 0.14 : 0.35,
              shadowRadius: 10,
            },
            style,
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: SIZE / 2, backgroundColor: colors.primary },
              glowStyle,
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: SIZE / 2, borderWidth: 2, borderColor: colors.primary },
              ringStyle,
            ]}
          />
          <Pressable
            onPress={open}
            onPressIn={pressIn}
            onPressOut={pressOut}
            accessibilityRole="button"
            accessibilityLabel="Open the AI assistant"
            accessibilityHint="Double tap to open. Drag to move the button."
            style={{
              width: SIZE,
              height: SIZE,
              borderRadius: SIZE / 2,
              overflow: 'hidden',
            }}
          >
            <Image
              source={ORB}
              style={{ width: SIZE, height: SIZE }}
              resizeMode="cover"
              accessible={false}
            />
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

export default FloatingAiButton;
