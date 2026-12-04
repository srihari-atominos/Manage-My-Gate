import { Stack } from 'expo-router';
import { brand, fontFamily } from '@/lib/theme/tokens';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerBackVisible: false,
        headerShadowVisible: false,
        // The header continues the navy brand hero that tops every auth screen.
        headerStyle: {
          backgroundColor: brand.navy,
        },
        headerTintColor: brand.white,
        headerTitleAlign: 'center',
        headerTitleStyle: {
          fontFamily: fontFamily.bold,
        },
        contentStyle: { backgroundColor: brand.navy },
      }}
    >
      {/* One sign-in for everyone: email or phone code, or SSO. Access is by invitation. */}
      <Stack.Screen name="login" options={{ title: 'Sign In', headerShown: false }} />
      <Stack.Screen name="otp" options={{ title: 'Verify Identity' }} />
      <Stack.Screen name="pending-invitations" options={{ title: 'Choose invitation' }} />
    </Stack>
  );
}

