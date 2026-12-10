import React, { useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { View } from 'react-native';
import { AppLoader } from '@/components/ui/AppLoader';

export default function AppInviteIndexRedirectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();

  useEffect(() => {
    const inviteToken = params.token;
    if (inviteToken) {
      router.replace({
        pathname: '/(auth)/login',
        params: { ...params, token: inviteToken },
      });
    } else {
      router.replace({
        pathname: '/(auth)/login',
        params: params,
      });
    }
  }, [params, router]);

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <AppLoader variant="block" />
    </View>
  );
}
