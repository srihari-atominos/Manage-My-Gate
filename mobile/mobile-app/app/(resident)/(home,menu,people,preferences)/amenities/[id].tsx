import React from 'react';
import { Stack, Redirect, useLocalSearchParams } from 'expo-router';

export default function AmenityRouteRedirect() {
  const { id, ...rest } = useLocalSearchParams<{ id: string; [key: string]: any }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Redirect
        href={{
          pathname: '/(resident)/amenities/booking/[id]' as any,
          params: { id, ...rest },
        }}
      />
    </>
  );
}
