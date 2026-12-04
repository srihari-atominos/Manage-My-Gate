import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Stack, router } from 'expo-router';
import { Building2, Shield } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { respondToInvitationThunk } from '@/src/features/auth/store/authSlice';
import type { AppDispatch, RootState } from '@/src/store/store';
import { AuthHeroShell } from '@/components/auth/AuthHeroShell';
import { useTheme } from '@/lib/theme/useTheme';

const invitationLabel = (invitation: any) => invitation?.communityName || invitation?.organizationName || invitation?.orgName || 'Community invitation';

export default function PendingInvitationsScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const { invitationSelection, loading, error } = useSelector((state: RootState) => state.auth);
  const invitations = invitationSelection?.pendingInvitations || [];
  const ticket = invitationSelection?.ticket || undefined;
  const { colors } = useTheme();

  React.useEffect(() => {
    if (invitations.length === 0) {
      router.replace('/');
    }
  }, [invitations.length]);

  const accept = async (invitation: any) => {
    const result: any = await dispatch(respondToInvitationThunk({
      invitationId: invitation?.id || invitation?._id,
      inviteToken: invitation?.inviteToken,
      ticket,
    }));
    if (result?.meta?.requestStatus === 'fulfilled') router.replace('/');
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Choose invitation' }} />
      <AuthHeroShell hasHeader>
        <View className="mb-5">
          <Text accessibilityRole="header" className="text-2xl font-bold tracking-tight text-foreground">
            Choose a community
          </Text>
          <Text className="mt-1 text-sm font-medium text-muted-foreground">
            Select the invitation you want to accept.
          </Text>
        </View>

        <View className="gap-3">
          {error ? (
            <View
              accessibilityRole="alert"
              className="flex-row items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3 py-2.5"
            >
              <Shield size={16} color={colors.danger} />
              <Text className="flex-1 text-xs font-semibold text-danger">{error}</Text>
            </View>
          ) : null}

          {invitations.length === 0 ? (
            <Text className="text-sm font-medium text-muted-foreground">No invitations are available to choose.</Text>
          ) : (
            invitations.map((invitation: any) => (
              <View
                key={String(invitation?.id || invitation?._id || invitation?.orgId)}
                className="flex-row items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs"
              >
                <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  <Building2 size={20} color={colors.primary} />
                </View>
                <Text numberOfLines={2} className="min-w-0 flex-1 text-base font-semibold text-foreground">
                  {invitationLabel(invitation)}
                </Text>
                <Button size="sm" disabled={loading} loading={loading} onPress={() => accept(invitation)}>
                  Accept
                </Button>
              </View>
            ))
          )}

          <Button variant="link" size="sm" disabled={loading} onPress={() => router.replace('/(auth)/login')}>
            Back to sign in
          </Button>
        </View>
      </AuthHeroShell>
    </>
  );
}
