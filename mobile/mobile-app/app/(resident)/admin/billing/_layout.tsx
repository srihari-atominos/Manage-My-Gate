import { Stack } from 'expo-router';
import { premiumScreenTransition } from '@/src/utils/screenTransitions';

export default function AdminBillingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, ...premiumScreenTransition }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="assessments" />
      <Stack.Screen name="ledger" />
      <Stack.Screen name="expenses" />
      <Stack.Screen name="community-finance" />
      <Stack.Screen name="community-finance-transactions" />
      <Stack.Screen name="overdue-homes" />
      <Stack.Screen name="collection-tracker" />
      <Stack.Screen name="monthly-report-settings" />
    </Stack>
  );
}
