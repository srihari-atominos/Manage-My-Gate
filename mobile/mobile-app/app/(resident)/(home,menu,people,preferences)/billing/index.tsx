import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useRouter } from '@/src/utils/safeRouter';
import { useSelector } from 'react-redux';
import { RootState } from '@/src/store/store';
import { AppLoader } from '@/components/ui/AppLoader';

export default function BillingEntryGatewayRoute() {
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth?.user);

  useEffect(() => {
    if (!user) return;

    const permissions = user.permissions || [];
    const userRole = (user.role || '').toLowerCase();
    const isResidentOrFamily =
      userRole.includes('resident') ||
      userRole.includes('family') ||
      userRole.includes('tenant') ||
      userRole.includes('owner');

    const hasAdminDashboardAccess =
      !isResidentOrFamily &&
      (permissions.includes('billing:dashboard') ||
        permissions.includes('billing:assessments') ||
        permissions.includes('billing:assessment_manager') ||
        userRole === 'admin' ||
        userRole === 'accountant' ||
        userRole === 'treasury');

    if (hasAdminDashboardAccess) {
      router.replace('/(resident)/admin/billing' as any);
    } else {
      router.replace('/(resident)/billing/my-dues' as any);
    }
  }, [user, router]);

  return (
    <View className="flex-1 items-center justify-center bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <AppLoader variant="block" />
    </View>
  );
}
