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
  useFrameCallback,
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

// Timing: entrance ~380ms, then (once the app is ready) jump + splash to white ~700ms.
const ENTRANCE_MS = 380;
const IS_TEST = process.env.NODE_ENV === 'test';
const JUMP_WHITE_MS = 560;
const JUMP_TOTAL_MS = 760;
const SMOOTH_FRAMES_NEEDED = 8; // ~130ms of smooth UI frames
const SMOOTH_WAIT_CAP_MS = 2500;
// Reduce Motion: static logo, then white.
const MIN_VISIBLE_MS = 1150;
// Ceiling: if auth is still not ready by now, run the jump anyway.
const MAX_VISIBLE_MS = 1700;
const EXIT_MS = 220;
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
 * Choreography (fast):
 * 1. 3D N ribbon pops into place, the orange ball lands above it, wordmark reveals (0–380ms).
 * 2. As soon as the UI is rendering smoothly, the ball crouches and jumps high above the N
 *    with a 3D spin, then bursts: an orange ring ripples out and white floods the screen (~700ms).
 * 3. The white screen holds until auth is ready, then dissolves to reveal the app.
 * 5. Once auth is initialized, the white screen dissolves cleanly to reveal the Sign-In page.
 */
export function AnimatedSplash() {
  const isInitialized = useSelector((state: any) => !!state.auth?.isInitialized);
  const [mounted, setMounted] = React.useState(true);
  const [minElapsed, setMinElapsed] = React.useState(false);
  const [maxElapsed, setMaxElapsed] = React.useState(false);
  const [isExiting, setIsExiting] = React.useState(false);
  const [isWhitePhase, setIsWhitePhase] = React.useState(false);
  const [entranceDone, setEntranceDone] = React.useState(false);
  const jumpStartedRef = React.useRef(false);
  const jumpTimersRef = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  const unmountedRef = React.useRef(false);
  const jumpFired = useSharedValue(false);
  const jumpDone = useSharedValue(false);
  const whiteSent = useSharedValue(false);
  const smoothFrames = useSharedValue(0);
  const splashStartTs = useSharedValue(0);
  const jumpStartTs = useSharedValue(0);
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
  const splashRingOp = useSharedValue(0);
  const splashRingScale = useSharedValue(0.6);

  // ── Wordmark + Tagline ───────────────────────────────────────────────────────
  const wordmarkOp = useSharedValue(reduceMotion ? 1 : 0);
  const wordmarkTy = useSharedValue(reduceMotion ? 0 : 12);
  const taglineOp = useSharedValue(reduceMotion ? 1 : 0);

  // ── Exit ─────────────────────────────────────────────────────────────────────
  const overlayOp = useSharedValue(1);
  const exitSc = useSharedValue(1);

  // Phase 1 — entrance (runs at mount): N ribbon + ball land, wordmark reveals.
  React.useEffect(() => {
    if (reduceMotion) {
      const whiteTimer = setTimeout(() => {
        setIsWhitePhase(true);
        whiteScreenOp.value = withTiming(1, { duration: 200, reduceMotion: ReduceMotion.Never });
      }, 800);
      const minTimer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
      const maxTimer = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);
      return () => {
        clearTimeout(whiteTimer);
        clearTimeout(minTimer);
        clearTimeout(maxTimer);
      };
    }

    glowOp.value = withTiming(0.65, { duration: 220, easing: easeOutCubic });
    nOp.value = withTiming(1, { duration: 220, easing: easeOutCubic });
    nScale.value = withSpring(1, { damping: 15, stiffness: 240, mass: 0.6 });
    nTy.value = withSpring(0, { damping: 15, stiffness: 240, mass: 0.6 });
    nRotX.value = withSpring(0, { damping: 15, stiffness: 220, mass: 0.6 });
    nRotY.value = withSpring(0, { damping: 15, stiffness: 220, mass: 0.6 });

    orbOp.value = withDelay(60, withTiming(1, { duration: 180, easing: easeOutCubic }));
    orbTy.value = withDelay(60, withSpring(0, { damping: 14, stiffness: 260, mass: 0.55 }));
    orbScaleX.value = withDelay(60, withSpring(1, { damping: 14, stiffness: 260, mass: 0.55 }));
    orbScaleY.value = withDelay(60, withSpring(1, { damping: 14, stiffness: 260, mass: 0.55 }));
    orbRotY.value = withDelay(60, withSpring(0, { damping: 14, stiffness: 220 }));

    wordmarkOp.value = withDelay(150, withTiming(1, { duration: 200, easing: easeOutCubic }));
    wordmarkTy.value = withDelay(150, withSpring(0, { damping: 15, stiffness: 200 }));
    taglineOp.value = withDelay(260, withTiming(1, { duration: 180, easing: easeOutCubic }));

    const entranceTimer = setTimeout(() => setEntranceDone(true), ENTRANCE_MS);
    // Safety ceiling: never hold the splash forever if auth stalls.
    const maxTimer = setTimeout(() => setMaxElapsed(true), MAX_VISIBLE_MS);
    return () => {
      clearTimeout(entranceTimer);
      clearTimeout(maxTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  // Phase 2 — jump + splash. Driven from the UI thread (see useFrameCallback below) so a busy
  // JS thread during app start-up cannot delay it (package.json enables Reanimated's
  // IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS so these transform/opacity updates paint even while
  // React is committing the first screen underneath), and it waits for smooth UI frames so the
  // first heavy screen mount underneath cannot freeze (and hide) the jump.
  const runJump = () => {
    'worklet';
    // Ball crouches, then jumps high above the N with a 3D spin (0–390ms)
    orbTy.value = withSequence(
      withTiming(10, { duration: 90, easing: easeInOutCubic }),
      withTiming(-132, { duration: 300, easing: easeJump }),
    );
    orbScaleX.value = withSequence(
      withTiming(1.16, { duration: 90, easing: easeInOutCubic }),
      withTiming(0.9, { duration: 90, easing: easeOutCubic }),
      withTiming(1.25, { duration: 210, easing: easeOutCubic }),
      // Splash burst at the apex
      withTiming(3.4, { duration: 200, easing: easeInOutCubic }),
    );
    orbScaleY.value = withSequence(
      withTiming(0.84, { duration: 90, easing: easeInOutCubic }),
      withTiming(1.18, { duration: 90, easing: easeOutCubic }),
      withTiming(1.25, { duration: 210, easing: easeOutCubic }),
      withTiming(3.4, { duration: 200, easing: easeInOutCubic }),
    );
    orbRotY.value = withTiming(360, { duration: 380, easing: easeOutCubic });
    orbRotX.value = withSequence(
      withTiming(14, { duration: 90, easing: easeInOutCubic }),
      withTiming(-18, { duration: 240, easing: easeOutCubic }),
      withTiming(0, { duration: 160, easing: easeOutCubic }),
    );
    orbRotZ.value = withSequence(
      withTiming(-6, { duration: 90, easing: easeInOutCubic }),
      withTiming(8, { duration: 240, easing: easeOutCubic }),
      withTiming(0, { duration: 160, easing: easeOutCubic }),
    );

    // N recoils as the ball pushes off
    nScale.value = withSequence(
      withTiming(0.95, { duration: 90, easing: easeInOutCubic }),
      withSpring(1, { damping: 12, stiffness: 240, mass: 0.6 }),
    );
    nTy.value = withSequence(
      withTiming(5, { duration: 90, easing: easeInOutCubic }),
      withSpring(0, { damping: 12, stiffness: 240, mass: 0.6 }),
    );
    glowOp.value = withTiming(1, { duration: 260, easing: easeOutCubic });
    glowScale.value = withTiming(1.45, { duration: 360, easing: easeOutCubic });

    // Splash: orange ring ripples out, white burst floods the screen (370–700ms)
    splashRingOp.value = withDelay(
      370,
      withSequence(withTiming(1, { duration: 60 }), withTiming(0, { duration: 320, easing: easeOutCubic })),
    );
    splashRingScale.value = withDelay(370, withTiming(9, { duration: 380, easing: easeOutCubic }));
    bloomOp.value = withDelay(390, withTiming(1, { duration: 100, easing: easeOutCubic }));
    bloomScale.value = withDelay(390, withTiming(16, { duration: 320, easing: easeOutCubic }));
    whiteScreenOp.value = withDelay(540, withTiming(1, { duration: 160, easing: easeOutCubic }));
  };

  // Jest has no frame loop: run the jump from JS once the entrance timer fires.
  React.useEffect(() => {
    if (!IS_TEST || reduceMotion || jumpStartedRef.current || !entranceDone) return;
    jumpStartedRef.current = true;
    runJump();
    jumpTimersRef.current.push(setTimeout(() => setIsWhitePhase(true), JUMP_WHITE_MS));
    jumpTimersRef.current.push(setTimeout(() => setMinElapsed(true), JUMP_TOTAL_MS));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion, entranceDone]);

  const markWhite = React.useCallback(() => setIsWhitePhase(true), []);
  const markJumpDone = React.useCallback(() => setMinElapsed(true), []);

  // UI-thread driver: after the entrance, wait for a run of smooth frames (or the cap),
  // then play the jump + splash and report its progress back to JS.
  useFrameCallback((frame) => {
    'worklet';
    if (reduceMotion || IS_TEST || jumpDone.value) return;
    const now = frame.timestamp;
    if (splashStartTs.value === 0) splashStartTs.value = now;

    if (!jumpFired.value) {
      const dt = frame.timeSincePreviousFrame;
      smoothFrames.value = dt != null && dt <= 34 ? smoothFrames.value + 1 : 0;
      const sinceStart = now - splashStartTs.value;
      if (
        (sinceStart >= ENTRANCE_MS && smoothFrames.value >= SMOOTH_FRAMES_NEEDED) ||
        sinceStart >= SMOOTH_WAIT_CAP_MS
      ) {
        jumpFired.value = true;
        jumpStartTs.value = now;
        runJump();
      }
      return;
    }

    const sinceJump = now - jumpStartTs.value;
    if (!whiteSent.value && sinceJump >= JUMP_WHITE_MS) {
      whiteSent.value = true;
      runOnJS(markWhite)();
    }
    if (sinceJump >= JUMP_TOTAL_MS) {
      jumpDone.value = true;
      runOnJS(markJumpDone)();
    }
  });

  React.useEffect(
    () => () => {
      unmountedRef.current = true;
      jumpTimersRef.current.forEach(clearTimeout);
    },
    [],
  );

  // ── Exit transition: white screen fades out to reveal Sign-In / Home screen ──
  React.useEffect(() => {
    if (exitingRef.current || !(minElapsed && (isInitialized || maxElapsed))) return;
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

  const splashRingStyle = useAnimatedStyle(() => ({
    opacity: splashRingOp.value,
    transform: [{ scale: splashRingScale.value }],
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
            <Animated.View style={[styles.splashRing, splashRingStyle]} />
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
  splashRing: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: SPLASH_ORANGE,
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
