import { Stack } from 'expo-router';
import { premiumScreenTransition } from '@/src/utils/screenTransitions';

export default function SosLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, ...premiumScreenTransition }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="neighbors" />
      <Stack.Screen name="guard-console" />
      <Stack.Screen name="[id]" />
    </Stack>
  );
}

// A crash inside this section stays inside it (see SectionErrorBoundary).
export { SectionErrorBoundary as ErrorBoundary } from '@/components/SectionErrorBoundary';
