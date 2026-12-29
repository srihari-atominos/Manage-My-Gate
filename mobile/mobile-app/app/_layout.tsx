import { Icon } from '@/components/ui/icon';
import { useShakeToSos } from '@/src/features/sos/hooks/useShakeToSos';
import '@/src/utils/passiveEventHelper';
import '@/src/utils/consoleFilter';
import '@/src/utils/cryptoPolyfill';
import '@/global.css';
import React, { useEffect, useMemo, useRef } from 'react';

// Suppress synchronous console logs in production release builds to prevent Hermes JNI logcat bottlenecks
if (!__DEV__) {
  console.log = () => {};
  console.info = () => {};
  console.debug = () => {};
}

import { PortalHost } from '@rn-primitives/portal';
import { ReceiptSourceSheet } from '@/components/ui/ReceiptSourceSheet';
import { ShareIntentHandler } from '@/src/features/personalExpense/ShareIntentHandler';
import { recordPath } from '@/src/utils/navTrail';
import { premiumScreenTransition } from '@/src/utils/screenTransitions';
import { Stack, useSegments, useGlobalSearchParams, useRootNavigationState, usePathname } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { getUiPersona } from '@/src/features/persona/persona';
import { ResidentLookProvider } from '@/src/features/persona/residentLook';
import { resolvePersonaHref } from '@/src/features/persona/personaRoutes';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme, colorScheme as nwColorScheme } from 'nativewind';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from '@/src/store/store';
import { View, I18nManager, Linking, Platform } from 'react-native';
import { useTabletLayout } from '@/src/hooks/useTabletLayout';
import { AlertTriangle, Mail } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';



// Enforce standard Left-to-Right layout across all languages (including Arabic)
try {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
} catch (e) {}

// Suppress BFCache WebSocket disconnection crash on Web in DEV mode
if (__DEV__ && Platform.OS === 'web' && typeof window !== 'undefined') {
  const handlePageShow = (event: any) => {
    // If the page is restored from the Back-Forward Cache, WebSockets are dead.
    // Force a clean reload to reconnect the Expo HMR CLI and Socket.io.
    if (event?.persisted) {
      window.location.reload();
    }
  };
  window.addEventListener('pageshow', handlePageShow);
}

// Web performance note: do not globally patch DOM event listeners or scan the full
// DOM on keyboard input. Those workarounds make scrolling and clicks slower than
// the warnings they attempted to hide. React Native Web owns its own event setup.

import { SafeAreaProvider } from 'react-native-safe-area-context';
import { openSupportMail, useSupportEmail } from '@/src/services/supportContact';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { setDefaultPhoneCountry } from '@/src/utils/phone';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import {
  useFonts,
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
  HankenGrotesk_700Bold,
  HankenGrotesk_800ExtraBold,
} from '@expo-google-fonts/hanken-grotesk';
import storage from '@/src/utils/storage';
import i18n, { I18nProvider } from '@/src/utils/i18n';
import * as SplashScreen from 'expo-splash-screen';
import useAutoUpdate from '@/src/hooks/useAutoUpdate';
import usePushNotifications from '@/src/features/notification/hooks/usePushNotifications';
import { clearPendingRoute, setPendingRoute } from '@/src/features/notification/store/notificationSlice';
import { useGlobalAppSocket } from '@/src/hooks/useGlobalAppSocket';
import { getDeferredHandoffContext } from '@/src/features/auth/services/deferredDeepLinkService';
import { GlobalNotificationPresenter } from '@/components/feedback/GlobalNotificationPresenter';
import { AnimatedSplash } from '@/components/feedback/AnimatedSplash';
import { ForceUpdateGate } from '@/components/feedback/ForceUpdateGate';
import { AppLoader } from '@/components/ui/AppLoader';
import { ConnectionNotice } from '@/src/features/network/ConnectionNotice';
import { NetworkRecoveryProvider } from '@/src/features/network/NetworkRecoveryProvider';
import { BottomNavScrollProvider } from '@/components/navigation/BottomNavScrollContext';
import { GlobalBottomNav, GlobalBottomNavProvider } from '@/components/navigation/GlobalBottomNav';
import { VoiceAssistantModal } from '@/src/features/voiceAssistant';
import { installLocalizedAlertTranslation } from '@/src/utils/alertUtils';
import { configureCrashReporter, installGlobalCrashHandler, reportCrash, wrapRootWithSentry } from '@/src/services/crashReporter';
import { getApiBaseUrl } from '@/src/services/apiClient';
import { useOfflineQueueSync } from '@/src/hooks/useOfflineQueueSync';
import { hasActiveCommunity, resolveHomeRoute, SIGNED_IN_AUTH_ROUTES } from '@/src/features/auth/utils/landing';
import { brand, palette } from '@/lib/theme/tokens';

installLocalizedAlertTranslation();
configureCrashReporter(getApiBaseUrl);
installGlobalCrashHandler();

// Default theme is light (white): start light before the saved preference loads,
// so a phone in system dark mode does not flash the dark theme first.
try {
  nwColorScheme.set('light');
} catch {}

// Prevent splash screen from auto-hiding before asset loading is complete
SplashScreen.preventAutoHideAsync().catch(() => {});

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const supportEmail = useSupportEmail();
  useEffect(() => {
    reportCrash(error, { source: 'root', fatal: true });
  }, [error]);
  const handleContactDev = () => {
    void openSupportMail(
      'Nahom App Crash Report',
      `Hi Nahom Support Team,

I encountered a crash in the app:

Error: ${error?.message || 'Unknown'}

Stack Trace:
${error?.stack || 'None'}

Platform: ${Platform.OS}
Date: ${new Date().toISOString()}`
    );
  };

  return (
    <View className="flex-1 items-center justify-center p-6 bg-background">
      <View className="w-14 h-14 rounded-2xl bg-destructive/10 border border-destructive/20 items-center justify-center mb-4">
        <Icon as={AlertTriangle} size={28} className="text-destructive" />
      </View>
      <Text className="text-lg font-bold text-foreground text-center mb-1">
        Something Went Wrong
      </Text>
      <Text className="text-xs text-muted-foreground text-center mb-6 leading-relaxed max-w-xs">
        {error?.message || 'An unexpected error occurred in the application.'}
      </Text>
      <View className="flex-row items-center gap-3 w-full max-w-xs">
        <Button onPress={retry} className="flex-1" accessibilityLabel="Try Again">
          Try Again
        </Button>
        {supportEmail ? (
          <Button
            variant="outline"
            onPress={handleContactDev}
            className="flex-1"
            leftIcon={Mail}
            accessibilityLabel="Email App Developer"
          >
            Contact Support
          </Button>
        ) : null}
      </View>
    </View>
  );
}

// AuthRouteGuard runs inside Provider/ThemeProvider context
function AuthRouteGuard() {
  const dispatch = useDispatch();
  const { isAuthenticated, isInitialized, user, bootstrap } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const pathname = usePathname();
  React.useEffect(() => { recordPath(pathname || ''); }, [pathname]);
  const searchParams = useGlobalSearchParams<{ intent?: string; token?: string; code?: string; [key: string]: any }>();
  const rootNavigationState = useRootNavigationState();
  const pendingRoute = useSelector((state: any) => state.notification?.pendingRoute);
  const lastNavigationRef = useRef<{ target: string; at: number } | null>(null);

  // Initialize global real-time Socket.io engine
  useGlobalAppSocket();
  // Send actions saved while offline (e.g. complaints) once the connection is back
  useOfflineQueueSync();

  // Check and apply EAS Over-The-Air (OTA) updates automatically
  useAutoUpdate();

  // Initialize and listen to device push notifications
  usePushNotifications();
  // Shake the phone to open the SOS countdown (opt-in, Settings)
  useShakeToSos();

  // Phone numbers typed without a country code default to the community country
  useEffect(() => {
    setDefaultPhoneCountry(user?.orgCountryCode);
  }, [user?.orgCountryCode]);

  const stableSearchParams = useMemo(() => ({ ...searchParams }), [JSON.stringify(searchParams || {})]);
  const stableSegmentsKey = JSON.stringify(segments || []);

  const replaceOnce = (target: any) => {
    const targetKey = typeof target === 'string'
      ? target
      : `${target?.pathname || ''}?${JSON.stringify(target?.params || {})}`;
    const targetPath = typeof target === 'string' ? target.split('?')[0] : target?.pathname;
    const now = Date.now();
    const last = lastNavigationRef.current;

    if (!targetPath || targetPath === pathname) return;
    if (last?.target === targetKey && now - last.at < 1500) return;

    lastNavigationRef.current = { target: targetKey, at: now };
    // The tab bar has not set the persona yet when a notification opens the app.
    router.replace(resolvePersonaHref(target, getUiPersona(user)) as any);
  };

  // Restore language and session state on startup. Theme restoration is handled
  // by RootLayout so authentication routes can keep a fixed light appearance.
  useEffect(() => {
    bootstrap();
    const restorePreferences = async () => {
      try {
        await i18n.initLanguage();
      } catch (e) {
        console.warn('Failed to restore language preference on startup:', e);
      }
    };
    restorePreferences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle dynamic routing redirects depending on session state once navigation state is ready
  useEffect(() => {
    if (!rootNavigationState?.key || !isInitialized) return;

    const segs = (segments || []) as string[];
    const firstSegment = segs[0] as string | undefined;
    const currentRoute = segs[1] as string | undefined;
    const inAuthGroup = firstSegment === '(auth)';
    const isRoot = !firstSegment || firstSegment === 'index';
    const u = user as any;

    const isExplicitNonInviteAuthRoute = inAuthGroup && currentRoute && currentRoute !== 'login';

    const hasTokenParam = !!(searchParams?.token || searchParams?.code);
    const isWebInviteUrl =
      typeof window !== 'undefined' &&
      typeof window.location !== 'undefined' &&
      window.location?.pathname &&
      (window.location.pathname.startsWith('/invite/') ||
       window.location.pathname === '/login' ||
       window.location.pathname.startsWith('/(auth)/login'));

    const isInviteRoute =
      !isExplicitNonInviteAuthRoute &&
      (firstSegment === 'invite' ||
        firstSegment === 'login' ||
        (inAuthGroup && currentRoute === 'login') ||
        (isRoot && (hasTokenParam || isWebInviteUrl)));

    if (isInviteRoute) {
      if (firstSegment === 'invite') {
        return;
      }
      if (firstSegment !== '(auth)' || currentRoute !== 'login') {
        let tokenToPass = stableSearchParams?.token || stableSearchParams?.code;
        if (!tokenToPass && typeof window !== 'undefined' && window.location?.href) {
          const match = window.location.href.match(/[\/?&](?:token|code)=([^&#]+)|\/invite\/(?:app\/|web\/)?([a-f0-9]{32,64}|[^/?&#]+)/i);
          if (match) {
            tokenToPass = match[1] || match[2];
          }
        }
        replaceOnce({
          pathname: '/(auth)/login',
          params: { ...stableSearchParams, ...(tokenToPass ? { token: tokenToPass } : {}) },
        });
      }
      return;
    }

    const hasOrg = hasActiveCommunity(u);
    // Auth screens a signed-in user may legitimately be on (no community yet, choosing an invitation)
    const isSignedInAuthRoute = inAuthGroup && !!currentRoute && SIGNED_IN_AUTH_ROUTES.has(currentRoute);

    // On root route (/ or index), app/index.tsx handles initial redirect cleanly. Avoid racing.
    if (isRoot) {
      return;
    }

    // Fast path: signed-in users navigating within the resident app have already passed auth gating
    if (isAuthenticated && hasOrg && !pendingRoute && firstSegment === '(resident)') {
      return;
    }

    if (!isAuthenticated && !inAuthGroup) {
      let cancelled = false;
      // Billing email links (/billing/invoice/<id>): return there after login.
      if (pathname?.startsWith('/billing/invoice/')) {
        dispatch(setPendingRoute(pathname));
      }
      // Check for deferred handoff or invitation token from Google Play Install Referrer on first launch
      getDeferredHandoffContext()
        .then((context) => {
          if (cancelled) return;
          if (context) {
            if (context.type === 'handoff') {
              replaceOnce(`/invite/handoff/${context.value}` as any);
            } else {
              replaceOnce({
                pathname: '/(auth)/login',
                params: { token: context.value },
              });
            }
          } else {
            replaceOnce('/(auth)/login');
          }
        })
        .catch(() => {
          if (cancelled) return;
          replaceOnce('/(auth)/login');
        });
      return () => {
        cancelled = true;
      };
    } else if (isAuthenticated) {
      if (!hasOrg) {
        if (!isSignedInAuthRoute) {
          replaceOnce(resolveHomeRoute(u) as any);
        }
      } else if (inAuthGroup && !isSignedInAuthRoute) {
          if (pendingRoute) dispatch(clearPendingRoute());
          replaceOnce('/(resident)/dashboard');
        } else if (pendingRoute) {
          console.log('[AuthRouteGuard] Navigating to pending notification destination:', pendingRoute);
          dispatch(clearPendingRoute());
          replaceOnce(pendingRoute as any);
        }
    }
  }, [isAuthenticated, isInitialized, rootNavigationState?.key, stableSegmentsKey, pathname, user, pendingRoute, dispatch, stableSearchParams]);

  return null;
}

// Inner navigation container: consumes route segments without forcing RootLayout and global providers to re-render
function RootNavigationContent({ colorScheme }: { colorScheme?: string }) {
  const segments = useSegments();
  const isAuthRoute = segments[0] === '(auth)';
  const { contentMaxWidth: tabletContentMaxWidth } = useTabletLayout();

  return (
    <ResidentLookProvider>
      {/* Auth screens open on the navy brand hero, so they always use light status-bar content. */}
      <StatusBar
        style={isAuthRoute || colorScheme === 'dark' ? 'light' : 'dark'}
        {...({ backgroundColor: isAuthRoute ? brand.navy : palette[colorScheme === 'dark' ? 'dark' : 'light'].background } as any)}
      />
      <View
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          maxWidth: isAuthRoute ? undefined : tabletContentMaxWidth,
          alignSelf: 'center',
        }}
      >
        <Stack screenOptions={{ headerShown: false, freezeOnBlur: true, ...premiumScreenTransition }} />
        {/* One shared bottom bar for every screen that asks for it. */}
        <GlobalBottomNav />
        {/* One AI assistant for the whole app, so the AI button opens it instantly from any page. */}
        <VoiceAssistantModal />
      </View>
      <AuthRouteGuard />
      <ShareIntentHandler />
      <ReceiptSourceSheet />
      <ForceUpdateGate />
      <GlobalNotificationPresenter />
      <PortalHost />
      <AnimatedSplash />
    </ResidentLookProvider>
  );
}

function RootLayout() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const setColorSchemeRef = useRef(setColorScheme);
  setColorSchemeRef.current = setColorScheme;

  useEffect(() => {
    let isMounted = true;

    const restoreTheme = async () => {
      try {
        const savedTheme = await storage.getItem('theme_preference');
        if (!isMounted) return;

        if (savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'system') {
          setColorSchemeRef.current(savedTheme);
        } else {
          setColorSchemeRef.current('light');
          await storage.setItem('theme_preference', 'light');
        }
      } catch (e) {
        if (isMounted) {
          setColorSchemeRef.current('light');
          console.warn('Failed to restore theme on startup:', e);
        }
      }
    };

    restoreTheme();
    return () => {
      isMounted = false;
    };
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Web Accessibility: Prevent Chrome "Blocked aria-hidden on an element because its descendant retained focus"
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') return;

    const handleAriaHiddenCheck = () => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl !== document.body && typeof activeEl.blur === 'function') {
        const hiddenAncestor = activeEl.closest('[aria-hidden="true"], [style*="display: none"]');
        if (hiddenAncestor) {
          activeEl.blur();
        }
      }
    };

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (
            mutation.type === 'attributes' &&
            (mutation.attributeName === 'aria-hidden' || mutation.attributeName === 'style')
          ) {
            handleAriaHiddenCheck();
          }
        }
      });
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['aria-hidden', 'style'],
        subtree: true,
      });
    }

    let checkRaf: number | null = null;
    const handleFocusOrBlur = () => {
      if (checkRaf != null) cancelAnimationFrame(checkRaf);
      checkRaf = requestAnimationFrame(() => {
        handleAriaHiddenCheck();
        checkRaf = null;
      });
    };

    window.addEventListener('focusin', handleFocusOrBlur, true);
    window.addEventListener('blur', handleFocusOrBlur, true);

    return () => {
      if (observer) observer.disconnect();
      if (checkRaf != null) cancelAnimationFrame(checkRaf);
      window.removeEventListener('focusin', handleFocusOrBlur, true);
      window.removeEventListener('blur', handleFocusOrBlur, true);
    };
  }, []);

  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: palette[colorScheme === 'dark' ? 'dark' : 'light'].background }}>
        <AppLoader variant="block" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1, minHeight: 0 }}>
        <View className={colorScheme === 'dark' ? 'dark flex-1 min-h-0 bg-background' : 'flex-1 min-h-0 bg-background'}>
          <Provider store={store}>
            <I18nProvider>
              <NetworkRecoveryProvider notice={<ConnectionNotice />}>
                <BottomSheetModalProvider>
                  <BottomNavScrollProvider>
                    <GlobalBottomNavProvider>
                      <RootNavigationContent colorScheme={colorScheme} />
                    </GlobalBottomNavProvider>
                  </BottomNavScrollProvider>
                </BottomSheetModalProvider>
              </NetworkRecoveryProvider>
            </I18nProvider>
          </Provider>
        </View>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

export default wrapRootWithSentry(RootLayout);

