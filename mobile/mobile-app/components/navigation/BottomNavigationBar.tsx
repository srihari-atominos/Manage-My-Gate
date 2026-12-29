import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Platform,
  Pressable,
  LayoutChangeEvent,
  Keyboard,
  AppState,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from 'react-native-svg';
import { usePathname, useSegments } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  useReducedMotion,
  ReduceMotion,
  runOnJS,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../../lib/theme/useTheme';
import { elevation, motion } from '../../lib/theme/tokens';
import { useBottomNavScroll, useBottomNavCompact } from './BottomNavScrollContext';
import { type MainTab, type MainTabKey } from './tabConfig';
import { TabGlyph } from './TabGlyph';
import { useAllowedMainTabs } from './useAllowedMainTabs';
import { useTranslation } from '../../src/utils/i18n';
import { uiScale } from '../../src/utils/uiScale';

export type { MainTabKey };

const normalizeRoute = (path: string): string => {
  if (!path) return '';
  return path
    .replace(/\/\([^)]+\)/g, '')
    .replace(/\/index$/, '')
    .replace(/\/$/, '') || '/';
};

type TabItem = MainTab;

/** Dock geometry: every tab is 62 wide x 40 high; the pill is 46 high (40 + 3 padding each side). */
// iPad gets a wider, taller dock (bigger touch targets); uiScale is 1 elsewhere.
const isPadDock = uiScale > 1;
const TAB_W = isPadDock ? 96 : 62;
const TAB_H = isPadDock ? 54 : 40;
const PILL_PAD = 3;
const PILL_H = TAB_H + PILL_PAD * 2;
const DOCK_ICON = isPadDock ? 26 : 20;
const DOCK_LABEL = isPadDock ? 13 : 10;

/**
 * The dock is frosted glass that matches the canvas: near-white in light,
 * near-black in dark, with the content scrolling under it. It is one of the
 * few things in the app that genuinely floats, so it keeps a hairline edge
 * and a real shadow while the page stays flat.
 */
// Liquid glass. The dock is a lens, not a panel: the page is meant to be
// legible through it, slightly lifted and brightened, with light collecting
// along the rim. Four layers, in order, and the order is the whole trick:
//   1. an ultra-thin system blur        — what you see through
//   2. a vertical sheen, light at top   — the body of the glass
//   3. a specular rim, brightest top-left, fading by the bottom-right
//   4. a hairline containment edge      — stops the pill dissolving on white
// A partial fill over the blur keeps labels readable above dark photos.
// Android has no live blur here, so its fill carries more of the separation.
const canBlur = Platform.OS !== 'android';
const DOCK_FILL_LIGHT = canBlur ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.88)';
const DOCK_FILL_DARK = canBlur ? 'rgba(22,24,27,0.6)' : 'rgba(28,31,36,0.9)';
// The containment hairline: barely there, but a near-transparent pill on a
// white canvas has no silhouette at all without it.
const DOCK_EDGE_LIGHT = 'rgba(20,22,26,0.09)';
const DOCK_EDGE_DARK = 'rgba(255,255,255,0.12)';

// The highlight behind the active tab: a neutral lens, as on the native bar.
const DOCK_HIGHLIGHT_LIGHT = 'rgba(20,22,26,0.08)';
const DOCK_HIGHLIGHT_DARK = 'rgba(255,255,255,0.14)';

/**
 * The sheen and the specular rim, drawn as one SVG over the blur.
 *
 * `width` is measured rather than assumed: the gradients are horizontal as
 * well as vertical, so stretching a fixed-width drawing would skew where the
 * highlight lands. Until the pill has been laid out, nothing is drawn.
 */
const GlassEdge = ({ isDark, width }: { isDark: boolean; width: number }) => {
  if (width <= 0) return null;
  const h = PILL_H;
  const r = h / 2;
  const inset = StyleSheet.hairlineWidth / 2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={h}>
        <Defs>
          {/* Body of the glass: brightest along the top edge, gone by halfway.
              This is what gives the surface thickness — without it the blur
              reads as a hole cut in the page rather than something lying on it. */}
          <SvgLinearGradient id="dockSheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={isDark ? 0.14 : 0.5} />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={isDark ? 0.03 : 0.12} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgLinearGradient>

          {/* Specular rim. Light arrives from the top-left, so the stroke is
              near-white there and fades to nothing by the bottom-right — a rim
              of even brightness all the way round reads as a drawn outline,
              which is exactly the look this replaces. */}
          <SvgLinearGradient id="dockRim" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={isDark ? 0.55 : 0.95} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={isDark ? 0.3 : 0.6} />
            <Stop offset="0.65" stopColor="#FFFFFF" stopOpacity={isDark ? 0.08 : 0.16} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>

        <Rect x={0} y={0} width={width} height={h} rx={r} ry={r} fill="url(#dockSheen)" />

        {/* Containment hairline, then the specular rim over it. */}
        <Rect
          x={inset}
          y={inset}
          width={Math.max(width - inset * 2, 0)}
          height={h - inset * 2}
          rx={r}
          ry={r}
          fill="none"
          stroke={isDark ? DOCK_EDGE_DARK : DOCK_EDGE_LIGHT}
          strokeWidth={StyleSheet.hairlineWidth}
        />
        <Rect
          x={inset}
          y={inset}
          width={Math.max(width - inset * 2, 0)}
          height={h - inset * 2}
          rx={r}
          ry={r}
          fill="none"
          stroke="url(#dockRim)"
          strokeWidth={1}
        />
      </Svg>
    </View>
  );
};

/** Spring for the active-tab indicator. Skipped automatically when Reduce Motion is on. */
const INDICATOR_SPRING = { ...motion.spring.snappy, reduceMotion: ReduceMotion.System };

export interface BottomNavigationBarProps {
  scrollY?: SharedValue<number> | any;
  isMinimized?: boolean;
}

// ─────────────────────────────────────────────────────────────────
// TabButton
// ─────────────────────────────────────────────────────────────────
interface TabButtonProps {
  item: TabItem;
  isActive: boolean;
  onPress?: () => void;
  onPressIn?: () => void;
}

const TabButton = React.memo(function TabButton({
  item,
  isActive,
  onPress,
  onPressIn,
}: TabButtonProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const pressScale = useSharedValue(1.0);
  const reduceMotion = useReducedMotion();
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const restingScale = isActive ? 1.08 : 1;
    if (!hasMountedRef.current || reduceMotion) {
      hasMountedRef.current = true;
      pressScale.value = restingScale;
      return;
    }
    pressScale.value = isActive
      ? withSequence(
          withTiming(1.22, { duration: motion.duration.instant }),
          withSpring(restingScale, motion.spring.snappy)
        )
      : withTiming(restingScale, { duration: motion.duration.fast });
  }, [isActive, pressScale, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  // Orange when active; otherwise the page's own ink, at full strength.
  const iconColor = isActive ? colors.primary : colors.foreground;
  const label = t(item.labelKey, item.label);

  return (
    <Pressable className="active:opacity-70"
      onPress={onPress}
      onPressIn={onPressIn}
      // Touch area fills the pill's full height, so the shorter tab stays easy to hit.
      hitSlop={{ top: PILL_PAD, bottom: PILL_PAD }}
      style={{ width: TAB_W, height: TAB_H, alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={label}
    >
      <Animated.View style={[animatedStyle, { alignItems: 'center', gap: 1 }]}>
        <TabGlyph name={item.glyph ?? item.key} size={DOCK_ICON} color={iconColor} />
        <Text
          style={{
            fontSize: DOCK_LABEL,
            fontWeight: isActive ? '700' : '600',
            color: iconColor,
            letterSpacing: 0.1,
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
});

// ─────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────
let tabsPrefetched = false;

export const BottomNavigationBar: React.FC<BottomNavigationBarProps> = () => {
  const router = useRouter();
  const { width: SCREEN_WIDTH } = useWindowDimensions();
  const pathname = usePathname() || '';
  const segments = useSegments() as string[];
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const isIOS = Platform.OS === 'ios';
  const isAndroid = Platform.OS === 'android';
  const isCompact = useBottomNavCompact();
  const { setIsCompact, scrollToTop } = useBottomNavScroll();

  const allowedMainTabs = useAllowedMainTabs();

  const activeTab: MainTabKey = useMemo(() => {
    // The tab whose stack is showing, so a page opened from View All keeps View All lit.
    const owner = allowedMainTabs.find((tab) => segments?.includes(tab.group));
    if (owner) return owner.key;
    if (pathname.includes('/all-features')) return 'view_all';
    if (pathname.includes('/directory')) return 'directory';
    if (pathname.includes('/settings') && !pathname.includes('/workspace-settings')) return 'settings';
    return 'dashboard';
  }, [pathname, segments, allowedMainTabs]);

  const [selectedTabKey, setSelectedTabKey] = useState<MainTabKey>(activeTab);

  useEffect(() => {
    setSelectedTabKey(activeTab);
  }, [activeTab]);

  // Prefetch all main tab routes ONCE per app session so they're ready before tap.
  // Not per mount and not tied to `router`: prefetching changes navigation state, and this bar
  // mounts inside each screen, so repeating it remounted the Dashboard every ~2s in a loop.
  const routerRef = useRef(router);
  routerRef.current = router;
  const prefetchTabsRef = useRef(allowedMainTabs);
  useEffect(() => {
    if (tabsPrefetched) return;
    tabsPrefetched = true;
    prefetchTabsRef.current.forEach((t) => { try { routerRef.current.prefetch(t.route as any); } catch { /* ignore */ } });
  }, []);

  useEffect(() => {
    setIsCompact(false);
  }, [pathname, setIsCompact]);

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    const syncState = () => {
      const v = typeof Keyboard.isVisible === 'function' ? Keyboard.isVisible() : false;
      setIsKeyboardVisible(v);
    };
    const appSub = AppState.addEventListener('change', (s) => { if (s === 'active') syncState(); });
    return () => { showSub.remove(); hideSub.remove(); appSub.remove(); };
  }, []);

  useEffect(() => {
    if (typeof Keyboard.isVisible === 'function' && !Keyboard.isVisible()) setIsKeyboardVisible(false);
  }, [pathname]);

  // Hide animation (whole bar)
  const navTranslateY = useSharedValue(0);
  useEffect(() => {
    const shouldHide = isKeyboardVisible || isCompact;
    navTranslateY.value = withTiming(shouldHide ? (isAndroid ? 90 : 110) : 0, {
      duration: shouldHide ? 160 : 140,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isKeyboardVisible, isCompact, isAndroid, navTranslateY]);

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: navTranslateY.value }],
  }));

  // One dock, one pill: every tab of this user shares it, so the active
  // capsule can slide the whole way across. The AI assistant is not a tab — it floats over
  // the page as its own draggable button (components/ai/FloatingAiButton.tsx).
  const dockTabs = allowedMainTabs;
  const dockSlots = dockTabs.length;

  const activeIndex = useMemo(() => {
    const idx = dockTabs.findIndex((t) => t.key === selectedTabKey);
    return idx >= 0 ? idx : 0;
  }, [dockTabs, selectedTabKey]);

  // Sliding indicator state
  const [containerWidth, setContainerWidth] = useState(0);
  const activeTabRatio = useSharedValue(activeIndex);
  const pillScaleX = useSharedValue(1.0);
  const dragStartRatio = useSharedValue(activeIndex);
  const isDraggingShared = useSharedValue(false);

  useEffect(() => {
    if (!isDraggingShared.value) {
      activeTabRatio.value = withSpring(activeIndex, INDICATOR_SPRING);
      pillScaleX.value = withTiming(1, { duration: 50 });
    }
  }, [activeIndex, isDraggingShared, activeTabRatio, pillScaleX]);

  const horizontalPadding = PILL_PAD;
  const availableWidth = containerWidth > 0 ? containerWidth - horizontalPadding * 2 : 0;
  

  const slidingPillStyle = useAnimatedStyle(() => {
    const w = availableWidth / dockSlots;
    return {
      transform: [{ translateX: activeTabRatio.value * w }, { scaleX: pillScaleX.value }],
      width: w,
    };
  });

  const lastNavTimeRef = useRef<number>(0);

  const navigateToTab = useCallback((item: TabItem) => {
    // replace — no history entry, no dedup overhead, instant for tab switches
    router.replace(item.route as any);
  }, [router]);

  const handleTabPress = useCallback((item: TabItem) => {
    if (isDraggingShared.value) return;

    const currentNorm = normalizeRoute(pathname);
    const targetNorm = normalizeRoute(item.route);

    if (currentNorm === targetNorm) {
      if (typeof scrollToTop === 'function') scrollToTop(true);
      return;
    }

    const now = Date.now();
    if (now - lastNavTimeRef.current < 40) return;
    lastNavTimeRef.current = now;

    // Fire navigation FIRST — router starts processing before any state/animation work
    navigateToTab(item);

    // Then update indicator and label (UI thread / React, non-blocking)
    const targetIdx = dockTabs.findIndex((t) => t.key === item.key);
    if (targetIdx >= 0) activeTabRatio.value = withTiming(targetIdx, { duration: 80 });
    setSelectedTabKey(item.key);
  }, [isDraggingShared, pathname, activeTabRatio, navigateToTab, dockTabs, scrollToTop]);

  // Switch on touch-down, not touch-up, so the page starts loading ~100ms sooner.
  // The matching onPress is swallowed; tapping the current tab still scrolls to top on release.
  const pressInNavRef = useRef<MainTabKey | null>(null);
  const handleTabPressIn = useCallback((item: TabItem) => {
    pressInNavRef.current = null;
    if (isDraggingShared.value) return;
    if (normalizeRoute(pathname) === normalizeRoute(item.route)) return;
    handleTabPress(item);
    pressInNavRef.current = item.key;
  }, [handleTabPress, isDraggingShared, pathname]);

  const handleTabRelease = useCallback((item: TabItem) => {
    if (pressInNavRef.current === item.key) {
      pressInNavRef.current = null;
      return;
    }
    handleTabPress(item);
  }, [handleTabPress]);

  const onDragEnd = useCallback((targetIndex: number) => {
    const item = dockTabs[targetIndex];
    if (item && item.key !== selectedTabKey) {
      setSelectedTabKey(item.key);
      navigateToTab(item);
    }
  }, [navigateToTab, selectedTabKey, dockTabs]);

  const panGesture = useMemo(() => {
    return Gesture.Pan()
      .activeOffsetX([-5, 5])
      .failOffsetY([-12, 12])
      .onStart(() => {
        'worklet';
        isDraggingShared.value = true;
        dragStartRatio.value = activeTabRatio.value;
        pillScaleX.value = withTiming(1.04, { duration: 40 });
      })
      .onUpdate((event) => {
        'worklet';
        const w = availableWidth / dockSlots;
        if (w <= 0) return;
        // Follow the finger: the slot under it is the one that opens on release
        // (the AI slot, last, included).
        const underFinger = (event.x - horizontalPadding) / w - 0.5;
        const next = Math.min(Math.max(underFinger, 0), dockSlots - 1);
        activeTabRatio.value = next;
      })
      .onEnd((event) => {
        'worklet';
        isDraggingShared.value = false;
        pillScaleX.value = withTiming(1, { duration: 50 });
        // Use where the finger lifted, not the last update, so a quick flick still lands right.
        const w = availableWidth / dockSlots;
        const ratio = w > 0 ? (event.x - horizontalPadding) / w - 0.5 : activeTabRatio.value;
        const target = Math.min(Math.max(Math.round(ratio), 0), dockSlots - 1);
        activeTabRatio.value = withSpring(target, INDICATOR_SPRING);
        runOnJS(onDragEnd)(target);
      });
  }, [activeTabRatio, pillScaleX, availableWidth, horizontalPadding, dragStartRatio, isDraggingShared, onDragEnd, dockTabs, dockSlots]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== containerWidth) setContainerWidth(w);
  };

  const bottomInset = Math.max(insets.bottom, isIOS ? 14 : 10) + (isAndroid ? 0 : 6);

  // One floating translucent pill: Android, iPad, and iPhones before iOS 26.
  const mainPillWidth = dockSlots * TAB_W + PILL_PAD * 2;

  return (
    <>
      <Animated.View
        style={[
          wrapStyle,
          {
            bottom: bottomInset,
            position: 'absolute',
            left: 0,
            right: 0,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 50,
            pointerEvents: isKeyboardVisible ? 'none' : 'box-none',
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', width: mainPillWidth }}>
          {/* ── Main glass pill ───────────────────────────── */}
          <GestureDetector gesture={panGesture}>
            <Animated.View
              onLayout={handleLayout}
              style={{
                height: PILL_H,
                width: mainPillWidth,
                borderRadius: PILL_H / 2,
                overflow: 'hidden',
                // Fallback tint (blur layer renders on top)
                backgroundColor: isDark ? DOCK_FILL_DARK : DOCK_FILL_LIGHT,
                // The page is flat, so the dock has to carry its own lift —
                // a near-white pill on a white canvas needs more than a hairline.
                ...elevation.floating,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: horizontalPadding,
              }}
            >
              {/* What you see through. `systemUltraThinMaterial` is the most
                  transparent material the platform offers — chromeMaterial
                  still greyed the page out, and the point of liquid glass is
                  that the content underneath stays readable. The sheen and rim
                  drawn over it, not the material, supply the substance. */}
              {canBlur ? (
                <BlurView
                  pointerEvents="none"
                  intensity={100}
                  tint={isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
                  style={[StyleSheet.absoluteFill, { borderRadius: PILL_H / 2 }]}
                />
              ) : null}
              <GlassEdge isDark={isDark} width={mainPillWidth} />

              {/* Sliding highlight behind the active tab */}
              {containerWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: 'absolute',
                      left: horizontalPadding,
                      top: PILL_PAD,
                      height: TAB_H,
                      borderRadius: TAB_H / 2,
                      backgroundColor: isDark ? DOCK_HIGHLIGHT_DARK : DOCK_HIGHLIGHT_LIGHT,
                    },
                    slidingPillStyle,
                  ]}
                />
              )}

              {/* Tab buttons */}
              {dockTabs.map((item) => (
                <TabButton
                  key={item.key}
                  item={item}
                  isActive={selectedTabKey === item.key}
                  onPress={() => handleTabRelease(item)}
                  onPressIn={() => handleTabPressIn(item)}
                />
              ))}
            </Animated.View>
          </GestureDetector>

        </View>
      </Animated.View>
    </>
  );
};

export default BottomNavigationBar;
