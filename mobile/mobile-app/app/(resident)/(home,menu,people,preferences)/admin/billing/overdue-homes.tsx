import React from 'react';
import { Stack } from 'expo-router';
import OverdueHomesScreen from '@/src/features/communityFinance/screens/OverdueHomesScreen';

export default function OverdueHomesScreenRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <OverdueHomesScreen />
    </>
  );
}
