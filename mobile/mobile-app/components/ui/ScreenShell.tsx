import React, { useState, useRef } from 'react';
import {
  View,
  Pressable,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  Keyboard,
  Platform,
} from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import Animated from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { goBackToPrevious } from '@/src/utils/navTrail';
import { usePathname, useNavigation, useIsFocused } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openSupportMail, useSupportEmail } from '@/src/services/supportContact';
import { ChevronLeft, AlertCircle, Compass, Mail, Layers } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { Text } from './text';
import { PressableScale } from '../../lib/theme/motion';
import { Icon } from './icon';
import { SkeletonList } from './Skeleton';
import { ProgressLoader } from '../feedback/ProgressLoader';
import { KeyboardAwareScrollView } from '../layout/KeyboardAwareScrollView';
import { cn } from '../../lib/utils';
import { lazyComponent } from '../../src/utils/lazyComponent';
import { BackInterceptorContext, type BackInterceptor } from '../navigation/useBackInterceptor';
import { useBottomNavClaim } from '../navigation/GlobalBottomNav';
import { useBottomNavScroll, YOUTUBE_PHYSICS } from '../navigation/BottomNavScrollContext';
import { useTranslation } from '../../src/utils/i18n';
import { AppBackground } from './AppBackground';
import { useTabletLayout } from '../../src/hooks/useTabletLayout';
import { enter } from '../../lib/theme/motion';
import { useTheme } from '../../lib/theme/useTheme';
import { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** Focus state that also works when the shell is rendered outside a navigator (tests, previews). */
function useSafeIsFocused(): boolean {
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return useIsFocused();
  } catch {
    return true;
  }
}

/** How far the content sheet rises over the navy header band. */
const SHEET_OVERLAP = 20;

// Overlays are only needed on demand; keep them out of the initial screen render path.
const RoleSwitchModal = lazyComponent(
  () => import('../navigation/RoleSwitchModal'),
  null,
);
const VillaSwitchModal = lazyComponent(
  () => import('../navigation/VillaSwitchModal'),
  null,
);
const GlobalNavModal = lazyComponent(
  () => import('../navigation/GlobalNavModal'),
  null,
);

export interface ScreenShellProps {
  title: string;
  titleClassName?: string;       // e.g. a taller line for scripts with marks above and below
  subtitle?: string;
  iconName?: string;             // Lucide icon name for header
  domainName?: string;
  sharedSlice?: string;
  permission?: string;
  showBackButton?: boolean;      // default true
  onBackPress?: () => void;
  headerRight?: React.ReactNode; // slot for action buttons (filter, add, etc.)
  children?: React.ReactNode;
  loading?: boolean;             // shows skeleton overlay
  error?: string | null;         // shows error banner with retry
  onRetry?: () => void;
  className?: string;
  enableHeaderDoubleTap?: boolean; // Mobile gesture: double-tap header to switch role/villa
  scrollable?: boolean;          // Wrap children in a ScrollView
  showBottomNav?: boolean;       // Render bottom navigation bar
  hideBottomNav?: boolean;       // Explicitly hide bottom navigation bar
  hideHeader?: boolean;          // Explicitly hide top navigation bar (for wizard flows with custom headers)
  collapsibleHeader?: boolean;   // Hide the header title row while scrolling down, show it on scroll up (default: false — the header stays pinned)
  lightHeader?: boolean;         // White header band with dark ink instead of the navy band (default: true)
  showIconWithBackButton?: boolean; // Show icon badge even when back button is active (default: false)
  showGlobalNavButton?: boolean; // Force show compass navigation button even with headerRight (default: false)
  loaderVariant?: 'skeleton' | 'spinner' | 'none'; // Defines what loader to show when loading
  /**
   * The placeholder to show in place of `children` while `loading` is true.
   *
   * Pass the skeleton preset from `components/ui/Skeleton` that matches this
   * screen's layout (e.g. `<SkeletonCardList count={4} />`). The header band and
   * the global bottom navigation bar stay mounted and visible either way —
   * only this content area is replaced.
   *
   * Omitted, a generic list skeleton is used.
   */
  skeleton?: React.ReactNode;
  disableInteractionDeferral?: boolean; // Set to true if a screen shouldn't wait for interactions
}

/** Route folders (under /(resident)) that have their own index screen, used as the back-navigation parent. */
const SECTION_HOME_ROUTES = new Set([
  'account', 'community-engagement', 'complaints', 'directory', 'events', 'expense-manager',
  'notes', 'notices', 'polls', 'profile', 'settings', 'sos', 'visitor', 'admin/billing', 'visitor/admin',
]);

export function ScreenShell({
  title,
  titleClassName,
  lightHeader = true,
  subtitle,
  iconName,
  showBackButton = true,
  onBackPress,
  headerRight,
  children,
  loading = false,
  error = null,
  onRetry,
  className,
  enableHeaderDoubleTap = true,
  scrollable = false,
  showBottomNav = true,
  hideBottomNav = false,
  hideHeader = false,
  // Pinned by default. Collapsing it on scroll meant the title and the back
  // button slid away mid-page, so a screen you had scrolled into showed only
  // half a header and no way back without scrolling up first.
  collapsibleHeader = false,
  showIconWithBackButton = false,
  showGlobalNavButton = false,
  loaderVariant = 'skeleton',
  skeleton,
  disableInteractionDeferral = false,
}: ScreenShellProps) {
  const { fullWidthStyle } = useTabletLayout();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const pathname = usePathname() || '';
  const insets = useSafeAreaInsets();
  const supportEmail = useSupportEmail();
  const { t, translateText, language } = useTranslation();
  const { isCompact, setIsCompact, scrollHandlerProps, registerScrollRef } = useBottomNavScroll();
  const scrollableRef = React.useRef<any>(null);
  const headerHeightSV = useSharedValue(0);
  const topInsetExpanded = Math.max(insets.top, 12);
  const topInsetCollapsed = insets.top;

  React.useEffect(() => {
    if (scrollable && scrollableRef.current && typeof registerScrollRef === 'function') {
      return registerScrollRef(scrollableRef);
    }
  }, [scrollable, registerScrollRef]);

  // Reset scroll compact state on route change so every screen begins fully expanded
  React.useEffect(() => {
    setIsCompact(false);
  }, [pathname, setIsCompact]);

  // Web Accessibility Fix: Blur focused element when screen unmounts so aria-hidden doesn't trap activeElement
  React.useEffect(() => {
    return () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && activeEl !== document.body && typeof activeEl.blur === 'function') {
          activeEl.blur();
        }
      }
    };
  }, []);

  const isAuthScreen = pathname.includes('/(auth)') || pathname.includes('/login') || pathname.includes('/signup');
  const isSubFlowOrCreationScreen =
    pathname.includes('/create') ||
    pathname.includes('/wizard') ||
    pathname.includes('/scanner') ||
    pathname.includes('/booking/') ||
    pathname.includes('/checkout') ||
    pathname.includes('/raise-ticket') ||
    pathname.includes('/invite') ||
    pathname.includes('-pass') ||
    pathname.includes('/kid-exit');

  const shouldShowBottomNav =
    showBottomNav &&
    !hideBottomNav &&
    !isAuthScreen &&
    !isSubFlowOrCreationScreen;

  // The bar itself is shared and lives at the app root; this screen only says whether it wants it.
  useBottomNavClaim(shouldShowBottomNav);

  const [showGlobalNavModal, setShowGlobalNavModal] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showVillaModal, setShowVillaModal] = useState(false);
  const [selectedVilla, setSelectedVilla] = useState('Villa 101');

  const lastTapRef = useRef<number>(0);

  let navigation: any = null;
  try {
    navigation = useNavigation();
  } catch {
    navigation = null;
  }

  // Universal Hierarchy-Aware Back Navigation (handles sub-stacks & parent stacks safely)
  const executeBackNavigation = React.useCallback(() => {
    if (onBackPress) {
      onBackPress();
      return true;
    }
    if (goBackToPrevious(router as any)) return true;
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    // Walk up React Navigation hierarchy if a nested stack root cannot go back locally
    let parentNav = navigation?.getParent ? navigation.getParent() : null;
    while (parentNav) {
      if (parentNav.canGoBack && parentNav.canGoBack()) {
        parentNav.goBack();
        return true;
      }
      parentNav = parentNav.getParent ? parentNav.getParent() : null;
    }
    // No history (browser refresh, deep link, page opened via replace): go UP one level in the
    // route tree to the nearest section home, so e.g. Complaints > My Tickets returns to
    // Complaints rather than jumping to the dashboard.
    const segments = pathname.split('?')[0].split('/').filter(Boolean);
    for (let n = segments.length - 1; n >= 1; n--) {
      const ancestor = segments.slice(0, n).join('/');
      if (SECTION_HOME_ROUTES.has(ancestor)) {
        router.replace(`/(resident)/${ancestor}` as any);
        return true;
      }
    }
    router.replace('/(resident)/dashboard' as any);
    return true;
  }, [onBackPress, router, navigation, pathname]);

  // Read through a ref so the listener is registered once: Android calls the newest listener first, and
  // registering again on every render would put the shell ahead of an open menu or step flow.
  const executeBackRef = useRef(executeBackNavigation);
  executeBackRef.current = executeBackNavigation;
  const backInterceptorsRef = useRef<BackInterceptor[]>([]);
  const registerBackInterceptor = React.useCallback((interceptor: BackInterceptor) => {
    backInterceptorsRef.current.push(interceptor);
    return () => {
      backInterceptorsRef.current = backInterceptorsRef.current.filter((item) => item !== interceptor);
    };
  }, []);

  // Hardware Back Button Handler for Android / Mobile devices
  React.useEffect(() => {
    if (!showBackButton) return;

    const onHardwareBack = () => {
      // The most recently mounted step flow gets the first say.
      for (const intercept of [...backInterceptorsRef.current].reverse()) {
        if (intercept()) return true;
      }
      executeBackRef.current();
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => subscription.remove();
  }, [showBackButton]);

  // Mobile Gesture Shortcut: Double Tap Header Title to Switch Role / Villa Unit Context
  const handleHeaderPress = () => {
    if (!enableHeaderDoubleTap) return;
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300; // ms

    if (lastTapRef.current && now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      lastTapRef.current = 0;
      // Double tap triggered: Open Role / Villa switcher modal
      setShowRoleModal(true);
    } else {
      lastTapRef.current = now;
    }
  };

  const DynamicIcon = React.useMemo(() => {
    if (!iconName) return undefined;
    return getLucideIcon(iconName) || Layers;
  }, [iconName]);

  const hasChildren = React.Children.toArray(children).filter(Boolean).length > 0;
  const topInsetPadding = Math.max(insets.top, 12);

  // A screen that passes its own `skeleton` opts in to the placeholder even when
  // it keeps rendering children; screens that render nothing while loading get
  // the generic one. `loaderVariant="none"` opts out entirely.
  const showContentPlaceholder =
    loading && loaderVariant !== 'none' && (Boolean(skeleton) || !hasChildren);

  const showHeader = !hideHeader;
  const isFocused = useSafeIsFocused();

  // Scroll down hides the title row (same signal that tucks the bottom bar away); scroll up shows it.
  // The status-bar inset stays, so content never slides under the clock.
  const canCollapseHeader = showHeader && collapsibleHeader;
  const headerCollapse = useSharedValue(0);
  const titleBlockHeight = useSharedValue(0);
  React.useEffect(() => {
    headerCollapse.value = withTiming(canCollapseHeader && isCompact ? 1 : 0, {
      duration: isCompact ? 200 : 180,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [canCollapseHeader, isCompact, headerCollapse]);
  const titleBlockStyle = useAnimatedStyle(() => {
    if (titleBlockHeight.value <= 0) return {};
    return {
      height: titleBlockHeight.value * (1 - headerCollapse.value),
      opacity: 1 - headerCollapse.value,
    };
  });
  // The overlap only exists to tuck a rounded content sheet under a navy band.
  // A light header is the same colour as the sheet, so there is nothing to
  // overlap: the pull-up and the padding that compensated for it were just
  // dead space under the title on every screen.
  const sheetPull = lightHeader ? 0 : SHEET_OVERLAP;
  const sheetOffsetStyle = useAnimatedStyle(() => ({ marginTop: -sheetPull * (1 - headerCollapse.value) }));
  const ink = lightHeader ? 'text-foreground' : 'text-navy-foreground';

  return (
    <BackInterceptorContext.Provider value={showBackButton ? registerBackInterceptor : null}>
    <View className={cn('flex-1 min-h-0 relative', showHeader && !lightHeader ? 'bg-navy' : 'bg-background', className)}>
      {/* Calm canvas wash shared with the rest of the app. It sits at the root so
          the light falls across the header band as well as the content. */}
      {showHeader && !lightHeader ? null : <AppBackground />}
      {/* The header is a navy band, so status-bar content is light while this screen is focused.
          Screens kept mounted underneath must not hold the status bar style. */}
      {showHeader && isFocused ? <StatusBar style={lightHeader && !isDark ? 'dark' : 'light'} /> : null}

      {/* Header band: navy surface carrying the title, back button and actions.
          Standard screens own the top inset here; full-screen flows render a custom
          header which already includes the device safe area. */}
      {showHeader && (
        <View style={{ paddingTop: topInsetPadding }} className={cn('z-30 overflow-hidden', lightHeader ? 'bg-background' : 'bg-navy')}>
          {/* Soft brand glow and rings in the top-right corner of the band */}
          {!lightHeader ? <View pointerEvents="none" className="absolute inset-0">
            <Svg width="100%" height="100%" viewBox="0 0 360 120" preserveAspectRatio="xMaxYMin slice">
              <Defs>
                <RadialGradient id="shellHeaderGlow" cx="100%" cy="0%" r="70%">
                  <Stop offset="0%" stopColor={colors.primary} stopOpacity={0.34} />
                  <Stop offset="60%" stopColor={colors.primary} stopOpacity={0.06} />
                  <Stop offset="100%" stopColor={colors.primary} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="120" fill="url(#shellHeaderGlow)" />
              <Circle cx="338" cy="8" r="54" stroke={colors.onNavy} strokeOpacity={0.08} strokeWidth={1} fill="none" />
              <Circle cx="338" cy="8" r="92" stroke={colors.onNavy} strokeOpacity={0.05} strokeWidth={1} fill="none" />
            </Svg>
          </View> : null}

          <Animated.View style={[{ overflow: 'hidden' }, titleBlockStyle]}>
          <Animated.View
            entering={enter.fade(0)}
            className="px-screen tablet:px-6 pt-1"
            style={{ paddingBottom: lightHeader ? 10 : SHEET_OVERLAP + 14 }}
            onLayout={(e) => {
              // Only the fully shown size is the real height; ignore in-between sizes while it animates.
              if (headerCollapse.value > 0) return;
              titleBlockHeight.value = e.nativeEvent.layout.height;
            }}
          >
            <View className="max-w-4xl mx-auto w-full gap-1" style={fullWidthStyle}>
              {/* Main Action & Title Row: Back button, Icon, Title and Action slot perfectly aligned */}
              <View className="h-11 flex-row items-center justify-between gap-2">
                <View className="flex-row items-center flex-1 min-w-0 me-1">
                  {showBackButton && (
                    <PressableScale
                      onPress={executeBackNavigation}
                      scaleTo={0.88}
                      hitSlop={4}
                      style={{ marginEnd: 12 }}
                      accessibilityRole="button"
                      accessibilityLabel="Go back"
                    >
                      <View className={cn('size-10 items-center justify-center rounded-full shrink-0', lightHeader ? 'bg-card border border-border shadow-2xs' : 'bg-navy-foreground/10')}>
                        <Icon as={ChevronLeft} size={20} className={ink} />
                      </View>
                    </PressableScale>
                  )}

                  {DynamicIcon && (!showBackButton || showIconWithBackButton) ? (
                    <View className="me-3 size-10 rounded-full bg-primary items-center justify-center shrink-0">
                      <Icon as={DynamicIcon} size={20} className="text-primary-foreground" />
                    </View>
                  ) : null}

                  {/* Double Tap Gesture Header Area with Unified Title & Subtitle */}
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleHeaderPress}
                    className="flex-1 justify-center active:opacity-80 min-w-0"
                    accessibilityHint="Double tap header title to switch active Role or Villa Unit"
                    accessibilityLabel={subtitle ? `${translateText(title)}. ${translateText(subtitle)}` : translateText(title)}
                  >
                    {/* One size on every screen. Shrinking to fit gave each screen a different
                        title size and dropped it below the back button; long names wrap instead. */}
                    <Text
                      numberOfLines={2}
                      maxFontSizeMultiplier={1.1}
                      className={cn(ink, 'text-lg leading-[21px] tablet:text-2xl tablet:leading-7 font-extrabold tracking-tight', titleClassName)}
                    >
                      {translateText(title)}
                    </Text>
                    {/* Headers show only the feature name; `subtitle` is kept for accessibility. */}
                  </Pressable>
                </View>

                {/* Header Right Action Slots + Global Navigation Trigger Button.
                    Each action brings its own surface; the slot adds none. */}
                {(headerRight || showGlobalNavButton) ? (
                  <View className="flex-row items-center gap-2 shrink-0">
                    {headerRight ? (
                      // Layout only. This used to draw its own tinted, outlined capsule, so
                      // every header button rendered as a button inside a button. The fixed
                      // height stops a taller action from pushing the title down.
                      <View className="h-11 flex-row items-center">{headerRight}</View>
                    ) : null}

                    {showGlobalNavButton ? (
                      <PressableScale
                        onPress={() => setShowGlobalNavModal(true)}
                        scaleTo={0.88}
                        hitSlop={4}
                        accessibilityRole="button"
                        accessibilityLabel={t('global_navigation', 'Global Easy Navigation')}
                      >
                        <View className={cn('size-10 rounded-full items-center justify-center', lightHeader ? 'bg-card border border-border shadow-2xs' : 'bg-navy-foreground/10')}>
                          <Icon as={Compass} size={18} className={ink} />
                        </View>
                      </PressableScale>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          </Animated.View>
          </Animated.View>
        </View>
      )}

      {/* Content sheet: the canvas rises over the header band with rounded top corners. */}
      <Animated.View
        entering={showHeader ? enter.rise(1) : undefined}
        className={cn(
          'flex-1 min-h-0',
          showHeader && !lightHeader
            ? 'z-30 overflow-hidden rounded-t-3xl bg-background'
            : 'bg-transparent',
        )}
        style={[{ flex: 1, minHeight: 0 }, showHeader ? sheetOffsetStyle : undefined]}
      >
      {/* Error banner */}
      {error ? (
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="bg-danger-soft border border-danger/20 rounded-xl mx-screen tablet:mx-6 mb-2 px-4 py-3 flex-row items-start justify-between"
        >
          <View className="flex-row items-start flex-1 me-2">
            <Icon as={AlertCircle} size={18} className="text-danger me-2 mt-0.5 shrink-0" />
            {/* Two lines cut most server messages mid-sentence, which is exactly
                when the wording matters. The banner grows instead. */}
            <Text className="text-danger text-xs font-medium flex-1" numberOfLines={4}>
              {translateText(error)}
            </Text>
          </View>
          <View className="flex-row items-center gap-2 shrink-0">
            {supportEmail ? <Pressable
              onPress={() => {
                void openSupportMail(
                  `Nahom App Error Report: ${title}`,
                  `Screen: ${title}
Error: ${error}
Platform: ${Platform.OS}
Time: ${new Date().toISOString()}`
                );
              }}
              className="min-h-touch px-3 rounded-lg border border-danger/30 flex-row items-center gap-1 active:opacity-75"
              accessibilityRole="button"
              accessibilityLabel="Email App Developer"
            >
              <Icon as={Mail} size={14} className="text-danger" />
              <Text className="text-2xs font-bold text-danger">Contact Dev</Text>
            </Pressable> : null}
            {onRetry ? (
              <Pressable
                onPress={onRetry}
                className="bg-destructive min-h-touch px-4 justify-center rounded-lg active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel={t('retry', 'Retry')}
              >
                <Text className="text-destructive-foreground text-xs font-semibold">{t('retry', 'Retry')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Main content area.
          While loading, the page content is replaced by a placeholder shaped like
          the content that is coming. The header band above and the global bottom
          navigation bar both stay mounted, so only this region changes. */}
      {showContentPlaceholder ? (
        <View className="flex-1 bg-transparent py-2 max-w-4xl mx-auto w-full" style={fullWidthStyle}>
          {loaderVariant === 'spinner' ? (
            <View className="flex-1 items-center justify-center">
              <ProgressLoader />
            </View>
          ) : (
            // Scrolls so a tall placeholder (a month grid, stacked chart panels)
            // is not clipped, but takes no touches: there is nothing to tap yet.
            <ScrollView
              pointerEvents="none"
              className="flex-1"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: shouldShowBottomNav
                  ? Math.max(insets.bottom + 70, 84)
                  : Math.max(insets.bottom + 16, 20),
              }}
            >
              {skeleton ?? <SkeletonList count={5} />}
            </ScrollView>
          )}
        </View>
      ) : scrollable ? (
        <KeyboardAwareScrollView 
          ref={scrollableRef}
          extraScrollHeight={48}
          className="flex-1 min-h-0 bg-transparent"
          style={{ flex: 1, minHeight: 0 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          alwaysBounceVertical={true}
          {...scrollHandlerProps}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom:
              shouldShowBottomNav && !isCompact
                ? Math.max(insets.bottom + 70, 84)
                : Math.max(insets.bottom + 16, 20),
          }}
        >
          <View className="flex-1 max-w-4xl mx-auto w-full" style={fullWidthStyle}>
            {children}
          </View>
        </KeyboardAwareScrollView>
      ) : (
        <KeyboardAvoidingContainer
          className="flex-1 min-h-0 bg-transparent"
          style={{ flex: 1, minHeight: 0 }}
        >
          <View className="flex-1 min-h-0 bg-transparent max-w-4xl mx-auto w-full" style={fullWidthStyle}>
            {children}
          </View>
        </KeyboardAvoidingContainer>
      )}

      </Animated.View>

      {/* Global Easy Navigation Modal (Triggered from Compass Icon Button) */}
      {showGlobalNavModal && (
        <GlobalNavModal
          visible={showGlobalNavModal}
          onClose={() => setShowGlobalNavModal(false)}
        />
      )}

      {/* Role Context Switcher Modal (Triggered by Double Tap Gesture) */}
      {showRoleModal && (
        <RoleSwitchModal
          visible={showRoleModal}
          onClose={() => setShowRoleModal(false)}
        />
      )}

      {/* Villa Unit Context Switcher Modal */}
      {showVillaModal && (
        <VillaSwitchModal
          visible={showVillaModal}
          onClose={() => setShowVillaModal(false)}
          activeVilla={selectedVilla}
          onSelectVilla={(v) => setSelectedVilla(v)}
        />
      )}

    </View>
    </BackInterceptorContext.Provider>
  );
}
