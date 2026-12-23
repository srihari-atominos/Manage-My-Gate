import { Redirect, Stack } from 'expo-router';
import { premiumScreenTransition, fadeScreenTransition, instantTransition } from '@/src/utils/screenTransitions';
import { useSosSocket } from '@/src/features/sos/hooks/useSosSocket';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { hasActiveCommunity, resolveHomeRoute } from '@/src/features/auth/utils/landing';
import { AppLoader } from '@/components/ui/AppLoader';

export default function ResidentLayout() {
  const { isAuthenticated, isInitialized, user } = useAuth();
  useSosSocket();

  if (!isInitialized) {
    return <AppLoader variant="fullscreen" />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!hasActiveCommunity(user)) {
    return <Redirect href={resolveHomeRoute(user) as any} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, freezeOnBlur: true, ...premiumScreenTransition }}>
      <Stack.Screen name="index" options={{ ...instantTransition }} />
      <Stack.Screen name="dashboard" options={{ ...instantTransition }} />
      <Stack.Screen name="showcase" />
      <Stack.Screen name="all-features" options={{ ...instantTransition }} />
      <Stack.Screen name="admin" />
      <Stack.Screen name="staff" />
      <Stack.Screen name="amenities" />
      <Stack.Screen name="billing" />
      <Stack.Screen name="wallet" options={{ ...instantTransition }} />
      <Stack.Screen name="expense-manager" />
      <Stack.Screen name="complaints" />
      <Stack.Screen name="notices" />
      <Stack.Screen name="polls/index" />
      <Stack.Screen name="polls/[id]" />
      <Stack.Screen name="community-engagement" />
      <Stack.Screen name="visitor" />
      <Stack.Screen name="sos" />
      <Stack.Screen name="voice-help" />
      <Stack.Screen name="profile/index" options={{ ...instantTransition }} />
      <Stack.Screen name="account/index" options={{ ...instantTransition }} />
      <Stack.Screen name="directory/index" options={{ ...instantTransition }} />
      <Stack.Screen name="directory/conversation/[id]" options={{ ...premiumScreenTransition }} />
      <Stack.Screen name="notes/index" />
      <Stack.Screen name="settings/index" options={{ ...instantTransition }} />
      <Stack.Screen name="settings/report-issue" options={{ ...premiumScreenTransition }} />
      <Stack.Screen name="notifications" options={{ ...fadeScreenTransition }} />
    </Stack>
  );
}
