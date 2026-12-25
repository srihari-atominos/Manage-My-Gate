import { Redirect } from 'expo-router';
import { useSosSocket } from '@/src/features/sos/hooks/useSosSocket';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { hasActiveCommunity, resolveHomeRoute } from '@/src/features/auth/utils/landing';
import { AppLoader } from '@/components/ui/AppLoader';
import { MainTabs } from '@/components/navigation/MainTabs';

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

  return <MainTabs />;
}
