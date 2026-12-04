import * as React from 'react';
import { StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSelector } from 'react-redux';
import { brand, fontFamily, fontSize } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Entrance: the mark is drawn and the letters settle in about a second.
const MIN_VISIBLE_MS = 1150; // Long enough for the entrance to finish before the reveal starts
const MAX_VISIBLE_MS = 2400; // Safety fallback so the user is never stuck on the splash
const LETTER_STAGGER_MS = 70;
const DRAW_MS = 720; // House and ring strokes are drawn
const WINDOW_DELAY_MS = 560; // Window panes light up once the house is drawn

// Exit: an orange iris opens from the mark, the app canvas follows it, then the overlay clears.
const IRIS_MS = 420;
const CANVAS_DELAY_MS = 140;
const CANVAS_MS = 420;
const CLEAR_MS = 220;
const EXIT_TOTAL_MS = CANVAS_DELAY_MS + CANVAS_MS + CLEAR_MS;

const GLOW_OPACITY = 1; // Peak opacity of the glow layer (its gradient carries the softness)
const GLOW_SIZE = 440;
const WORDMARK_SCALE = 1.35; // The wordmark is drawn at 1x and presented larger
const IRIS_SIZE = 120; // Diameter of the iris circles before they scale up
const STROKE_DASH = 40; // Longer than any house stroke, so one dash draws the whole stroke
const RING_RADIUS = 11.6;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const settle = Easing.bezier(0.2, 0, 0, 1);

/** One wordmark glyph: rises into place with a soft spring, staggered by `index`. */
function Glyph({
  index,
  reduceMotion,
  style,
  children,
}: {
  index: number;
  reduceMotion: boolean;
  style?: any;
  children: React.ReactNode;
}) {
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const translateY = useSharedValue(reduceMotion ? 0 : 22);

  React.useEffect(() => {
    if (reduceMotion) return;
    const delay = 120 + index * LETTER_STAGGER_MS;
    opacity.value = withDelay(delay, withTiming(1, { duration: 260 }));
    translateY.value = withDelay(delay, withSpring(0, { damping: 14, stiffness: 190, mass: 0.7 }));
  }, [index, opacity, reduceMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

/** A house stroke that is drawn from its start as `draw` goes 0 -> 1. */
function DrawnStroke({
  d,
  draw,
  strokeWidth,
  opacity,
}: {
  d: string;
  draw: SharedValue<number>;
  strokeWidth: number;
  opacity?: number;
}) {
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: STROKE_DASH * (1 - draw.value),
  }));
  return (
    <AnimatedPath
      d={d}
      stroke={brand.orange}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={STROKE_DASH}
      animatedProps={animatedProps}
      opacity={opacity}
    />
  );
}

/**
 * App entry animation.
 *
 * Flow:
 * 1. Brand navy canvas; a soft orange glow blooms behind the mark.
 * 2. The wordmark assembles: N, A, the house "H", the ring "O" and M rise in
 *    one after another. The house and the ring are drawn stroke by stroke, a
 *    hairline sweeps across, and the four window panes light up.
 * 3. "CONNECTED COMMUNITY" settles in below.
 * 4. When auth is ready, an orange iris opens from the mark, the app canvas
 *    follows through it, and the overlay clears to show the app.
 *
 * With Reduce Motion on, the wordmark is shown at rest and the splash simply
 * cross-fades away: no drawing, springs or iris.
 */
export function AnimatedSplash() {
  const isInitialized = useSelector((state: any) => !!state.auth?.isInitialized);
  const [mounted, setMounted] = React.useState(true);
  const [minElapsed, setMinElapsed] = React.useState(false);
  const [maxElapsed, setMaxElapsed] = React.useState(false);
  const exiting = React.useRef(false);
  const reduceMotion = useReducedMotion();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();

  // Scale that makes an iris circle cover the screen from its centre.
  const irisCoverScale = (Math.hypot(width, height) / IRIS_SIZE) * 1.1;

  const draw = useSharedValue(reduceMotion ? 1 : 0);
  const windows = useSharedValue(reduceMotion ? 1 : 0);
  const sweep = useSharedValue(reduceMotion ? 1 : 0);

  const ambientScale = useSharedValue(reduceMotion ? 1 : 0.5);
  const ambientOpacity = useSharedValue(reduceMotion ? GLOW_OPACITY : 0);

  const subTranslateY = useSharedValue(reduceMotion ? 0 : 10);
  const subOpacity = useSharedValue(reduceMotion ? 1 : 0);

  const brandScale = useSharedValue(1);
  const brandOpacity = useSharedValue(1);

  const irisScale = useSharedValue(0);
  const canvasScale = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);

  // Entrance sequence
  React.useEffect(() => {
    if (!reduceMotion) {
      // Glow blooms, then breathes once
      ambientOpacity.value = withTiming(GLOW_OPACITY, { duration: 600 });
      ambientScale.value = withSequence(
        withTiming(1.08, { duration: 700, easing: settle }),
        withTiming(1, { duration: 500, easing: Easing.inOut(Easing.quad) })
      );

      // House and ring are drawn while the letters rise around them
      draw.value = withDelay(220, withTiming(1, { duration: DRAW_MS, easing: settle }));
      sweep.value = withDelay(160, withTiming(1, { duration: 620, easing: settle }));
      windows.value = withDelay(WINDOW_DELAY_MS, withSpring(1, { damping: 11, stiffness: 220, mass: 0.6 }));

      // Tagline follows the wordmark
      subTranslateY.value = withDelay(620, withTiming(0, { duration: 420, easing: settle }));
      subOpacity.value = withDelay(620, withTiming(1, { duration: 420 }));
    }

    const t1 = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const t2 = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [ambientOpacity, ambientScale, draw, reduceMotion, subOpacity, subTranslateY, sweep, windows]);

  const unmount = React.useCallback(() => setMounted(false), []);

  // Exit: iris opens -> canvas follows -> overlay clears
  React.useEffect(() => {
    if (exiting.current || !((isInitialized && minElapsed) || maxElapsed)) return;
    exiting.current = true;

    // Failsafe: guarantees unmount even if a native frame is interrupted
    const failsafeTimer = setTimeout(() => {
      unmount();
    }, EXIT_TOTAL_MS + 300);

    if (reduceMotion) {
      // A plain cross-fade is the only movement; it must still run with Reduce Motion on.
      overlayOpacity.value = withTiming(0, { duration: 320, reduceMotion: ReduceMotion.Never }, () => {
        runOnJS(unmount)();
      });
      return () => {
        clearTimeout(failsafeTimer);
      };
    }

    // 1. The mark gathers itself as the iris opens over it
    brandScale.value = withTiming(0.9, { duration: IRIS_MS, easing: settle });
    brandOpacity.value = withTiming(0, { duration: IRIS_MS * 0.7 });
    subOpacity.value = withTiming(0, { duration: 160 });
    ambientOpacity.value = withTiming(0, { duration: IRIS_MS });

    // 2. Orange iris, then the app canvas through it
    const open = Easing.bezier(0.6, 0, 0.2, 1);
    irisScale.value = withTiming(irisCoverScale, { duration: IRIS_MS, easing: open });
    canvasScale.value = withDelay(
      CANVAS_DELAY_MS,
      withTiming(irisCoverScale, { duration: CANVAS_MS, easing: open }, () => {
        // 3. Overlay clears to reveal the live app underneath
        overlayOpacity.value = withTiming(0, { duration: CLEAR_MS }, () => {
          runOnJS(unmount)();
        });
      })
    );

    return () => {
      clearTimeout(failsafeTimer);
    };
  }, [
    isInitialized,
    minElapsed,
    maxElapsed,
    ambientOpacity,
    brandOpacity,
    brandScale,
    canvasScale,
    irisCoverScale,
    irisScale,
    overlayOpacity,
    subOpacity,
    unmount,
    reduceMotion,
  ]);

  // Animated styles
  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.value }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandOpacity.value,
    transform: [{ scale: brandScale.value * WORDMARK_SCALE }],
  }));

  const ambientStyle = useAnimatedStyle(() => ({
    opacity: ambientOpacity.value,
    transform: [{ scale: ambientScale.value }],
  }));

  const subStyle = useAnimatedStyle(() => ({
    opacity: subOpacity.value,
    transform: [{ translateY: subTranslateY.value }],
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: 0.18 * sweep.value,
    transform: [{ scaleX: sweep.value }],
  }));

  const windowStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, windows.value),
    transform: [{ scale: windows.value }],
  }));

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - draw.value),
  }));

  const irisStyle = useAnimatedStyle(() => ({ transform: [{ scale: irisScale.value }] }));
  const canvasStyle = useAnimatedStyle(() => ({ transform: [{ scale: canvasScale.value }] }));

  if (!mounted) return null;

  return (
    <Animated.View
      pointerEvents={exiting.current ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, overlayStyle, styles.container]}
    >
      <StatusBar barStyle="light-content" />

      {/* Ambient orange glow */}
      <Animated.View style={[ambientStyle, styles.ambientGlow]}>
        <Svg width={GLOW_SIZE} height={GLOW_SIZE}>
          <Defs>
            <RadialGradient id="splashGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={brand.orange} stopOpacity={0.3} />
              <Stop offset="45%" stopColor={brand.orange} stopOpacity={0.1} />
              <Stop offset="100%" stopColor={brand.orange} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#splashGlow)" />
        </Svg>
      </Animated.View>

      {/* Wordmark + tagline */}
      <Animated.View style={[brandStyle, styles.centerContent]}>
        <View style={styles.wordmarkRow}>
          {/* Hairline that sweeps across behind the letters */}
          <Animated.View style={[styles.sweepLine, { width: width * 0.7, left: -width * 0.1 }, sweepStyle]} />

          <Glyph index={0} reduceMotion={reduceMotion}>
            <Text style={styles.letterWhite}>N</Text>
          </Glyph>

          {/* Chevron 'A' */}
          <Glyph index={1} reduceMotion={reduceMotion} style={styles.letterA}>
            <Svg width={24} height={30} viewBox="0 0 24 30" fill="none">
              <Path
                d="M 3 28 L 12 3 L 21 28"
                stroke={brand.white}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Glyph>

          {/* Signature house 'H': drawn stroke by stroke, then its windows light up */}
          <Glyph index={2} reduceMotion={reduceMotion} style={styles.houseH}>
            <Svg width={34} height={38} viewBox="0 0 34 38" fill="none">
              <DrawnStroke d="M 2 15 L 17 3 L 32 15" draw={draw} strokeWidth={3.8} />
              <DrawnStroke d="M 6 34 L 6 13" draw={draw} strokeWidth={3.8} />
              <DrawnStroke d="M 28 34 L 28 13" draw={draw} strokeWidth={3.8} />
              <DrawnStroke d="M 6 24 L 28 24" draw={draw} strokeWidth={2.5} opacity={0.6} />
            </Svg>
            <Animated.View style={[styles.windowPanes, windowStyle]}>
              <Svg width={34} height={38} viewBox="0 0 34 38" fill="none">
                <Rect x={12} y={10} width={4} height={4} rx={0.5} fill={brand.white} />
                <Rect x={18} y={10} width={4} height={4} rx={0.5} fill={brand.white} />
                <Rect x={12} y={16} width={4} height={4} rx={0.5} fill={brand.white} />
                <Rect x={18} y={16} width={4} height={4} rx={0.5} fill={brand.white} />
              </Svg>
            </Animated.View>
          </Glyph>

          {/* Orange ring 'O', drawn clockwise from the top */}
          <Glyph index={3} reduceMotion={reduceMotion} style={styles.ringO}>
            <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
              <AnimatedCircle
                cx={14}
                cy={14}
                r={RING_RADIUS}
                stroke={brand.orange}
                strokeWidth={4.8}
                strokeLinecap="round"
                strokeDasharray={RING_LENGTH}
                animatedProps={ringProps}
                transform="rotate(-90 14 14)"
              />
            </Svg>
          </Glyph>

          <Glyph index={4} reduceMotion={reduceMotion}>
            <Text style={styles.letterWhite}>M</Text>
          </Glyph>
        </View>

        {/* Tagline */}
        <Animated.View style={[subStyle, styles.subRow]}>
          <Text style={styles.subText}>
            CONNECTED <Text style={styles.subAccent}>COMMUNITY</Text>
          </Text>
        </Animated.View>
      </Animated.View>

      {/* Iris reveal: orange first, then the app canvas colour through it */}
      <Animated.View pointerEvents="none" style={[styles.iris, { backgroundColor: brand.orange }, irisStyle]} />
      <Animated.View pointerEvents="none" style={[styles.iris, { backgroundColor: colors.background }, canvasStyle]} />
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
    width: GLOW_SIZE,
    height: GLOW_SIZE,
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
  sweepLine: {
    position: 'absolute',
    height: 1,
    top: '50%',
    backgroundColor: brand.white,
  },
  windowPanes: {
    position: 'absolute',
    top: 0,
    left: 1,
    width: 34,
    height: 38,
  },
  ringO: {
    width: 28,
    height: 28,
    marginHorizontal: 2,
    shadowColor: brand.orange,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 12,
  },
  iris: {
    position: 'absolute',
    width: IRIS_SIZE,
    height: IRIS_SIZE,
    borderRadius: IRIS_SIZE / 2,
    zIndex: 50,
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
  subRow: {
    marginTop: 14,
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
});

export default AnimatedSplash;