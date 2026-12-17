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
import { usePathname } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  House,
  LayoutGrid,
  Contact,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native';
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
import { useAiAssistantLauncher, canUseAiAssistant } from '@/components/ai/useAiAssistantLauncher';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';
import { useTranslation } from '../../src/utils/i18n';
import { uiScale } from '../../src/utils/uiScale';

export type MainTabKey = 'dashboard' | 'view_all' | 'ai' | 'directory' | 'settings';

const normalizeRoute = (path: string): string => {
  if (!path) return '';
  return path
    .replace(/\/\([^)]+\)/g, '')
    .replace(/\/index$/, '')
    .replace(/\/$/, '') || '/';
};

interface TabItem {
  key: MainTabKey;
  label: string;
  route: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number; fill?: string; style?: any }>;
}

/** Main 4 navigation tabs — no AI here */
const MAIN_TABS: TabItem[] = [
  { key: 'dashboard', label: 'Home', route: '/(resident)/dashboard', icon: House },
  { key: 'view_all', label: 'All', route: '/(resident)/all-features', icon: LayoutGrid },
  { key: 'directory', label: 'Directory', route: '/(resident)/directory', icon: Contact },
  { key: 'settings', label: 'Settings', route: '/(resident)/settings', icon: SlidersHorizontal },
];

const AI_TAB: TabItem = {
  key: 'ai',
  label: 'AI',
  route: '',
  icon: Sparkles,
};

/** iOS dock geometry: every tab is 68 wide x 44 high; both glass pills are 52 high (44 + 4 padding each side). */
// iPad gets a wider, taller dock (bigger touch targets); uiScale is 1 elsewhere.
const isPadDock = uiScale > 1;
const TAB_W = isPadDock ? 104 : 68;
const TAB_H = isPadDock ? 60 : 44;
const PILL_PAD = 4;
const PILL_H = TAB_H + PILL_PAD * 2;
const DOCK_ICON = isPadDock ? 26 : 20;
const DOCK_LABEL = isPadDock ? 13 : 10;

/** Soft glowing white line just inside the dark outer edge of a glass pill. */
const GlassEdge = ({ isDark }: { isDark: boolean }) => (
  <>
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: PILL_H / 2,
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.95)',
      }}
    />
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 1,
        left: 1,
        right: 1,
        bottom: 1,
        borderRadius: PILL_H / 2 - 1,
        borderWidth: 2,
        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.45)',
      }}
    />
  </>
);

/** Spring for the active-tab indicator. Skipped automatically when Reduce Motion is on. */
const INDICATOR_SPRING = { ...motion.spring.snappy, reduceMotion: ReduceMotion.System };

export interface BottomNavigationBarProps {
  scrollY?: SharedValue<number> | any;
  isMinimized?: boolean;
}

// ─────────────────────────────────────────────────────────────────
// TabButton — shared between iOS and Android renders
// ─────────────────────────────────────────────────────────────────
interface TabButtonProps {
  item: TabItem;
  isActive: boolean;
  onPress?: () => void;
  onPressIn?: () => void;
  /** Android uses full-height press areas */
  android?: boolean;
}

const TabButton = React.memo(function TabButton({
  item,
  isActive,
  onPress,
  onPressIn,
  android = false,
}: TabButtonProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const IconComponent = item.icon;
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

  const iconColor = isActive ? colors.primary : colors.mutedForeground;
  const label = t(item.key === 'dashboard' ? 'home' : item.key, item.label);

  if (android) {
    return (
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        android_ripple={{ color: `${colors.primary}22`, borderless: true, radius: 32 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={label}
      >
        {/* Material 3 indicator pill behind active icon */}
        {isActive && (
          <View
            style={{
              position: 'absolute',
              top: 6,
              width: 64,
              height: 32,
              borderRadius: 16,
              backgroundColor: `${colors.primary}1A`,
            }}
          />
        )}
        <Animated.View style={animatedStyle}>
          <IconComponent size={22} color={iconColor} strokeWidth={isActive ? 2.3 : 1.9} />
        </Animated.View>
        <Text
          style={{
            fontSize: 10,
            fontWeight: isActive ? '700' : '500',
            color: isActive ? colors.primary : colors.mutedForeground,
            marginTop: 3,
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  // iOS pill tab
  return (
    <Pressable className="active:opacity-70"
      onPress={onPress}
      onPressIn={onPressIn}
      style={{ width: TAB_W, height: TAB_H, alignItems: 'center', justifyContent: 'center', zIndex: 10 }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={label}
    >
      <Animated.View style={[animatedStyle, { alignItems: 'center', gap: 1 }]}>
        <IconComponent
          size={DOCK_ICON}
          color={iconColor}
          strokeWidth={isActive ? 2 : 1.6}
          fill={isActive ? `${colors.primary}33` : 'none'}
        />
        <Text
          style={{
            fontSize: DOCK_LABEL,
            fontWeight: isActive ? '700' : '500',
            color: isActive ? colors.primary : colors.mutedForeground,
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
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const isIOS = Platform.OS === 'ios';
  const isAndroid = Platform.OS === 'android';
  const isCompact = useBottomNavCompact();
  const { setIsCompact, scrollToTop } = useBottomNavScroll();

  const activeTab: MainTabKey = useMemo(() => {
    if (pathname.includes('/all-features')) return 'view_all';
    if (pathname.includes('/directory')) return 'directory';
    if (pathname.includes('/settings') && !pathname.includes('/workspace-settings')) return 'settings';
    return 'dashboard';
  }, [pathname]);

  const [selectedTabKey, setSelectedTabKey] = useState<MainTabKey>(activeTab);

  useEffect(() => {
    setSelectedTabKey(activeTab);
  }, [activeTab]);

  // Prefetch all main tab routes ONCE per app session so they're ready before tap.
  // Not per mount and not tied to `router`: prefetching changes navigation state, and this bar
  // mounts inside each screen, so repeating it remounted the Dashboard every ~2s in a loop.
  const routerRef = useRef(router);
  routerRef.current = router;
  useEffect(() => {
    if (tabsPrefetched) return;
    tabsPrefetched = true;
    MAIN_TABS.forEach((t) => { try { routerRef.current.prefetch(t.route as any); } catch { /* ignore */ } });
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

  const { user } = useAuth();
  const { launch: launchAi } = useAiAssistantLauncher();
  const canShowAi = canUseAiAssistant(user);

  // Filter directory by RBAC
  const allowedMainTabs = useMemo(() => {
    return MAIN_TABS.filter((item) => {
      if (item.key === 'directory') {
        return user ? isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, user) : true;
      }
      return true;
    });
  }, [user]);

  // iOS dock: Home / All / Directory / AI share the main glass pill; Settings is its own pill.
  const dockTabs = useMemo(() => allowedMainTabs.filter((t) => t.key !== 'settings'), [allowedMainTabs]);
  const settingsTab = MAIN_TABS.find((t) => t.key === 'settings') as TabItem;
  const dockSlots = dockTabs.length + (canShowAi ? 1 : 0);
  const settingsActive = selectedTabKey === 'settings';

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
    if (item.key === 'ai') {
      if (!isDraggingShared.value) void launchAi();
      return;
    }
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
  }, [isDraggingShared, pathname, activeTabRatio, navigateToTab, dockTabs, launchAi, scrollToTop]);

  // Switch on touch-down, not touch-up, so the page starts loading ~100ms sooner.
  // The matching onPress is swallowed; tapping the current tab still scrolls to top on release.
  const pressInNavRef = useRef<MainTabKey | null>(null);
  const handleTabPressIn = useCallback((item: TabItem) => {
    pressInNavRef.current = null;
    if (item.key === 'ai' || isDraggingShared.value) return;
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
    // Released over the AI slot: open Nexa (it opens over the page), then slide the
    // highlight back to the tab the person is actually on.
    if (canShowAi && targetIndex === dockTabs.length) {
      void launchAi();
      setTimeout(() => {
        activeTabRatio.value = withSpring(activeIndex, INDICATOR_SPRING);
      }, 250);
      return;
    }
    const item = dockTabs[targetIndex];
    if (item && item.key !== selectedTabKey) {
      setSelectedTabKey(item.key);
      navigateToTab(item);
    }
  }, [navigateToTab, selectedTabKey, dockTabs, canShowAi, launchAi, activeTabRatio, activeIndex]);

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

  // ── ANDROID: Full-width Material 3 nav bar ─────────────────────────
  if (isAndroid) {
    const androidBarHeight = 60;
    return (
      <>
        <Animated.View
          style={[
            wrapStyle,
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 50,
              pointerEvents: isKeyboardVisible ? 'none' : 'box-none',
            },
          ]}
        >
          <View
            style={{
              backgroundColor: isDark ? colors.card : '#FFFFFF',
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
              flexDirection: 'row',
              alignItems: 'center',
              paddingBottom: Math.max(insets.bottom, 8),
              paddingTop: 4,
              paddingHorizontal: 4,
              elevation: 8,
              shadowColor: '#000',
              shadowOpacity: 0.12,
              shadowRadius: 8,
            }}
          >
            {allowedMainTabs.map((item) => (
              <TabButton
                key={item.key}
                item={item}
                isActive={selectedTabKey === item.key}
                onPress={() => handleTabRelease(item)}
                onPressIn={() => handleTabPressIn(item)}
                android
              />
            ))}
            {canShowAi && (
              <TabButton
                item={AI_TAB}
                isActive={false}
                onPress={() => void launchAi()}
                android
              />
            )}
          </View>
        </Animated.View>
      </>
    );
  }

  // ── iOS / Default: Two floating glass pills ─────────────────────────
  // Sizing: main pill fills available space minus AI pill
  const AI_PILL_W = TAB_W + PILL_PAD * 2; // same glass pill, one 72x48 button
  const isPad = Platform.OS === 'ios' && (Platform as any).isPad === true;
  // iPad: wider dock with a clearly separate AI pill; iPhone: compact dock.
  const PILL_GAP = isPad ? 14 : 8;
  const mainPillWidth = dockSlots * TAB_W + PILL_PAD * 2;
  const maxBarWidth = mainPillWidth + PILL_GAP + AI_PILL_W;

  // Glass appearance — iOS gets real system material, all others get a tinted frosted look
  const iosTint = isDark ? 'systemUltraThinMaterialDark' : 'extraLight';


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
        {/* Inner row: main pill + AI pill */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: PILL_GAP,
            width: maxBarWidth,
          }}
        >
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
                backgroundColor: isDark ? 'rgba(18,30,54,0.35)' : 'rgba(255,255,255,0.28)',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.16)', // thin dark outer line
                elevation: 12,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: horizontalPadding,
              }}
            >
              {/* System glass blur */}
              <BlurView
                pointerEvents="none"
                intensity={isDark ? 50 : 22}
                tint={iosTint}
                style={[StyleSheet.absoluteFill, { borderRadius: PILL_H / 2 }]}
              />
              <GlassEdge isDark={isDark} />

              {/* Sliding active-tab orange capsule */}
              {containerWidth > 0 && !settingsActive && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: 'absolute',
                      left: horizontalPadding,
                      top: PILL_PAD,
                      height: TAB_H,
                      borderRadius: TAB_H / 2,
                      backgroundColor: isDark ? 'rgba(255,138,36,0.22)' : 'rgba(255,138,36,0.16)',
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
              {canShowAi && (
                <TabButton item={AI_TAB} isActive={false} onPress={() => void launchAi()} />
              )}
            </Animated.View>
          </GestureDetector>

          {/* ── Settings: separate transparent glass pill, same style as the dock ── */}
          {(
            <View
              style={{
                height: PILL_H,
                width: AI_PILL_W,
                borderRadius: PILL_H / 2,
                overflow: 'hidden',
                backgroundColor: isDark ? 'rgba(18,30,54,0.35)' : 'rgba(255,255,255,0.28)',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.16)', // thin dark outer line
                elevation: 12,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BlurView
                pointerEvents="none"
                intensity={isDark ? 50 : 22}
                tint={iosTint}
                style={[StyleSheet.absoluteFill, { borderRadius: PILL_H / 2 }]}
              />
              <GlassEdge isDark={isDark} />
              <View
                style={{
                  width: TAB_W,
                  height: TAB_H,
                  borderRadius: TAB_H / 2,
                  backgroundColor: settingsActive ? (isDark ? 'rgba(255,138,36,0.22)' : 'rgba(255,138,36,0.16)') : 'transparent',
                }}
              >
                <TabButton
                  item={settingsTab}
                  isActive={settingsActive}
                  onPress={() => handleTabRelease(settingsTab)}
                  onPressIn={() => handleTabPressIn(settingsTab)}
                />
              </View>
            </View>
          )}
        </View>
      </Animated.View>
    </>
  );
};

export default BottomNavigationBar;
