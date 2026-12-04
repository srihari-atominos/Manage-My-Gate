import * as React from 'react';
import { Dimensions, StatusBar, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSelector } from 'react-redux';
import { brand, fontFamily, fontSize } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const MIN_VISIBLE_MS = 120;  // Snappy brand entrance that never holds the app back
const MAX_VISIBLE_MS = 2000; // Safety fallback timeout so the user is never stuck
const ZOOM_DURATION = 180;   // Wordmark zooms into the camera fast
const FLASH_IN_DELAY = 80;   // Flash strikes quickly at peak momentum
const FLASH_IN_MS = 90;
const REVEAL_MS = 150;       // Flash & splash overlay dissolve away into dashboard quickly
const GLOW_OPACITY = 0.17;   // Peak opacity of the brand-orange glow behind the wordmark

/**
 * Nahom District + Flipkart Inspired Animated Splash Screen
 * 
 * Flow:
 * 1. Brand navy canvas with a soft ambient orange glow.
 * 2. Authentic brand wordmark springs in (0.6x -> 1.0x) with overshoot bounce:
 *    - Modern 'N' & chevron 'A'
 *    - Signature orange House 'H' symbol with 4 white window panes
 *    - Glowing orange ring 'O'
 *    - Modern 'M'
 *    - Hairline District architectural CAD/drafting lines cutting through.
 * 3. "CONNECTED COMMUNITY" subtitle unfurls below in wide tracking.
 * 4. On auth readiness:
 *    - Brand Wordmark surges forward into the camera (1.0x -> 4.5x).
 *    - A flash in the app canvas colour ignites at peak scale.
 *    - Flash dissolves cleanly to unveil the live resident dashboard.
 *
 * With Reduce Motion on, the wordmark is shown at rest and the splash simply
 * cross-fades away: no spring, zoom or flash.
 */
export function AnimatedSplash() {
  const isInitialized = useSelector((state: any) => !!state.auth?.isInitialized);
  const [mounted, setMounted] = React.useState(true);
  const [minElapsed, setMinElapsed] = React.useState(false);
  const [maxElapsed, setMaxElapsed] = React.useState(false);
  const exiting = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const { colors } = useTheme();

  // Reanimated shared values
  const brandScale = useSharedValue(0.6);
  const brandOpacity = useSharedValue(0);
  const brandTranslateY = useSharedValue(12);

  const ambientScale = useSharedValue(0.5);
  const ambientOpacity = useSharedValue(0);

  const subTranslateY = useSharedValue(10);
  const subOpacity = useSharedValue(0);

  const flashOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);

  // Entrance Sequence
  React.useEffect(() => {
    if (reduceMotion) {
      // Static brand lockup: no spring, slide or bloom.
      brandScale.value = 1;
      brandOpacity.value = 1;
      brandTranslateY.value = 0;
      ambientScale.value = 1;
      ambientOpacity.value = GLOW_OPACITY;
      subTranslateY.value = 0;
      subOpacity.value = 1;
    } else {
      // 1. Brand Wordmark Springs in with bounce
      brandScale.value = withTiming(1, {
        duration: 650,
        easing: Easing.out(Easing.back(1.3)),
      });
      brandOpacity.value = withTiming(1, { duration: 500 });
      brandTranslateY.value = withTiming(0, {
        duration: 550,
        easing: Easing.out(Easing.quad),
      });

      // 2. Ambient glow blooms
      ambientScale.value = withTiming(1, { duration: 650 });
      ambientOpacity.value = withTiming(GLOW_OPACITY, { duration: 600 });

      // 3. "CONNECTED COMMUNITY" subtitle follows
      subTranslateY.value = withDelay(
        350,
        withTiming(0, { duration: 450, easing: Easing.out(Easing.quad) })
      );
      subOpacity.value = withDelay(350, withTiming(1, { duration: 450 }));
    }

    const t1 = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const t2 = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [
    brandScale,
    brandOpacity,
    brandTranslateY,
    ambientScale,
    ambientOpacity,
    subTranslateY,
    subOpacity,
    reduceMotion,
  ]);

  const unmount = React.useCallback(() => setMounted(false), []);

  // Stage 4: Flash Dissolves into Dashboard
  const startReveal = React.useCallback(() => {
    flashOpacity.value = withTiming(0, { duration: REVEAL_MS });
    overlayOpacity.value = withTiming(0, { duration: REVEAL_MS }, () => {
      runOnJS(unmount)();
    });
  }, [flashOpacity, overlayOpacity, unmount]);

  // Stage 3: Wordmark Zooms -> Flash strikes -> Unveil dashboard
  React.useEffect(() => {
    if (exiting.current || !((isInitialized && minElapsed) || maxElapsed)) return;
    exiting.current = true;

    // Failsafe safety timer: guarantees unmount even if native frame is interrupted
    const failsafeTimer = setTimeout(() => {
      unmount();
    }, FLASH_IN_DELAY + FLASH_IN_MS + REVEAL_MS + 300);

    if (reduceMotion) {
      // A plain cross-fade is the only movement; it must still run with Reduce Motion on.
      overlayOpacity.value = withTiming(
        0,
        { duration: FLASH_IN_DELAY + FLASH_IN_MS + REVEAL_MS, reduceMotion: ReduceMotion.Never },
        () => {
          runOnJS(unmount)();
        }
      );
      return () => {
        clearTimeout(failsafeTimer);
      };
    }

    // 1. Brand Wordmark surges forward into camera (1.0x -> 4.5x)
    brandScale.value = withTiming(4.5, {
      duration: ZOOM_DURATION,
      easing: Easing.bezier(0.3, 0, 0.8, 1),
    });
    ambientScale.value = withTiming(4.5, { duration: ZOOM_DURATION });

    // 2. Subtitle fades out cleanly
    subTranslateY.value = withTiming(15, { duration: 200 });
    subOpacity.value = withTiming(0, { duration: 200 });

    // 3. Flash strikes 220ms into the zoom at peak momentum
    flashOpacity.value = withDelay(
      FLASH_IN_DELAY,
      withTiming(1, { duration: FLASH_IN_MS }, () => {
        runOnJS(startReveal)();
      })
    );

    return () => {
      clearTimeout(failsafeTimer);
    };
  }, [
    isInitialized,
    minElapsed,
    maxElapsed,
    brandScale,
    ambientScale,
    subTranslateY,
    subOpacity,
    flashOpacity,
    overlayOpacity,
    startReveal,
    unmount,
    reduceMotion,
  ]);

  // Animated Styles
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandOpacity.value,
    transform: [
      { translateY: brandTranslateY.value },
      { scale: brandScale.value },
    ],
  }));

  const ambientStyle = useAnimatedStyle(() => ({
    opacity: ambientOpacity.value,
    transform: [{ scale: ambientScale.value }],
  }));

  const subStyle = useAnimatedStyle(() => ({
    opacity: subOpacity.value,
    transform: [{ translateY: subTranslateY.value }],
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents={exiting.current ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, overlayStyle, styles.container]}
    >
      <StatusBar barStyle="light-content" />

      {/* Ambient Radial Orange Glow */}
      <Animated.View style={[ambientStyle, styles.ambientGlow]} />

      {/* Center Stack: Animated Brand Wordmark + Subtitle */}
      <View style={styles.centerContent}>
        {/* District-Style Brand Wordmark with Signature House 'H' */}
        <Animated.View style={[brandStyle, styles.wordmarkRow]}>
          {/* Architectural CAD / Sketch Lines (District Style) */}
          <View style={styles.sketchLineHorizontal} />
          <View style={styles.sketchLineDiagonal1} />
          <View style={styles.sketchLineDiagonal2} />

          {/* 'N' */}
          <Text style={styles.letterWhite}>N</Text>

          {/* Futuristic Chevron 'A' */}
          <View style={styles.letterA}>
            <Svg width={24} height={30} viewBox="0 0 24 30" fill="none">
              <Path
                d="M 3 28 L 12 3 L 21 28"
                stroke={brand.white}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          {/* Signature House 'H' Symbol with 4 window panes */}
          <View style={styles.houseH}>
            <Svg width={34} height={38} viewBox="0 0 34 38" fill="none">
              {/* Pitched Gable Roof */}
              <Path
                d="M 2 15 L 17 3 L 32 15"
                stroke={brand.orange}
                strokeWidth={3.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Left Vertical Pillar Leg */}
              <Path
                d="M 6 13 L 6 34"
                stroke={brand.orange}
                strokeWidth={3.8}
                strokeLinecap="round"
              />
              {/* Right Vertical Pillar Leg */}
              <Path
                d="M 28 13 L 28 34"
                stroke={brand.orange}
                strokeWidth={3.8}
                strokeLinecap="round"
              />
              {/* Horizontal Crossbar of 'H' */}
              <Path
                d="M 6 24 L 28 24"
                stroke={brand.orange}
                strokeWidth={2.5}
                strokeLinecap="round"
                opacity={0.6}
              />
              {/* 4-Pane Window */}
              <Rect x={12} y={10} width={4} height={4} rx={0.5} fill={brand.white} />
              <Rect x={18} y={10} width={4} height={4} rx={0.5} fill={brand.white} />
              <Rect x={12} y={16} width={4} height={4} rx={0.5} fill={brand.white} />
              <Rect x={18} y={16} width={4} height={4} rx={0.5} fill={brand.white} />
            </Svg>
          </View>

          {/* Glowing Orange Ring 'O' */}
          <View style={styles.ringO} />

          {/* 'M' */}
          <Text style={styles.letterWhite}>M</Text>
        </Animated.View>

        {/* Subtitle: "CONNECTED COMMUNITY" with Orange Accent */}
        <Animated.View style={[subStyle, styles.subRow]}>
          <Text style={styles.subText}>
            CONNECTED <Text style={styles.subAccent}>COMMUNITY</Text>
          </Text>
        </Animated.View>
      </View>

      {/* Fullscreen flash wipe in the canvas colour, so it dissolves straight into the app */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, flashStyle, styles.flashOverlay, { backgroundColor: colors.background }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientGlow: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: brand.orange,
  },
  wordmarkRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
    gap: 7,
    zIndex: 5,
  },
  sketchLineHorizontal: {
    position: 'absolute',
    height: 1,
    width: SCREEN_WIDTH * 0.7,
    left: -SCREEN_WIDTH * 0.1,
    top: '50%',
    backgroundColor: brand.white,
    opacity: 0.18,
    pointerEvents: 'none',
  },
  sketchLineDiagonal1: {
    position: 'absolute',
    width: 1,
    height: 75,
    left: '25%',
    top: -20,
    transform: [{ rotate: '24deg' }],
    backgroundColor: brand.white,
    opacity: 0.18,
    pointerEvents: 'none',
  },
  sketchLineDiagonal2: {
    position: 'absolute',
    width: 1,
    height: 85,
    left: '75%',
    top: -24,
    transform: [{ rotate: '-18deg' }],
    backgroundColor: brand.white,
    opacity: 0.18,
    pointerEvents: 'none',
  },
  letterWhite: {
    fontSize: fontSize['4xl'],
    fontFamily: fontFamily.extrabold,
    color: brand.white,
    lineHeight: 38,
    letterSpacing: 1,
  },
  letterA: {
    width: 26,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  houseH: {
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
    shadowColor: brand.orange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 8,
  },
  ringO: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 4.8,
    borderColor: brand.orange,
    marginHorizontal: 2,
    shadowColor: brand.orange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 8,
  },
  subRow: {
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  subText: {
    fontSize: fontSize.micro,
    fontFamily: fontFamily.extrabold,
    letterSpacing: 5,
    color: 'rgba(255, 255, 255, 0.72)',
    textTransform: 'uppercase',
  },
  subAccent: {
    color: brand.orange,
    letterSpacing: 4,
  },
  flashOverlay: {
    zIndex: 50,
  },
});

export default AnimatedSplash;