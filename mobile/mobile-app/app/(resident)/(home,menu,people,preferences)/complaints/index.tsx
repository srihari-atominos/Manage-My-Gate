import React from 'react';
import { View } from 'react-native';
import { Redirect, Stack } from 'expo-router';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { AppLoader } from '@/components/ui/AppLoader';
import { CANDIDATE_BANNERS, resolveBannerRoute } from '@/components/dashboard/HeroBanner';

const COMPLAINTS_BANNER = CANDIDATE_BANNERS.find((b) => b.id === '5')!;

export default function ComplaintsIndexRoute() {
  const user = useSelector((state: RootState) => state.auth?.user);

  if (!user) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <AppLoader variant="block" />
      </View>
    );
  }

  const matched = resolveBannerRoute(COMPLAINTS_BANNER, user);
  return <Redirect href={(matched?.route || '/(resident)/dashboard') as any} />;
}
