import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { TabBar } from '@/components/ui/TabBar';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { canUseGateConsole } from '@/src/features/persona/persona';
import { GuardWalkInStatusView } from '@/src/features/visitor/components/guard/GuardWalkInStatusView';
import { InsideVisitorsView } from '@/src/features/visitor/components/guard/InsideVisitorsView';
import { useTranslation } from '@/src/utils/i18n';
import { useRouter } from '@/src/utils/safeRouter';

type WalkInsTab = 'REQUESTS' | 'INSIDE';

/** The guard's Walk-ins tab: who is waiting for a host, and who is inside. */
export default function GateWalkInsTab() {
  const { user } = useAuth();
  if (user && !canUseGateConsole(user as any)) {
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return <GateWalkInsContent />;
}

function GateWalkInsContent() {
  const { t } = useTranslation();
  const router = useRouter();
  // `at` changes on every tap, so asking for the same list twice still opens it.
  const { tab, at } = useLocalSearchParams<{ tab?: string; at?: string }>();
  const [activeTab, setActiveTab] = useState<WalkInsTab>(tab === 'INSIDE' ? 'INSIDE' : 'REQUESTS');

  useEffect(() => {
    if (tab === 'INSIDE' || tab === 'REQUESTS') setActiveTab(tab);
  }, [tab, at]);

  return (
    <ScreenShell
      title={t('walk_ins', 'Walk-Ins')}
      subtitle={t('guard_walkins_subtitle', 'Waiting for a host, and inside now')}
      iconName="UsersRound"
      showBackButton
      onBackPress={() => {
        router.navigate('/(resident)/dashboard' as any);
        return true;
      }}
    >
      <View className="flex-1 bg-background">
        <TabBar
          tabs={[
            { key: 'REQUESTS', label: t('guard_requests', 'Requests') },
            { key: 'INSIDE', label: t('inside', 'Inside') },
          ]}
          activeTab={activeTab}
          onTabChange={(key) => setActiveTab(key as WalkInsTab)}
          variant="pill"
          className="mx-4 mt-3 mb-2"
        />
        {activeTab === 'INSIDE' ? <InsideVisitorsView /> : <GuardWalkInStatusView />}
      </View>
    </ScreenShell>
  );
}
