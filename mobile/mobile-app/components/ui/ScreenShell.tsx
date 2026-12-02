import React, { useState, useRef } from 'react';
import {
  View,
  Pressable,
  TouchableOpacity,
  ScrollView,
  BackHandler,
  Keyboard,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useRouter, usePathname, useNavigation } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openSupportMail, useSupportEmail } from '@/src/services/supportContact';
import { ChevronLeft, AlertCircle, Compass, Mail, Layers } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { Text } from './text';
import { Icon } from './icon';
import { Skeleton } from './Skeleton';
import { ProgressLoader } from '../feedback/ProgressLoader';
import { KeyboardAwareScrollView } from '../layout/KeyboardAwareScrollView';
import { cn } from '../../lib/utils';
import { lazyComponent } from '../../src/utils/lazyComponent';
import { BottomNavigationBar } from '../navigation/BottomNavigationBar';
import { useBottomNavScroll, YOUTUBE_PHYSICS } from '../navigation/BottomNavScrollContext';
import { useTranslation } from '../../src/utils/i18n';
import { AppBackground } from './AppBackground';
import { useTabletLayout } from '../../src/hooks/useTabletLayout';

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
  collapsibleHeader?: boolean;   // Move top header up/down dynamically with scroll (default: true)
  showIconWithBackButton?: boolean; // Show icon badge even when back button is active (default: false)
  showGlobalNavButton?: boolean; // Force show compass navigation button even with headerRight (default: false)
  loaderVariant?: 'skeleton' | 'spinner' | 'none'; // Defines what loader to show when loading
  disableInteractionDeferral?: boolean; // Set to true if a screen shouldn't wait for interactions
}

export function ScreenShell({
  title,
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
  collapsibleHeader = true,
  showIconWithBackButton = false,
  showGlobalNavButton = false,
  loaderVariant = 'skeleton',
  disableInteractionDeferral = false,
}: ScreenShellProps) {
  const { fullWidthStyle } = useTabletLayout();
  const router = useRouter();
  const pathname = usePathname() || '';
  const insets = useSafeAreaInsets();
  const supportEmail = useSupportEmail();
  const { t, translateText, language } = useTranslation();
  const { isCompact, setIsCompact, scrollHandlerProps, headerTranslateY, registerScrollRef } = useBottomNavScroll();
  const scrollableRef = React.useRef<any>(null);
  const headerHeightSV = useSharedValue(0);
  const topInsetExpanded = Math.max(insets.top, 12);
  const topInsetCollapsed = insets.top;

  React.useEffect(() => {
    if (scrollable && scrollableRef.current && typeof registerScrollRef === 'function') {
      return registerScrollRef(scrollableRef);
    }
  }, [scrollable, registerScrollRef]);

  const topInsetAnimatedStyle = useAnimatedStyle(() => {
    if (!collapsibleHeader) return { height: topInsetExpanded };
    const collapseDistance = YOUTUBE_PHYSICS?.HEADER_HEIGHT ?? 56;
    const rawProgress =
      1 + (headerTranslateY ? headerTranslateY.value : 0) / collapseDistance;
    const progress = Math.max(0, Math.min(1, rawProgress));
    return {
      height: topInsetCollapsed + (topInsetExpanded - topInsetCollapsed) * progress,
    };
  }, [collapsibleHeader, topInsetExpanded, topInsetCollapsed]);

  const headerAnimatedStyle = useAnimatedStyle(() => {
    if (!collapsibleHeader) return { opacity: 1 };
    const collapseDistance = YOUTUBE_PHYSICS?.HEADER_HEIGHT ?? 56;
    const rawProgress =
      1 + (headerTranslateY ? headerTranslateY.value : 0) / collapseDistance;
    const progress = Math.max(0, Math.min(1, rawProgress));
    if (headerHeightSV.value <= 0) {
      return { opacity: progress };
    }
    return {
      height: headerHeightSV.value * progress,
      opacity: progress,
      overflow: 'hidden',
    };
  }, [collapsibleHeader]);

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
    // Safe fallback if no history exists in any ancestor navigator
    router.replace('/(resident)/dashboard' as any);
    return true;
  }, [onBackPress, router, navigation]);

  // Hardware Back Button Handler for Android / Mobile devices
  React.useEffect(() => {
    if (!showBackButton) return;

    const onHardwareBack = () => {
      executeBackNavigation();
      return true;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => subscription.remove();
  }, [showBackButton, executeBackNavigation]);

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

  return (
    <View className={cn('flex-1 bg-background relative', className)}>
      {/* Global Luxury Warm Peach-to-Ivory Background Layer */}
      <AppBackground />

      {/* Standard screens own this inset. Full-screen flows render a custom
          header which already includes the device safe area. */}
      {!hideHeader && (
        <Animated.View
          style={topInsetAnimatedStyle}
          className="bg-transparent z-30"
        />
      )}

      {/* Header row (seamless transparent header showing warm peach gradient) */}
      {!hideHeader && (
        <Animated.View
          style={headerAnimatedStyle}
          className="bg-transparent overflow-hidden z-30"
        >
          <View
            onLayout={(e) => {
              const h = Math.ceil(e.nativeEvent.layout.height);
              if (h > 0 && !isCompact && Math.abs(h - headerHeightSV.value) > 1) {
                headerHeightSV.value = h;
              }
            }}
            className="px-4 pt-1 pb-2.5"
          >
            <View className="max-w-4xl mx-auto w-full gap-1" style={fullWidthStyle}>
            {/* Main Action & Title Row: Back button, Icon, Title and Action slot perfectly aligned */}
            <View className="flex-row items-center justify-between gap-2 min-h-[44px]">
              <View className="flex-row items-center flex-1 min-w-0 me-1">
                {showBackButton && (
                  <Pressable
                    onPress={executeBackNavigation}
                    className="me-2.5 p-2 rounded-xl bg-secondary/80 active:bg-secondary shrink-0 border border-border/60 shadow-2xs"
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                  >
                    <Icon as={ChevronLeft} size={20} className="text-foreground" />
                  </Pressable>
                )}

                {DynamicIcon && (!showBackButton || showIconWithBackButton) ? (
                  <View className="me-2.5 size-9 rounded-xl bg-primary/10 items-center justify-center border border-primary/20 shrink-0">
                    <Icon as={DynamicIcon} size={18} className="text-primary" />
                  </View>
                ) : null}

                {/* Double Tap Gesture Header Area with Unified Title & Subtitle */}
                <Pressable
                  onPress={handleHeaderPress}
                  className="flex-1 justify-center active:opacity-80 min-w-0"
                  accessibilityHint="Double tap header title to switch active Role or Villa Unit"
                >
                  <Text
                    numberOfLines={2}
                    minimumFontScale={0.75}
                    className="text-foreground text-[19px] sm:text-[23px] font-extrabold tracking-tight leading-tight"
                    style={{ fontWeight: '800' }}
                  >
                    {translateText(title)}
                  </Text>
                  {subtitle ? (
                    <Text
                      numberOfLines={3}
                      className="text-xs sm:text-sm text-muted-foreground font-medium leading-tight mt-0.5"
                    >
                      {translateText(subtitle)}
                    </Text>
                  ) : null}
                </Pressable>
              </View>

              {/* Header Right Action Slots + Global Navigation Trigger Button */}
              {(headerRight || showGlobalNavButton) ? (
                <View className="flex-row items-center gap-1.5 shrink-0">
                  {headerRight ? headerRight : null}

                  {showGlobalNavButton ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setShowGlobalNavModal(true)}
                      hitSlop={4}
                      className="min-h-11 min-w-11 p-2 rounded-xl bg-secondary/80 border border-border/80 items-center justify-center shadow-2xs"
                      accessibilityRole="button"
                      accessibilityLabel={t('global_navigation', 'Global Easy Navigation')}
                    >
                      <Icon as={Compass} size={18} className="text-foreground" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
          </View>
        </Animated.View>
      )}

      {/* Error banner */}
      {error ? (
        <View className="bg-destructive/10 border-b border-destructive/20 px-3.5 py-2.5 flex-row items-center justify-between max-w-4xl mx-auto w-full" style={fullWidthStyle}>
          <View className="flex-row items-center flex-1 me-2">
            <Icon as={AlertCircle} size={18} className="text-destructive me-2 shrink-0" />
            <Text className="text-destructive text-xs font-medium flex-1" numberOfLines={2}>
              {translateText(error)}
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5 shrink-0">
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
              className="p-1.5 rounded-lg bg-destructive/15 border border-destructive/30 flex-row items-center gap-1 active:opacity-75"
              accessibilityRole="button"
              accessibilityLabel="Email App Developer"
            >
              <Icon as={Mail} size={13} className="text-destructive" />
              <Text className="text-[11px] font-bold text-destructive">Contact Dev</Text>
            </Pressable> : null}
            {onRetry ? (
              <Pressable
                onPress={onRetry}
                className="bg-destructive px-2.5 py-1.5 rounded-lg active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel={t('retry', 'Retry')}
              >
                <Text className="text-destructive-foreground text-xs font-semibold">{t('retry', 'Retry')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Main content area */}
      {loading && !hasChildren ? (
        <View className="flex-1 bg-transparent px-4 py-2 max-w-4xl mx-auto w-full" style={fullWidthStyle}>
          <Skeleton variant="listItem" count={5} />
        </View>
      ) : scrollable ? (
        <KeyboardAwareScrollView 
          ref={scrollableRef}
          extraScrollHeight={48}
          className="flex-1 bg-transparent"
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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
          className="flex-1 bg-transparent"
        >
          <View className="flex-1 bg-transparent max-w-4xl mx-auto w-full" style={fullWidthStyle}>
            {children}
          </View>
        </KeyboardAvoidingView>
      )}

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

      {/* Down Bar Navigation */}
      {shouldShowBottomNav && <BottomNavigationBar />}
    </View>
  );
}
