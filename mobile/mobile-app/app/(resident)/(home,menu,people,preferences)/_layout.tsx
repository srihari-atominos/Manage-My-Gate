import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaInsetsContext, initialWindowMetrics } from 'react-native-safe-area-context';
import { premiumScreenTransition, fadeScreenTransition } from '@/src/utils/screenTransitions';
import { useAppInsets } from '@/components/navigation/GlobalBottomNav';

/**
 * One stack per tab. Every feature route is shared by all four, so a page
 * opened from a tab stays inside that tab and Back returns to it. The group
 * names never reach a URL: /visitor is still /visitor.
 */
export const unstable_settings = {
  anchor: 'dashboard',
  home: { anchor: 'dashboard' },
  menu: { anchor: 'all-features' },
  people: { anchor: 'directory/index' },
  preferences: { anchor: 'settings/index' },
};

export default function TabStackLayout() {
  const insets = useAppInsets();
  return (
    // UIKit counts the glass bar as part of the bottom safe area. Pages already
    // add their own clearance for the bar, so they keep the device's real insets.
    <SafeAreaInsetsContext.Provider value={insets ?? initialWindowMetrics?.insets ?? null}>
      <Stack screenOptions={{ headerShown: false, freezeOnBlur: true, ...premiumScreenTransition }}>
        <Stack.Screen name="notifications" options={{ ...fadeScreenTransition }} />
      </Stack>
    </SafeAreaInsetsContext.Provider>
  );
}
