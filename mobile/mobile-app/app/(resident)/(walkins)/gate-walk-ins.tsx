import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Download, ListFilter, X } from 'lucide-react-native';
import { useSelector } from 'react-redux';
import { HeaderActionButton } from '@/components/ui/HeaderActionButton';
import { Icon } from '@/components/ui/icon';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { TabBar } from '@/components/ui/TabBar';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { selectActiveOrgId } from '@/src/features/auth/store/authSelectors';
import { canUseGateConsole } from '@/src/features/persona/persona';
import { GuardWalkInStatusView } from '@/src/features/visitor/components/guard/GuardWalkInStatusView';
import { InsideVisitorsView } from '@/src/features/visitor/components/guard/InsideVisitorsView';
import { LogPeriodSheet } from '@/src/features/visitor/components/guard/LogPeriodSheet';
import { VisitorHistoryList } from '@/src/features/visitor/components/guard/VisitorHistoryList';
import { periodKey, periodLabel, type Period } from '@/src/features/visitor/utils/calendar';
import { fetchAllVisitorLogs, visitorLogsCsv } from '@/src/features/visitor/utils/visitorLogsCsv';
import { downloadCSVFile } from '@/src/utils/downloadHelper';
import { useTranslation } from '@/src/utils/i18n';
import { localeFor } from '@/src/utils/i18n/locale';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { useRouter } from '@/src/utils/safeRouter';

type WalkInsTab = 'REQUESTS' | 'INSIDE';

/** The guard's Walk-ins tab: who is waiting for a host, who is inside, and who came on a chosen date. */
export default function GateWalkInsTab() {
  const { user } = useAuth();
  if (user && !canUseGateConsole(user as any)) {
    return <Redirect href={'/(resident)/dashboard' as any} />;
  }
  return <GateWalkInsContent user={user} />;
}

function GateWalkInsContent({ user }: { user: any }) {
  const { t, language } = useTranslation();
  const router = useRouter();
  const orgId = useSelector(selectActiveOrgId);
  // `at` changes on every tap, so asking for the same list twice still opens it.
  const { tab, at } = useLocalSearchParams<{ tab?: string; at?: string }>();
  const [activeTab, setActiveTab] = useState<WalkInsTab>(tab === 'INSIDE' ? 'INSIDE' : 'REQUESTS');
  const [period, setPeriod] = useState<Period | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  // Without it the server answers with an empty list, which would read as "nobody came".
  const canSeeLogs = isFeatureAllowedForUser({ id: 'visitor_admin_logs', permission: 'visitor:security_logs' }, user);

  useEffect(() => {
    if (tab === 'INSIDE' || tab === 'REQUESTS') {
      setActiveTab(tab);
      setPeriod(null);
    }
  }, [tab, at]);

  const allowed = () => {
    if (canSeeLogs && orgId) return true;
    Alert.alert(
      t('gate_logs_off', 'Visitor logs are off'),
      t('gate_logs_off_body', 'Ask the community admin to turn on Security Logs for your role.')
    );
    return false;
  };

  const exportLogs = async () => {
    if (!allowed()) return;
    const chosen: Period = period ?? { unit: 'DAY', date: new Date() };
    setExporting(true);
    try {
      const logs = await fetchAllVisitorLogs(orgId!, chosen);
      if (logs.length === 0) {
        Alert.alert(periodLabel(chosen, localeFor(language)), t('gate_no_visitors_period', 'No visitors in this period.'));
        return;
      }
      await downloadCSVFile(visitorLogsCsv(logs), `visitor-logs-${periodKey(chosen)}.csv`);
    } catch {
      Alert.alert(t('error', 'Error'), t('gate_export_failed', 'Could not export the logs. Try again.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScreenShell
      title={t('gate_walk_ins_title', 'Walk-Ins')}
      titleClassName="leading-8"
      subtitle={t('guard_walkins_subtitle', 'Waiting for a host, and inside now')}
      iconName="UsersRound"
      showBackButton
      onBackPress={() => {
        // Back leaves the date filter first, then the page.
        if (period) return setPeriod(null);
        router.navigate('/(resident)/dashboard' as any);
      }}
      headerRight={
        <View className="flex-row items-center gap-2">
          <HeaderActionButton
            icon={ListFilter}
            onPress={() => allowed() && setFilterOpen(true)}
            accessibilityLabel={t('gate_filter_visitors', 'Filter visitors')}
            className="size-11"
          />
          <HeaderActionButton
            icon={Download}
            onPress={exportLogs}
            loading={exporting}
            accessibilityLabel={t('export_csv', 'Export CSV')}
            className="size-11"
          />
        </View>
      }
    >
      <View className="flex-1 bg-background">
        {period && orgId ? (
          <>
            <Pressable
              onPress={() => setPeriod(null)}
              accessibilityRole="button"
              accessibilityLabel={`${t('clear', 'Clear')}. ${periodLabel(period, localeFor(language))}`}
              className="mx-4 mb-2 mt-3 min-h-12 flex-row items-center gap-3 rounded-full bg-primary/10 px-4 active:opacity-80"
            >
              <Icon as={CalendarDays} size={20} className="text-primary-ink" />
              <Text skipTranslate numberOfLines={1} className="min-w-0 flex-1 text-base leading-7 font-bold text-foreground">
                {periodLabel(period, localeFor(language))}
              </Text>
              <Icon as={X} size={20} className="text-foreground" />
            </Pressable>
            <VisitorHistoryList key={`${orgId}:${period.unit}:${periodKey(period)}`} orgId={orgId} period={period} />
          </>
        ) : (
          <>
            <TabBar
              tabs={[
                { key: 'REQUESTS', label: t('guard_requests', 'Requests') },
                { key: 'INSIDE', label: t('inside', 'Inside') },
              ]}
              activeTab={activeTab}
              onTabChange={(key) => setActiveTab(key as WalkInsTab)}
              variant="pill"
              textClassName="leading-7"
              className="mx-4 mt-3 mb-2"
            />
            {activeTab === 'INSIDE' ? <InsideVisitorsView /> : <GuardWalkInStatusView />}
          </>
        )}
      </View>
      <LogPeriodSheet visible={filterOpen} value={period} onClose={() => setFilterOpen(false)} onChange={setPeriod} />
    </ScreenShell>
  );
}
