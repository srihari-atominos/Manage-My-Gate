import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from '../../lib/theme/useTheme';
import { useTranslation } from '@/src/utils/i18n';
import { useRouter } from '@/src/utils/safeRouter';
import { setRoutePersona } from '@/src/features/persona/personaRoutes';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { useBottomNavVisible } from './GlobalBottomNav';
import { ALL_TABS, hasNativeTabBar, resetToTabRoot } from './tabConfig';
import { useAllowedMainTabs } from './useAllowedMainTabs';

/**
 * Owns the tab stacks. All of them are registered for everyone; the persona and
 * the role's permissions decide which ones the bar shows.
 *
 * iOS 26 on iPhone: the system tab bar, so the glass, the highlight and the
 * drag between tabs are all UIKit's own. Guards on Android: the Material
 * navigation bar, also drawn by the system. Everywhere else: the same stacks
 * with no bar of their own, and the floating bar in `GlobalBottomNav` drives them.
 */
export function MainTabs() {
  usePersonaRouting();
  return hasNativeTabBar(useUiPersona()) ? <NativeMainTabs /> : <FallbackMainTabs />;
}

/** Points shared links at this persona's tabs, and goes Home when switching role changes them. */
function usePersonaRouting() {
  const persona = useUiPersona();
  const router = useRouter();
  const previous = useRef(persona);

  useLayoutEffect(() => {
    setRoutePersona(persona);
    if (previous.current === persona) return;
    previous.current = persona;
    // The open tab may not exist in the new bar.
    router.replace('/(resident)/dashboard' as any);
  }, [persona, router]);
}

function NativeMainTabs() {
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const visible = useBottomNavVisible();
  const allowed = useAllowedMainTabs();

  // The bar follows child order, so this user's tabs come first, in their own order.
  const tabs = useMemo(
    () => [...allowed, ...ALL_TABS.filter((tab) => !allowed.some((shown) => shown.group === tab.group))],
    [allowed]
  );

  const androidBar =
    Platform.OS === 'android'
      ? {
          backgroundColor: colors.background,
          indicatorColor: isDark ? 'rgba(255,138,36,0.20)' : '#FFF1E4',
          labelVisibilityMode: 'labeled' as const,
        }
      : null;

  const screenListeners = useCallback(
    ({ navigation, route }: any) => ({
      tabPress: () => {
        const live = navigation.getState()?.routes?.find((r: any) => r.key === route.key);
        const reset = resetToTabRoot(live);
        if (reset) navigation.dispatch(reset);
      },
    }),
    []
  );

  return (
    <NativeTabs
      hidden={!visible}
      backBehavior="history"
      minimizeBehavior="never"
      tintColor={colors.primary}
      iconColor={{ default: colors.foreground, selected: colors.primary }}
      labelStyle={{
        default: { color: colors.foreground },
        selected: { color: colors.primary },
      }}
      screenListeners={screenListeners}
      {...androidBar}
    >
      {tabs.map((tab) => (
        <NativeTabs.Trigger
          key={tab.group}
          name={tab.group}
          hidden={!allowed.includes(tab)}
          // Pages already pad their own bottoms to clear the bar.
          disableAutomaticContentInsets
          contentStyle={{ backgroundColor: colors.background }}
        >
          {/* iOS always takes the SF Symbol. */}
          <NativeTabs.Trigger.Icon sf={tab.sf} src={Platform.OS === 'android' ? tab.androidIcon : undefined} />
          <NativeTabs.Trigger.Label>{t(tab.labelKey, tab.label)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function FallbackMainTabs() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={() => null}
      screenOptions={{ headerShown: false, freezeOnBlur: true, lazy: true }}
    >
      {ALL_TABS.map((tab) => (
        <Tabs.Screen key={tab.group} name={tab.group} />
      ))}
    </Tabs>
  );
}

export default MainTabs;
