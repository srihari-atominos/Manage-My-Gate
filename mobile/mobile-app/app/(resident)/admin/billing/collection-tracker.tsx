import React from 'react';
import { Stack } from 'expo-router';
import CollectionTrackerScreen from '@/src/features/communityFinance/screens/CollectionTrackerScreen';

export default function CollectionTrackerScreenRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <CollectionTrackerScreen />
    </>
  );
}
