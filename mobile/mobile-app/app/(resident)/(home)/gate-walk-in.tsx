import React from 'react';
import { Redirect } from 'expo-router';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { canUseGateConsole } from '@/src/features/persona/persona';
import { WalkInForm } from '@/src/features/visitor/components/guard/WalkInForm';
import { useTranslation } from '@/src/utils/i18n';
import { useRouter } from '@/src/utils/safeRouter';

/** A guard registers a visitor nobody announced. Opened from Home, over the whole screen. */
export default function GateWalkInScreen() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();
  if (user && !canUseGateConsole(user as any)) {
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return (
    <ScreenShell title={t('gate_walk_in', 'Walk in')} titleClassName="leading-8" hideBottomNav>
      {/* Home lists the request at once, and tells the guard when the flat answers. */}
      <WalkInForm onDone={() => router.navigate('/(resident)/dashboard' as any)} />
    </ScreenShell>
  );
}
