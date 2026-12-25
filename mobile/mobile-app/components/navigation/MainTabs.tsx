import React, { useCallback } from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from '../../lib/theme/useTheme';
import { useTranslation } from '@/src/utils/i18n';
import { useBottomNavVisible } from './GlobalBottomNav';
import { MAIN_TABS, resetToTabRoot, usesNativeTabBar } from './tabConfig';
import { useAllowedMainTabs } from './useAllowedMainTabs';

/**
 * Owns the four tab stacks.
 *
 * iOS 26 on iPhone: the system tab bar, so the glass, the highlight and the
 * drag between tabs are all UIKit's own. Everywhere else: the same four stacks
 * with no bar of their own, and the floating bar in `GlobalBottomNav` drives them.
 */
export function MainTabs() {
  return usesNativeTabBar ? <NativeMainTabs /> : <FallbackMainTabs />;
}

function NativeMainTabs() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const visible = useBottomNavVisible();
  const allowed = useAllowedMainTabs();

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
    >
      {MAIN_TABS.map((tab) => (
        <NativeTabs.Trigger
          key={tab.group}
          name={tab.group}
          hidden={!allowed.includes(tab)}
          // Pages already pad their own bottoms to clear the bar.
          disableAutomaticContentInsets
          contentStyle={{ backgroundColor: colors.background }}
        >
          <NativeTabs.Trigger.Icon sf={tab.sf} />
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
      {MAIN_TABS.map((tab) => (
        <Tabs.Screen key={tab.group} name={tab.group} />
      ))}
    </Tabs>
  );
}

export default MainTabs;
