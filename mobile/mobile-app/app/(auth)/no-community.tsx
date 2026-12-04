import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Stack, router } from 'expo-router';
import { Building2 } from 'lucide-react-native';
import * as React from 'react';
import { View, Platform, Alert } from 'react-native';
import { useAuth } from '../../src/features/auth/hooks/useAuth';
import { useTranslation } from '@/src/utils/i18n';
import { AuthHeroShell } from '@/components/auth/AuthHeroShell';
import { useTheme } from '@/lib/theme/useTheme';

/** Signed in, but the account has no community yet (access is by invitation only). */
export default function NoCommunityScreen() {
  const { t } = useTranslation();
  const { logout, deleteAccount } = useAuth() as any;
  const [isDeleting, setIsDeleting] = React.useState(false);
  const { colors } = useTheme();

  const signOut = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  // Accounts can be created here by signing in (e.g. with Apple), so deleting one must be possible
  // before the person has joined any community; Settings is not reachable from this screen.
  const runDelete = async () => {
    try {
      setIsDeleting(true);
      const result: any = await deleteAccount();
      if (result?.meta?.requestStatus === 'rejected') {
        const msg = String(result?.payload || t('delete_account_failed', 'Failed to delete account. Please try again.'));
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert(t('error', 'Error'), msg);
        return;
      }
      router.replace('/(auth)/login');
    } catch (e: any) {
      const msg = e?.message || t('delete_account_failed', 'Failed to delete account. Please try again.');
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert(t('error', 'Error'), msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDelete = () => {
    const title = t('confirm_delete_account_title', 'Delete Account?');
    const message = t('confirm_delete_account_message', 'Are you sure you want to delete your account? This action cannot be undone.');
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void runDelete();
      return;
    }
    Alert.alert(title, message, [
      { text: t('cancel', 'Cancel'), style: 'cancel' },
      { text: t('delete', 'Delete'), style: 'destructive', onPress: () => void runDelete() },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AuthHeroShell>
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
          <Building2 size={20} color={colors.primary} />
        </View>
        <Text accessibilityRole="header" className="mt-4 text-2xl font-bold tracking-tight text-foreground">
          {t('not_in_community_yet', "You're not part of a community yet")}
        </Text>
        <Text className="mt-1 text-sm font-medium text-muted-foreground">
          {t('not_in_community_help', 'Ask your community admin to invite you. When they do, click the invitation link to join.')}
        </Text>
        <View className="mt-6 gap-3">
          <Button variant="outline" onPress={signOut}>
            {t('sign_out', 'Sign out')}
          </Button>
          <Button variant="ghost" textClassName="text-danger" onPress={confirmDelete} disabled={isDeleting}>
            {isDeleting ? t('deleting', 'Deleting...') : t('delete_account', 'Delete account')}
          </Button>
        </View>
      </AuthHeroShell>
    </>
  );
}
