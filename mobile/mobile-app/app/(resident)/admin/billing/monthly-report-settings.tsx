import React from 'react';
import { Stack } from 'expo-router';
import MonthlyReportSettingsScreen from '@/src/features/communityFinance/screens/MonthlyReportSettingsScreen';

export default function MonthlyReportSettingsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <MonthlyReportSettingsScreen />
    </>
  );
}
