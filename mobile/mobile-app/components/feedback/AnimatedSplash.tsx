import * as React from 'react';
import {
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useSelector } from 'react-redux';

const SPLASH_NAVY = '#101D35';
const SPLASH_ORANGE = '#FF8A24';
const SPLASH_WHITE = '#FFFFFF';
const SPLASH_TAGLINE_MUTED = 'rgba(255,255,255,0.72)';

// Timing budget: ~2.15s total choreography (entrance -> 3D orb jump -> white screen -> reveal sign-in)
const MIN_VISIBLE_MS = 2150;
const MAX_VISIBLE_MS = 2600;
const EXIT_MS = 280;
const REDUCE_MOTION_EXIT_MS = 200;
const FAILSAFE_BUFFER_MS = 350;

// Official 3D emblem layer dimensions (545 x 573 aspect ratio)
const LOGO_WIDTH = 152;
const LOGO_HEIGHT = Math.round(LOGO_WIDTH * (573 / 545)); // 160
const GLOW_SIZE = 320;

// Exact geometric center of the orange orb inside the 545x573 canvas: (0.811, 0.209)
// Shifting the pivot wrapper puts (0, 0) transform origin directly on the orb's center.
const ORB_PIVOT_DX = (0.811 - 0.5) * LOGO_WIDTH;
const ORB_PIVOT_DY = (0.209 - 0.5) * LOGO_HEIGHT;

const easeOutCubic = Easing.bezier(0.22, 1, 0.36, 1);
const easeInOutCubic = Easing.bezier(0.65, 0, 0.35, 1);
const easeJump = Easing.bezier(0.18, 0.88, 0.32, 1);
const easeExit = Easing.bezier(0.4, 0, 0.2, 1);

const LOGO_FULL_SOURCE = require('../../assets/images/nahom_splash_logo.png');
const LOGO_N_SOURCE = require('../../assets/images/nahom_splash_n.png');
const LOGO_ORB_SOURCE = require('../../assets/images/nahom_splash_orb.png');

function NahomWordmark() {
  return (
    <View
      testID="splash-wordmark"
      style={styles.wordmarkRow}
      accessibilityRole="header"
      accessibilityLabel="NAHOM"
    >
      <Text style={styles.letterWhite}>N</Text>
      <View style={styles.letterA}>
        <Svg width={22} height={27} viewBox="0 0 24 30" fill="none">
          <Path
            d="M 3 28 L 12 3 L 21 28"
            stroke={SPLASH_WHITE}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <View style={styles.houseH}>
        <Svg width={30} height={34} viewBox="0 0 34 38" fill="none">
          <Path
            d="M 2 15 L 17 3 L 32 15"
            stroke={SPLASH_ORANGE}
            strokeWidth={3.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M 6 34 L 6 13" stroke={SPLASH_ORANGE} strokeWidth={3.8} strokeLinecap="round" />
          <Path d="M 28 34 L 28 13" stroke={SPLASH_ORANGE} strokeWidth={3.8} strokeLinecap="round" />
          <Path d="M 6 24 L 28 24" stroke={SPLASH_ORANGE} strokeWidth={2.5} strokeLinecap="round" opacity={0.75} />
          <Rect x={12} y={10} width={4} height={4} rx={0.5} fill={SPLASH_WHITE} />
          <Rect x={18} y={10} width={4} height={4} rx={0.5} fill={SPLASH_WHITE} />
          <Rect x={12} y={16} width={4} height={4} rx={0.5} fill={SPLASH_WHITE} />
          <Rect x={18} y={16} width={4} height={4} rx={0.5} fill={SPLASH_WHITE} />
        </Svg>
      </View>
      <View style={styles.ringO}>
        <Svg width={25} height={25} viewBox="0 0 28 28" fill="none">
          <Circle cx={14} cy={14} r={11.4} stroke={SPLASH_ORANGE} strokeWidth={4.8} />
        </Svg>
      </View>
      <Text style={styles.letterWhite}>M</Text>
    </View>
  );
}

/**
 * 3D Nahom Launch Splash
 *
 * Choreography:
 * 1. 3D N ribbon tilts into place and the 3D orange ball settles above it (0–680ms).
 * 2. Wordmark & tagline reveal underneath (280–680ms).
 * 3. Orange ball anticipates downward, then jumps high in 3D with perspective spin & depth surge (720–1480ms).
 * 4. Radiant bloom expands into a clean white screen (1420–1760ms) and holds briefly.
 * 5. Once auth is initialized, the white screen dissolves cleanly to reveal the Sign-In page.
 */
export function AnimatedSplash() {
  const isInitialized = useSelector((state: any) => !!state.auth?.isInitialized);
  const [mounted, setMounted] = React.useState(true);
  const [minElapsed, setMinElapsed] = React.useState(false);
  const [maxElapsed, setMaxElapsed] = React.useState(false);
  const [isExiting, setIsExiting] = React.useState(false);
  const [isWhitePhase, setIsWhitePhase] = React.useState(false);
  const exitingRef = React.useRef(false);
  const reduceMotion = useReducedMotion();

  const unmount = React.useCallback(() => setMounted(false), []);

  // ── 3D N Ribbon Shared Values ────────────────────────────────────────────────
  const nOp = useSharedValue(0);
  const nScale = useSharedValue(reduceMotion ? 1 : 0.72);
  const nTy = useSharedValue(reduceMotion ? 0 : 18);
  const nRotX = useSharedValue(reduceMotion ? 0 : 18);
  const nRotY = useSharedValue(reduceMotion ? 0 : -28);

  // ── 3D Orange Ball Shared Values (pivoted at orb center) ─────────────────────
  const orbOp = useSharedValue(0);
  const orbTy = useSharedValue(reduceMotion ? 0 : -46);
  const orbScaleX = useSharedValue(reduceMotion ? 1 : 0.45);
  const orbScaleY = useSharedValue(reduceMotion ? 1 : 0.45);
  const orbRotX = useSharedValue(0);
  const orbRotY = useSharedValue(reduceMotion ? 0 : 40);
  const orbRotZ = useSharedValue(0);

  // ── Ambient Glow + White Screen Transition ───────────────────────────────────
  const glowOp = useSharedValue(reduceMotion ? 0.55 : 0);
  const glowScale = useSharedValue(1);
  const bloomOp = useSharedValue(0);
  const bloomScale = useSharedValue(0.2);
  const whiteScreenOp = useSharedValue(0);

  // ── Wordmark + Tagline ───────────────────────────────────────────────────────
  const wordmarkOp = useSharedValue(reduceMotion ? 1 : 0);
  const wordmarkTy = useSharedValue(reduceMotion ? 0 : 12);
  const taglineOp = useSharedValue(reduceMotion ? 1 : 0);

  // ── Exit ─────────────────────────────────────────────────────────────────────
  const overlayOp = useSharedValue(1);
  const exitSc = useSharedValue(1);

  React.useEffect(() => {
    if (reduceMotion) {
      const whiteTimer = setTimeout(() => {
        setIsWhitePhase(true);
        whiteScreenOp.value = withTiming(1, { duration: 240, reduceMotion: ReduceMotion.Never });
      }, 1500);
      const minTimer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
      const maxTimer = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);
      return () => {
        clearTimeout(whiteTimer);
        clearTimeout(minTimer);
        clearTimeout(maxTimer);
      };
    }

    // 1. Ambient glow & 3D N ribbon entrance (0–580ms)
    glowOp.value = withSequence(
      withTiming(0.65, { duration: 360, easing: easeOutCubic }),
      withDelay(420, withTiming(1, { duration: 420, easing: easeOutCubic })),
    );
    glowScale.value = withDelay(
      760,
      withTiming(1.45, { duration: 640, easing: easeOutCubic }),
    );

    nOp.value = withTiming(1, { duration: 380, easing: easeOutCubic });
    nScale.value = withSequence(
      withSpring(1, { damping: 14, stiffness: 150, mass: 0.75 }),
      // Subtle recoil when the orange ball pushes off
      withDelay(240, withTiming(0.96, { duration: 140, easing: easeInOutCubic })),
      withSpring(1, { damping: 12, stiffness: 180, mass: 0.7 }),
    );
    nTy.value = withSequence(
      withSpring(0, { damping: 14, stiffness: 150, mass: 0.75 }),
      withDelay(240, withTiming(4, { duration: 140, easing: easeInOutCubic })),
      withSpring(0, { damping: 12, stiffness: 180, mass: 0.7 }),
    );
    nRotX.value = withSequence(
      withSpring(0, { damping: 14, stiffness: 140, mass: 0.8 }),
      withDelay(240, withTiming(8, { duration: 140, easing: easeInOutCubic })),
      withSpring(0, { damping: 12, stiffness: 160, mass: 0.75 }),
    );
    nRotY.value = withSpring(0, { damping: 14, stiffness: 140, mass: 0.8 });

    // 2. Orange ball drops into place above N (120–620ms), then crouches & JUMPS in 3D (700–1480ms)
    orbOp.value = withDelay(100, withTiming(1, { duration: 300, easing: easeOutCubic }));

    orbTy.value = withDelay(
      100,
      withSequence(
        // Drop onto perch above N
        withSpring(0, { damping: 12, stiffness: 160, mass: 0.7 }),
        // Anticipation crouch (starts ~700ms)
        withDelay(180, withTiming(10, { duration: 140, easing: easeInOutCubic })),
        // High 3D jump upward above logo
        withTiming(-112, { duration: 420, easing: easeJump }),
        // Surge forward slightly at apex before white flash
        withTiming(-126, { duration: 220, easing: easeOutCubic }),
      ),
    );

    orbScaleX.value = withDelay(
      100,
      withSequence(
        withSpring(1, { damping: 12, stiffness: 160, mass: 0.7 }),
        // Squash horizontally during crouch
        withDelay(180, withTiming(1.14, { duration: 140, easing: easeInOutCubic })),
        // Stretch vertically at takeoff, then expand toward camera in 3D
        withTiming(0.92, { duration: 120, easing: easeOutCubic }),
        withTiming(1.55, { duration: 300, easing: easeOutCubic }),
        withTiming(2.9, { duration: 240, easing: easeInOutCubic }),
      ),
    );

    orbScaleY.value = withDelay(
      100,
      withSequence(
        withSpring(1, { damping: 12, stiffness: 160, mass: 0.7 }),
        // Squash vertically during crouch
        withDelay(180, withTiming(0.86, { duration: 140, easing: easeInOutCubic })),
        // Stretch vertically at takeoff, then expand toward camera in 3D
        withTiming(1.16, { duration: 120, easing: easeOutCubic }),
        withTiming(1.55, { duration: 300, easing: easeOutCubic }),
        withTiming(2.9, { duration: 240, easing: easeInOutCubic }),
      ),
    );

    orbRotY.value = withDelay(
      100,
      withSequence(
        withSpring(0, { damping: 13, stiffness: 140 }),
        // 360° 3D spin during jump
        withDelay(320, withTiming(360, { duration: 540, easing: easeOutCubic })),
      ),
    );

    orbRotX.value = withDelay(
      720,
      withSequence(
        withTiming(14, { duration: 140, easing: easeInOutCubic }),
        withTiming(-18, { duration: 360, easing: easeOutCubic }),
        withTiming(0, { duration: 220, easing: easeOutCubic }),
      ),
    );

    orbRotZ.value = withDelay(
      720,
      withSequence(
        withTiming(-6, { duration: 140, easing: easeInOutCubic }),
        withTiming(8, { duration: 360, easing: easeOutCubic }),
        withTiming(0, { duration: 220, easing: easeOutCubic }),
      ),
    );

    // 3. Wordmark & tagline reveal (280–680ms)
    wordmarkOp.value = withDelay(280, withTiming(1, { duration: 260, easing: easeOutCubic }));
    wordmarkTy.value = withDelay(280, withSpring(0, { damping: 15, stiffness: 150 }));
    taglineOp.value = withDelay(440, withTiming(1, { duration: 240, easing: easeOutCubic }));

    // 4. Radiant white bloom from the jumping ball's apex -> pure white screen (1320–1720ms)
    bloomOp.value = withDelay(
      1260,
      withTiming(1, { duration: 240, easing: easeOutCubic }),
    );
    bloomScale.value = withDelay(
      1260,
      withTiming(14, { duration: 420, easing: easeInOutCubic }),
    );

    whiteScreenOp.value = withDelay(
      1420,
      withTiming(1, { duration: 280, easing: easeOutCubic }),
    );

    const whiteTimer = setTimeout(() => setIsWhitePhase(true), 1520);
    const minTimer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const maxTimer = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);
    return () => {
      clearTimeout(whiteTimer);
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  // ── Exit transition: white screen fades out to reveal Sign-In / Home screen ──
  React.useEffect(() => {
    if (exitingRef.current || !((isInitialized && minElapsed) || maxElapsed)) return;
    exitingRef.current = true;
    setIsExiting(true);

    const exitDuration = reduceMotion ? REDUCE_MOTION_EXIT_MS : EXIT_MS;
    const failsafe = setTimeout(unmount, exitDuration + FAILSAFE_BUFFER_MS);

    if (reduceMotion) {
      overlayOp.value = withTiming(
        0,
        { duration: REDUCE_MOTION_EXIT_MS, reduceMotion: ReduceMotion.Never },
        (ok) => {
          if (ok) runOnJS(unmount)();
        },
      );
    } else {
      exitSc.value = withTiming(1.02, { duration: EXIT_MS, easing: easeExit });
      overlayOp.value = withTiming(
        0,
        { duration: EXIT_MS, easing: easeExit },
        (ok) => {
          if (ok) runOnJS(unmount)();
        },
      );
    }
    return () => clearTimeout(failsafe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitialized, minElapsed, maxElapsed, reduceMotion, unmount]);

  // ── Animated Styles ──────────────────────────────────────────────────────────
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOp.value,
  }));

  const compositionStyle = useAnimatedStyle(() => ({
    transform: [{ scale: exitSc.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOp.value,
    transform: [{ scale: glowScale.value }],
  }));

  const nStyle = useAnimatedStyle(() => ({
    opacity: nOp.value,
    transform: [
      { perspective: 900 },
      { translateY: nTy.value },
      { rotateX: `${nRotX.value}deg` },
      { rotateY: `${nRotY.value}deg` },
      { scale: nScale.value },
    ],
  }));

  const orbStyle = useAnimatedStyle(() => ({
    opacity: orbOp.value,
    transform: [
      { perspective: 900 },
      { translateY: orbTy.value },
      { rotateX: `${orbRotX.value}deg` },
      { rotateY: `${orbRotY.value}deg` },
      { rotateZ: `${orbRotZ.value}deg` },
      { scaleX: orbScaleX.value },
      { scaleY: orbScaleY.value },
    ],
  }));

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloomOp.value,
    transform: [{ scale: bloomScale.value }],
  }));

  const whiteScreenStyle = useAnimatedStyle(() => ({
    opacity: whiteScreenOp.value,
  }));

  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOp.value,
    transform: [{ translateY: wordmarkTy.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOp.value,
  }));

  if (!mounted) return null;

  return (
    <Animated.View
      testID="animated-splash"
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.container, overlayStyle]}
      accessibilityViewIsModal
    >
      <StatusBar barStyle={isWhitePhase ? 'dark-content' : 'light-content'} />

      <Animated.View style={[styles.centerContent, compositionStyle]}>
        {/* Ambient orange glow behind the 3D emblem */}
        <Animated.View style={[styles.glow, glowStyle]} pointerEvents="none">
          <Svg width={GLOW_SIZE} height={GLOW_SIZE}>
            <Defs>
              <RadialGradient id="splashGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={SPLASH_ORANGE} stopOpacity={0.34} />
                <Stop offset="48%" stopColor={SPLASH_ORANGE} stopOpacity={0.12} />
                <Stop offset="100%" stopColor={SPLASH_ORANGE} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW_SIZE / 2} cy={GLOW_SIZE / 2} r={GLOW_SIZE / 2} fill="url(#splashGlow)" />
          </Svg>
        </Animated.View>

        {/* 3D Logo Stage: N ribbon + separately articulated jumping orange orb */}
        <View style={styles.logoStage}>
          {/* Static composite fallback (active for Reduce Motion; kept accessible for screen readers) */}
          <Image
            testID="splash-logo-full"
            source={LOGO_FULL_SOURCE}
            resizeMode="contain"
            accessibilityLabel="NAHOM logo"
            style={[
              styles.logoImage,
              { opacity: reduceMotion ? 1 : 0 },
            ]}
          />

          {/* 3D N Ribbon Layer */}
          <Animated.View
            style={[styles.layerFill, nStyle]}
            pointerEvents="none"
          >
            <Image
              testID="splash-logo-n"
              source={LOGO_N_SOURCE}
              resizeMode="contain"
              accessible={false}
              style={styles.logoImage}
            />
          </Animated.View>

          {/* 3D Jumping Orange Ball Layer (pivot aligned exactly to orb center) */}
          <Animated.View
            style={[
              styles.layerFill,
              { left: ORB_PIVOT_DX, top: ORB_PIVOT_DY },
              orbStyle,
            ]}
            pointerEvents="none"
          >
            {/* Expanding white-hot bloom emanating from the jumping orb */}
            <Animated.View style={[styles.orbBloom, bloomStyle]} />
            <Image
              testID="splash-logo-orb"
              source={LOGO_ORB_SOURCE}
              resizeMode="contain"
              accessible={false}
              style={[
                styles.logoImage,
                { left: -ORB_PIVOT_DX, top: -ORB_PIVOT_DY },
              ]}
            />
          </Animated.View>
        </View>

        {/* NAHOM Wordmark */}
        <Animated.View style={[styles.wordmarkContainer, wordmarkStyle]}>
          <NahomWordmark />
        </Animated.View>

        {/* Tagline */}
        <Animated.View testID="splash-tagline" style={[styles.taglineContainer, taglineStyle]}>
          <Text style={styles.taglineText}>
            CONNECTED <Text style={styles.taglineAccent}>COMMUNITY</Text>
          </Text>
        </Animated.View>
      </Animated.View>

      {/* Pure White Screen Transition Layer */}
      <Animated.View
        testID="splash-white-screen"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.whiteScreen, whiteScreenStyle]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: SPLASH_NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
    overflow: 'hidden',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: GLOW_SIZE,
    height: GLOW_SIZE,
  },
  logoStage: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerFill: {
    position: 'absolute',
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  },
  orbBloom: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: SPLASH_WHITE,
  },
  whiteScreen: {
    backgroundColor: SPLASH_WHITE,
    zIndex: 20,
    elevation: 20,
  },
  wordmarkContainer: {
    marginTop: 22,
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  letterWhite: {
    fontSize: 32,
    fontFamily: 'HankenGrotesk_800ExtraBold',
    color: SPLASH_WHITE,
    lineHeight: 36,
    letterSpacing: 1,
  },
  letterA: {
    width: 24,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  houseH: {
    width: 32,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 1,
  },
  ringO: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 1,
  },
  taglineContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  taglineText: {
    fontSize: 10.5,
    fontFamily: 'HankenGrotesk_800ExtraBold',
    letterSpacing: 4.5,
    color: SPLASH_TAGLINE_MUTED,
    textTransform: 'uppercase',
  },
  taglineAccent: {
    color: SPLASH_ORANGE,
    letterSpacing: 4,
  },
});

export default AnimatedSplash;
