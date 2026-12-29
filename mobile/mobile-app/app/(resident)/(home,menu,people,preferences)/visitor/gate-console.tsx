import React, { useState } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { Redirect } from 'expo-router';
import { useSelector } from 'react-redux';
import { Plus } from 'lucide-react-native';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { TabBar } from '@/components/ui/TabBar';
import { screenScrollProps } from '@/components/navigation/BottomNavScrollContext';
import { EnterView } from '@/lib/theme';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { GateConsoleModals } from '@/src/features/visitor/components/guard/GateConsoleModals';
import { GateScanPanel } from '@/src/features/visitor/components/guard/GateScanPanel';
import { GuardVillaDirectoryView } from '@/src/features/visitor/components/guard/GuardVillaDirectoryView';
import { GuardWalkInStatusView } from '@/src/features/visitor/components/guard/GuardWalkInStatusView';
import { InsideVisitorsView } from '@/src/features/visitor/components/guard/InsideVisitorsView';
import { VisitorStatStrip } from '@/src/features/visitor/components/shared/VisitorPanels';
import { useGateConsole } from '@/src/features/visitor/hooks/useGateConsole';
import { countPendingWalkIns } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { useTranslation } from '@/src/utils/i18n';
import { useRouter } from '@/src/utils/safeRouter';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

export default function GateConsoleScreen() {
  // Access check only. Every other hook lives in GateConsoleScreenContent, so a permission change while the
  // screen is open swaps components instead of changing the hook order (which crashes React).
  const authUser = useSelector(selectAuthUser);
  const hasGateAccess = isFeatureAllowedForUser({ id: 'visitor_gate_console', permission: 'visitor:gate_console' }, authUser);
  if (authUser && !hasGateAccess) {
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return <GateConsoleScreenContent />;
}

function GateConsoleScreenContent() {
  const { t } = useTranslation();
  const router = useRouter();
  // Guards fill in the full page; other roles keep the pop-up.
  const isGuard = useUiPersona() === 'guard';
  const GATE_TABS = [
    { key: 'CONSOLE', label: t('console', 'Console') },
    { key: 'WALK_INS', label: t('walk_ins', 'Walk-Ins') },
    { key: 'INSIDE', label: t('inside', 'Inside') },
    { key: 'DIRECTORY', label: t('directory', 'Directory') },
  ];
  const [activeTab, setActiveTab] = useState<'CONSOLE' | 'WALK_INS' | 'INSIDE' | 'DIRECTORY'>('CONSOLE');
  const gate = useGateConsole({ onWalkInSent: () => setActiveTab('WALK_INS') });
  const { activeVisitors, loadData, refreshing, setWalkInModalOpen, walkIns } = gate;

  const pendingCount = countPendingWalkIns(walkIns?.pendingList);

  return (
    <ScreenShell
      title="Gate Security Console"
      subtitle="Guard check-in verification, QR scanner & walk-in entry"
      iconName="ShieldCheck"
      headerRight={
        <HeaderActionButton
          onPress={() => (isGuard ? router.push('/(resident)/gate-walk-in' as any) : setWalkInModalOpen(true))}
          icon={Plus}
          label={isGuard ? t('gate_walk_in', 'Walk in') : t('gate_actions', 'Gate Actions')}
          accessibilityRole="button"
          accessibilityLabel={isGuard ? t('gate_walk_in', 'Walk in') : 'Gate Actions'}
        />
      }
    >
      <View className="flex-1 bg-background">
        {/* Live Gate Operational stat row */}
        <EnterView index={0} className="px-4 pt-3">
          <VisitorStatStrip
            items={[
              {
                label: 'Inside Now',
                value: String(activeVisitors?.length || 0),
                caption: 'Active Visitors',
                iconName: 'Users',
                tone: 'success',
                onPress: () => setActiveTab('INSIDE'),
              },
              {
                label: 'Pending Walk-Ins',
                value: String(pendingCount),
                caption: 'Awaiting Host',
                iconName: 'Clock',
                tone: pendingCount > 0 ? 'warning' : 'primary',
                onPress: () => setActiveTab('WALK_INS'),
              },
              {
                label: 'Gate Status',
                value: 'Active',
                caption: 'Main Gate Desk',
                iconName: 'ShieldCheck',
                tone: 'info',
              },
            ]}
          />
        </EnterView>

        {/* Canonical TabBar: Console vs Walk-In Queue vs Inside Visitors vs Directory */}
        <TabBar
          tabs={GATE_TABS}
          activeTab={activeTab}
          onTabChange={(key) => setActiveTab(key as any)}
          variant="pill"
          className="mx-4 mt-3 mb-2"
        />

        {activeTab === 'INSIDE' ? (
          <InsideVisitorsView />
        ) : activeTab === 'WALK_INS' ? (
          <GuardWalkInStatusView />
        ) : activeTab === 'DIRECTORY' ? (
          <GuardVillaDirectoryView />
        ) : (
          <ScrollView {...screenScrollProps}
            className="flex-1"
            contentContainerClassName="px-4 gap-4 pb-28 pt-2"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
          >
            <GateScanPanel gate={gate} />
          </ScrollView>
        )}
      </View>

      <GateConsoleModals gate={gate} />

    </ScreenShell>
  );
}
