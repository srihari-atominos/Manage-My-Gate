import { Redirect, Stack, useSegments } from 'expo-router';
import { useSelector } from 'react-redux';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { managesVisitors } from '@/src/features/dashboard/utils/visitorTiles';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { premiumScreenTransition } from '@/src/utils/screenTransitions';

// Each screen answers to its own Role Builder switch, so a role with only the blocklist can open it
// without the Admin Console. Deep links must not bypass the role.
const SCREEN_FEATURE: Record<string, { id: string; permission: string }> = {
  blacklist: { id: 'visitor_blacklist', permission: 'visitor:blocklist' },
  'community-passes': { id: 'visitor_community_passes', permission: 'visitor:community_passes' },
  'create-pass': { id: 'visitor_community_passes', permission: 'visitor:community_passes' },
};
const CONSOLE_FEATURE = { id: 'visitor_admin_dashboard', permission: 'visitor:admin_console' };

export default function VisitorAdminLayout() {
  const authUser = useSelector(selectAuthUser);
  const segments = useSegments() as string[];
  const screen = segments[segments.indexOf('admin') + 1] || 'index';
  // The walk-in console and pass creation are opened from several places, so any of their switches lets them through.
  const features = screen === 'walk-in-console'
    ? [CONSOLE_FEATURE, SCREEN_FEATURE['community-passes'], { id: 'visitor_gate_console', permission: 'visitor:gate_console' }]
    : screen === 'create-pass'
      ? [CONSOLE_FEATURE, SCREEN_FEATURE['community-passes']]
      : [SCREEN_FEATURE[screen] || CONSOLE_FEATURE];
  // The hub shows each role only its own items, so any of the admin switches opens it.
  const hasAccess = screen === 'index' ? managesVisitors(authUser) : features.some((feature) => isFeatureAllowedForUser(feature, authUser));
  if (authUser && !hasAccess) {
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, ...premiumScreenTransition }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="analytics" />
      <Stack.Screen name="blacklist" />
      <Stack.Screen name="community-passes" />
      <Stack.Screen name="create-pass" />
      <Stack.Screen name="walk-in-console" />
      <Stack.Screen name="walk-in-settings" />
    </Stack>
  );
}
