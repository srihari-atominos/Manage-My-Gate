import React from 'react';
import { Stack, Redirect } from 'expo-router';

export default function WalletRouteRedirect() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Redirect href={'/(resident)/billing/wallet' as any} />
    </>
  );
}
