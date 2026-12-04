import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Platform,
  Pressable,
  LayoutChangeEvent,
  Keyboard,
  AppState,
  Dimensions,
  StyleSheet,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  LayoutGrid,
  Settings,
  Sparkles,
  Users,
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
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { elevation, motion } from '../../lib/theme/tokens';
import { useBottomNavScroll, useBottomNavCompact } from './BottomNavScrollContext';
import { useAiAssistantLauncher, canUseAiAssistant } from '@/components/ai/useAiAssistantLauncher';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { isFeatureAllowedForUser } from '../../src/utils/rbac';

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
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number; style?: any }>;
}

const TAB_ITEMS: TabItem[] = [
  {
    key: 'dashboard',
    label: 'Home',
    route: '/(resident)/dashboard',
    icon: Home,
  },
  {
    key: 'view_all',
    label: 'View All',
    route: '/(resident)/all-features',
    icon: LayoutGrid,
  },
  {
    // Opens the AI assistant instead of a screen; shown only to roles that can use it.
    key: 'ai',
    label: 'AI Assistant',
    route: '',
    icon: Sparkles,
  },
  {
    key: 'directory',
    label: 'Directory',
    route: '/(resident)/directory',
    icon: Users,
  },
  {
    key: 'settings',
    label: 'Settings',
    route: '/(resident)/settings',
    icon: Settings,
  },
];

/** Width given to each tab in the floating bar. */
const TAB_BREADTH = 88;

/** Spring used by the active-tab indicator. Skipped automatically when Reduce Motion is on. */
const INDICATOR_SPRING = { ...motion.spring.snappy, reduceMotion: ReduceMotion.System };

export interface BottomNavigationBarProps {
  scrollY?: SharedValue<number> | any;
  isMinimized?: boolean;
}

import { useTranslation } from '../../src/utils/i18n';

interface InsetTabButtonProps {
  item: TabItem;
  isActive: boolean;
  onPress?: () => void;
  onPressIn?: () => void;
}

const InsetTabButton = React.memo(function InsetTabButton({
  item,
  isActive,
  onPress,
  onPressIn,
}: InsetTabButtonProps) {
  const { t, language } = useTranslation();
  const { colors } = useTheme();
  const IconComponent = item.icon;
  const pressScale = useSharedValue(1.0);
  const isArabic = language === 'ar';
  const isNarrowScreen = Dimensions.get('window').width <= 350;
  const labelSizeClass = isNarrowScreen ? 'text-2xs' : isArabic ? 'text-sm' : 'text-xs';
  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const reduceMotion = useReducedMotion();
  const hasMountedRef = useRef(false);

  // Icon "pops" when its tab becomes active (not on first render, not with Reduce Motion).
  useEffect(() => {
    const restingScale = isActive ? 1.08 : 1;
    if (!hasMountedRef.current || reduceMotion) {
      hasMountedRef.current = true;
      pressScale.value = restingScale;
      return;
    }
    pressScale.value = isActive
      ? withSequence(
          withTiming(1.24, { duration: motion.duration.instant }),
          withSpring(restingScale, motion.spring.snappy)
        )
      : withTiming(restingScale, { duration: motion.duration.fast });
  }, [isActive, pressScale, reduceMotion]);

  // Active: orange icon + orange-ink label. Inactive: muted.
  const iconColor = isActive ? colors.primary : colors.mutedForeground;
  const translatedLabel = item.key === 'ai'
    ? t('ai_assistant', 'AI Assistant')
    : item.key === 'directory'
      ? t('directory', 'Directory')
      : t(item.key === 'dashboard' ? 'home' : item.key, item.label);

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      style={{
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        zIndex: 10,
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={translatedLabel}
    >
      <View className="w-full items-center justify-center gap-0.5 px-1">
        <Animated.View style={animatedIconStyle} className="items-center justify-center">
          <IconComponent size={22} color={iconColor} strokeWidth={isActive ? 2.4 : 2} />
        </Animated.View>

        <Text
          className={cn(
            'text-center tracking-tight',
            labelSizeClass,
            isActive ? 'font-bold text-primary-ink' : 'font-medium text-muted-foreground'
          )}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {translatedLabel}
        </Text>
      </View>
    </Pressable>
  );
});

export const BottomNavigationBar: React.FC<BottomNavigationBarProps> = ({
  scrollY,
}) => {
  const router = useRouter();
  const { width: SCREEN_WIDTH } = Dimensions.get('window');
  const pathname = usePathname() || '';
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const isIOS = Platform.OS === 'ios';
  const isCompact = useBottomNavCompact();
  const { setIsCompact, scrollToTop } = useBottomNavScroll();

  // Breadth (width) dimensions — fixed to comfortable pill size
  const FULL_BREADTH = Math.min(SCREEN_WIDTH - 32, TAB_BREADTH * TAB_ITEMS.length);
  const containerBreadth = useSharedValue(FULL_BREADTH);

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

  // The compact (hidden) flag is global and only changes when a ScrollView reports a scroll. A screen that is
  // too short to scroll (like the dashboard) never reports one, so a bar hidden on the previous screen used to
  // stay hidden for good. Every screen that shows the bar must therefore start with it visible.
  useEffect(() => {
    setIsCompact(false);
  }, [pathname, setIsCompact]);

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    // Some Android devices never deliver "keyboard hidden" (dismissed by the back gesture, from a modal, or
    // when the app returns from the background), which left the bar hidden and untouchable. Re-sync from the
    // real keyboard state whenever the app comes back or the screen changes.
    const syncKeyboardState = () => {
      const visible = typeof Keyboard.isVisible === 'function' ? Keyboard.isVisible() : false;
      setIsKeyboardVisible(visible);
    };
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncKeyboardState();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      appStateSub.remove();
    };
  }, []);

  useEffect(() => {
    if (typeof Keyboard.isVisible === 'function' && !Keyboard.isVisible()) {
      setIsKeyboardVisible(false);
    }
  }, [pathname]);

  const navTranslateY = useSharedValue(0);

  useEffect(() => {
    // Hide completely if keyboard is visible OR if scrolling down (isCompact)
    const shouldHide = isKeyboardVisible || isCompact;
    
    navTranslateY.value = withTiming(shouldHide ? (isIOS ? 140 : 120) : 0, {
      duration: shouldHide ? 180 : 160,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isKeyboardVisible, isCompact, isIOS, navTranslateY]);

  const barAnimatedStyle = useAnimatedStyle(() => {
    return {
      width: containerBreadth.value,
      
                
      transform: [{ translateY: navTranslateY.value }],
    };
  });

  const navTranslateStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: navTranslateY.value }],
  }));

  const [containerWidth, setContainerWidth] = useState(0);

  const { user } = useAuth();
  const { launch: launchAi, consentModal } = useAiAssistantLauncher();
  const canShowAi = canUseAiAssistant(user);
  const allowedTabItems = useMemo(() => {
    return TAB_ITEMS.filter((item) => {
      if (item.key === 'ai') {
        return canShowAi;
      }
      if (item.key === 'directory') {
        return user ? isFeatureAllowedForUser({ id: 'community_directory', permission: 'directory:read' }, user) : true;
      }
      return true;
    });
  }, [user, canShowAi]);

  const horizontalPadding = 6;
  const availableWidth = containerWidth > 0 ? containerWidth - (horizontalPadding * 2) : 0;
  const tabWidth = availableWidth > 0 ? availableWidth / allowedTabItems.length : 0;

  const activeIndex = useMemo(() => {
    const idx = allowedTabItems.findIndex((item) => item.key === selectedTabKey);
    return idx >= 0 ? idx : 0;
  }, [allowedTabItems, selectedTabKey]);

  const activeTabRatio = useSharedValue(activeIndex);
  const pillScaleX = useSharedValue(1.0);
  const dragStartRatio = useSharedValue(activeIndex);
  const isDraggingShared = useSharedValue(false);
  // Sync ratio when activeIndex changes
  useEffect(() => {
    if (!isDraggingShared.value) {
      activeTabRatio.value = withSpring(activeIndex, INDICATOR_SPRING);
      pillScaleX.value = withTiming(1, { duration: 50 });
    }
  }, [activeIndex, isDraggingShared, activeTabRatio, pillScaleX]);

  const slidingPillStyle = useAnimatedStyle(() => {
    const currentTabW = (containerBreadth.value - horizontalPadding * 2) / allowedTabItems.length;
    return {
      transform: [
        { translateX: activeTabRatio.value * currentTabW },
        { scaleX: pillScaleX.value },
      ],
      width: currentTabW,
    };
  });

  const androidSlidingPillStyle = useAnimatedStyle(() => {
    const androidTabWidth = (SCREEN_WIDTH - 8) / allowedTabItems.length;
    return {
      transform: [{ translateX: activeTabRatio.value * androidTabWidth }],
    };
  });

  const lastNavTimeRef = useRef<number>(0);

  const navigateToTab = useCallback((item: TabItem) => {
    router.navigate(item.route as any);
  }, [router]);

  const handleTabPress = useCallback((item: TabItem) => {
    if (item.key === 'ai') {
      if (!isDraggingShared.value) void launchAi();
      return;
    }
    if (isDraggingShared.value) return;

    const currentNorm = normalizeRoute(pathname);
    const targetNorm = normalizeRoute(item.route);

    // ROOT CAUSE FIX & YOUTUBE INTERACTION:
    // If the user is ALREADY on the exact screen for this tab, do NOT re-navigate or re-mount.
    // Instead, smoothly scroll the active list/feed to the top!
    if (currentNorm === targetNorm) {
      if (typeof scrollToTop === 'function') {
        scrollToTop(true);
      }
      return;
    }

    // Debounce rapid successive taps to prevent queued transitions while remaining snappy
    const now = Date.now();
    if (now - lastNavTimeRef.current < 120) {
      return;
    }
    lastNavTimeRef.current = now;

    const targetIdx = allowedTabItems.findIndex((t) => t.key === item.key);
    if (targetIdx >= 0) {
      activeTabRatio.value = withSpring(targetIdx, INDICATOR_SPRING);
    }

    setSelectedTabKey(item.key);
    navigateToTab(item);
  }, [isDraggingShared, pathname, activeTabRatio, navigateToTab, allowedTabItems, launchAi]);

  const onDragEnd = useCallback((targetIndex: number) => {
    const item = allowedTabItems[targetIndex];
    // The AI tab opens the assistant on tap; dragging onto it snaps back to the current tab.
    if (item && item.key === 'ai') {
      const back = allowedTabItems.findIndex((t) => t.key === selectedTabKey);
      if (back >= 0) activeTabRatio.value = withSpring(back, INDICATOR_SPRING);
      return;
    }
    if (item && item.key !== selectedTabKey) {
      setSelectedTabKey(item.key);
      navigateToTab(item);
    }
  }, [navigateToTab, selectedTabKey, allowedTabItems, activeTabRatio]);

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
        const activeTabW = (containerBreadth.value - horizontalPadding * 2) / allowedTabItems.length;
        if (activeTabW <= 0) return;
        const deltaRatio = event.translationX / activeTabW;
        const nextRatio = Math.min(Math.max(dragStartRatio.value + deltaRatio, 0), allowedTabItems.length - 1);
        activeTabRatio.value = nextRatio;
      })
      .onEnd(() => {
        'worklet';
        isDraggingShared.value = false;
        pillScaleX.value = withTiming(1, { duration: 50 });
        const targetIndex = Math.min(
          Math.max(Math.round(activeTabRatio.value), 0),
          allowedTabItems.length - 1
        );
        activeTabRatio.value = withSpring(targetIndex, INDICATOR_SPRING);
        runOnJS(onDragEnd)(targetIndex);
      });
  }, [activeTabRatio, pillScaleX, containerBreadth, dragStartRatio, isDraggingShared, onDragEnd, allowedTabItems]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && w !== containerWidth) {
      setContainerWidth(w);
    }
  };

  // Safe area bottom inset support for all iPhone sizes and Android
  const bottomInset = Math.max(insets.bottom, isIOS ? 14 : 10) + 6;

  // Floating bar: card surface, hairline border, navy-tinted floating shadow.
  // The sliding capsule is the animated active-tab indicator.
  return (
    <View
      style={{
        bottom: bottomInset,
        
        pointerEvents: isKeyboardVisible ? 'none' : 'box-none',
      }}
      className="absolute left-0 right-0 items-center justify-center z-50"
    >
      <View style={{ width: FULL_BREADTH, alignItems: 'center' }}>
        <GestureDetector gesture={panGesture}>
          <Animated.View
            onLayout={handleLayout}
            style={[
              {
                height: 56,
                // Translucent glass: the blur layer below does the frosting; this tint is the fallback
                backgroundColor: isDark ? 'rgba(16, 29, 53, 0.45)' : 'rgba(255, 255, 255, 0.42)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(16, 29, 53, 0.08)',
                borderWidth: StyleSheet.hairlineWidth * 2,
                borderRadius: 28,
                ...elevation.floating,
                shadowColor: colors.shadow,
                shadowOpacity: isDark ? 0.4 : 0.12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 6,
              },
              barAnimatedStyle,
            ]}
          >
            {/* Native blur where supported; the translucent tint above is the fallback */}
            <BlurView
              pointerEvents="none"
              intensity={isIOS ? 75 : 45}
              tint={isDark ? 'dark' : 'light'}
              style={[StyleSheet.absoluteFill, { borderRadius: 28, overflow: 'hidden' }]}
            />
            {containerWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: 'absolute',
                    left: horizontalPadding,
                    top: 5,
                    bottom: 5,
                    borderRadius: 23,
                    // Soft orange highlight for the active tab
                    backgroundColor: isDark ? 'rgba(255, 138, 36, 0.2)' : 'rgba(255, 138, 36, 0.14)',
                  },
                  slidingPillStyle,
                ]}
              />
            )}

            {/* Tab Navigation Items */}
            {allowedTabItems.map((item) => (
              <InsetTabButton
                key={item.key}
                item={item}
                isActive={selectedTabKey === item.key}
                onPress={() => handleTabPress(item)}
                onPressIn={() => router.prefetch(item.route as any)}
              />
            ))}
          </Animated.View>
        </GestureDetector>
      </View>
      {consentModal}
    </View>
  );
};

export default BottomNavigationBar;
