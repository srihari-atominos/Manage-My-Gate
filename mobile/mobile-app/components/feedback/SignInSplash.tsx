import * as React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSelector } from 'react-redux';
import { NahomEmblem, NahomThemedTitle } from '@/components/auth/NahomBrandLogo';
import { brand } from '@/lib/theme/tokens';

const IRIS_SIZE = 120; // Diameter of the orange circle before it scales up
const COVER_MS = 420; // Orange circle grows to cover the screen
const HOLD_MS = 700; // Brand mark stays up while the home screen mounts behind
const REVEAL_MS = 380; // Orange lifts away
const MAX_VISIBLE_MS = 2600; // Safety fallback so the app is never left covered

const settle = Easing.bezier(0.2, 0, 0, 1);

/**
 * Orange brand transition played once after an interactive sign-in.
 *
 * It reads auth state only to know when to play: when the session goes from signed-out to
 * signed-in after the app has already finished starting up. A session restored at launch is
 * covered by AnimatedSplash instead and does not trigger this.
 */
export function SignInSplash() {
  const isInitialized = useSelector((state: any) => !!state.auth?.isInitialized);
  const isAuthenticated = useSelector((state: any) => !!state.auth?.isAuthenticated);
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();

  const [visible, setVisible] = React.useState(false);
  const previous = React.useRef({ isInitialized, isAuthenticated });

  // Scale that makes the circle cover the screen from its centre.
  const coverScale = (Math.hypot(width, height) / IRIS_SIZE) * 1.1;

  const iris = useSharedValue(0);
  const ring = useSharedValue(0);
  const markScale = useSharedValue(0.6);
  const markOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);
  const overlayScale = useSharedValue(1);

  const hide = React.useCallback(() => setVisible(false), []);

  React.useEffect(() => {
    const before = previous.current;
    previous.current = { isInitialized, isAuthenticated };
    const signedInNow = before.isInitialized && isInitialized && !before.isAuthenticated && isAuthenticated;
    if (!signedInNow) return;

    setVisible(true);
    overlayOpacity.value = 1;
    overlayScale.value = 1;

    if (reduceMotion) {
      iris.value = coverScale;
      ring.value = 0;
      markScale.value = 1;
      markOpacity.value = 1;
      overlayOpacity.value = withDelay(
        HOLD_MS,
        withTiming(0, { duration: REVEAL_MS }, (finished) => {
          if (finished) runOnJS(hide)();
        })
      );
      return;
    }

    iris.value = 0;
    ring.value = 0;
    markScale.value = 0.6;
    markOpacity.value = 0;

    // Orange floods out from the centre
    iris.value = withTiming(coverScale, { duration: COVER_MS, easing: settle });
    // Brand mark pops in as the colour lands
    markOpacity.value = withDelay(COVER_MS * 0.45, withTiming(1, { duration: 220 }));
    markScale.value = withDelay(COVER_MS * 0.45, withSpring(1, { damping: 11, stiffness: 180, mass: 0.7 }));
    // One soft ring pulse behind the mark
    ring.value = withDelay(COVER_MS * 0.6, withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) }));
    // Mark lifts slightly, then the whole layer clears to reveal the home screen
    markScale.value = withDelay(
      COVER_MS + HOLD_MS,
      withTiming(1.12, { duration: REVEAL_MS, easing: settle })
    );
    overlayScale.value = withDelay(COVER_MS + HOLD_MS, withTiming(1.08, { duration: REVEAL_MS, easing: settle }));
    overlayOpacity.value = withDelay(
      COVER_MS + HOLD_MS,
      withTiming(0, { duration: REVEAL_MS, easing: Easing.out(Easing.quad) }, (finished) => {
        if (finished) runOnJS(hide)();
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, isAuthenticated]);

  // Failsafe: never leave the app covered if an animation callback is dropped.
  React.useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(hide, MAX_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible, hide]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
    transform: [{ scale: overlayScale.value }],
  }));
  const irisStyle = useAnimatedStyle(() => ({ transform: [{ scale: iris.value }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - ring.value),
    transform: [{ scale: 0.8 + ring.value * 1.6 }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: markOpacity.value,
    transform: [{ scale: markScale.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}
      pointerEvents="auto"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="sign-in-splash"
    >
      <Animated.View style={[styles.iris, irisStyle]} />
      <Animated.View style={[styles.ring, ringStyle]} />
      <Animated.View style={[styles.mark, markStyle]}>
        <NahomEmblem size={92} />
        <View style={styles.title}>
          <NahomThemedTitle fontSize={30} variant="house" textColor={brand.white} orangeColor={brand.navy} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 9998,
    elevation: 9998,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iris: {
    position: 'absolute',
    width: IRIS_SIZE,
    height: IRIS_SIZE,
    borderRadius: IRIS_SIZE / 2,
    backgroundColor: brand.orange,
  },
  ring: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 2,
    borderColor: brand.white,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 12,
  },
});

export default SignInSplash;
