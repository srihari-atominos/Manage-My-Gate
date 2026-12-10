import React, { useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { View } from 'react-native';
import { AppLoader } from '@/components/ui/AppLoader';

export default function AcceptInviteRedirectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    router.replace({
      pathname: '/(auth)/login',
      params: params,
    });
  }, [params, router]);

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <AppLoader variant="block" />
    </View>
  );
}
