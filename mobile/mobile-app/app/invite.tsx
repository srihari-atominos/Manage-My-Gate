import React, { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { View } from 'react-native';
import { AppLoader } from '@/components/ui/AppLoader';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { setPendingInviteToken, clearPendingInviteToken } from '@/src/features/auth/utils/inviteContext';
import { resolveHomeRoute } from '@/src/features/auth/utils/landing';

export default function InviteRedirectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { isAuthenticated, user, acceptInvitation } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const rawToken = (params.token || params.inviteToken || (params as any).invite_token) as string | undefined;

    if (rawToken) {
      setPendingInviteToken(rawToken);
    }

    if (isAuthenticated && rawToken && !isProcessing) {
      setIsProcessing(true);
      (async () => {
        let resolvedUser = user;
        try {
          clearPendingInviteToken();
          const result: any = await acceptInvitation(rawToken);
          if (result?.payload?.user) {
            resolvedUser = result.payload.user;
          }
        } catch (err) {
          console.warn('Failed to auto-accept invitation in invite redirect:', err);
        } finally {
          router.replace(resolveHomeRoute(resolvedUser) as any);
        }
      })();
      return;
    }

    if (isAuthenticated) {
      router.replace(resolveHomeRoute(user) as any);
      return;
    }

    router.replace({
      pathname: '/(auth)/login',
      params: params,
    });
  }, [params, router, isAuthenticated, user, acceptInvitation, isProcessing]);

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <AppLoader variant="block" />
    </View>
  );
}
