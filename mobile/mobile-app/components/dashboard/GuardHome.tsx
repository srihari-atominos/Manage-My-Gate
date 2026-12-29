import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, RefreshControl, View, type ScrollView } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, CloudOff, CloudUpload, Siren } from 'lucide-react-native';
import DashboardBackground from '@/components/dashboard/DashboardBackground';
import { GuardHero } from '@/components/dashboard/GuardHero';
import { KeyboardAwareScrollView } from '@/components/layout/KeyboardAwareScrollView';
import { useBottomNavScroll } from '@/components/navigation/BottomNavScrollContext';
import { CollapsibleHeader } from '@/components/navigation/CollapsibleHeader';
import { useBottomNavClaim } from '@/components/navigation/GlobalBottomNav';
import MobileHeader from '@/components/navigation/MobileHeader';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { EnterView, PressableScale } from '@/lib/theme/motion';
import { useResponsive } from '@/lib/theme/responsive';
import { sizes } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/useTheme';
import { retryConnection } from '@/src/features/network/ConnectionNotice';
import { useReconnectEffect } from '@/src/features/network/NetworkRecoveryProvider';
import { selectAuthUser } from '@/src/features/auth/store/authSelectors';
import { useSos } from '@/src/features/sos/hooks/useSos';
import type { SosAlertItem } from '@/src/features/sos/services/sosService';
import { GateConsoleModals } from '@/src/features/visitor/components/guard/GateConsoleModals';
import { GateQueue } from '@/src/features/visitor/components/guard/GateQueue';
import { GateCodeEntry, GateScanners } from '@/src/features/visitor/components/guard/GateScanPanel';
import { GateStats } from '@/src/features/visitor/components/guard/GateStats';
import { RecentLogs } from '@/src/features/visitor/components/guard/RecentLogs';
import { WalkInButton } from '@/src/features/visitor/components/guard/WalkInButton';
import { useGateConsole } from '@/src/features/visitor/hooks/useGateConsole';
import { useGateFlats } from '@/src/features/visitor/hooks/useGateFlats';
import { useTodayEntries } from '@/src/features/visitor/hooks/useTodayEntries';
import { useVisitorPass } from '@/src/features/visitor/hooks/useVisitorPass';
import { GATE_CHECKIN } from '@/src/features/visitor/offline/gateCheckinQueue';
import { isRosterUsable, type GateRoster } from '@/src/features/visitor/offline/gateRoster';
import { GATE_WALKIN } from '@/src/features/visitor/offline/walkInQueue';
import { fetchWalkInBoard } from '@/src/features/visitor/store/visitorPassSlice';
import { signalDecision } from '@/src/features/visitor/utils/gateSignals';
import { countPendingWalkIns } from '@/src/features/visitor/utils/mapBackendWalkInToApprovalItem';
import { useDoubleBackToExit } from '@/src/hooks/useDoubleBackToExit';
import { getQueuedActions, subscribeQueue } from '@/src/services/offlineQueue';
import { useTranslation } from '@/src/utils/i18n';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { useRouter } from '@/src/utils/safeRouter';

/** This page stays open all shift, so an old result must not look like the current one. */
const RESULT_VISIBLE_MS = 20_000;
const REFUSED = ['REJECTED', 'EXPIRED', 'REVOKED'];
/** Anything else is closed, so it must not keep the SOS bar on screen. */
const OPEN_SOS = ['ACTIVE', 'ACKNOWLEDGED'];

/**
 * A guard's Home: who is on duty and the time, three short boxes (scan a pass, scan a face,
 * walk-in), type a code, see who is inside or waiting, then the answers from flats. An SOS or a lost connection is shown above it all.
 */
export default function GuardHome() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { gutter, isTablet, isLandscape } = useResponsive();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch<any>();
  const user = useSelector(selectAuthUser) as any;
  const userId = String(user?.id || user?._id || '');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { scrollHandlerProps, registerScrollRef } = useBottomNavScroll();
  const [headerHeight, setHeaderHeight] = useState(0);
  // Only a real pull shows the spinner: iOS can leave the page pushed down after one started by code.
  const [pulling, setPulling] = useState(false);
  useBottomNavClaim(true);
  useDoubleBackToExit();

  const gate = useGateConsole();
  const { statusMessage, setStatusMessage, activeOrgId, scanResult, scanResultSheetOpen } = gate;
  const { loadPendingWalkIns, fetchActiveVisitors } = useVisitorPass();
  const { activeAlerts, loadActiveAlerts } = useSos();
  const { flats, reload: reloadFlats } = useGateFlats(activeOrgId);
  const unsent = useUnsentCount(userId);
  const activeCount = gate.activeVisitors?.length || 0;
  const pendingCount = countPendingWalkIns(gate.walkIns?.pendingList);
  // A change in either means somebody came in, left or was answered.
  const { entries: today, recent, reload: reloadToday } = useTodayEntries(
    activeOrgId,
    `${activeCount}:${pendingCount}`,
    gate.walkIns?.boardList
  );
  const canOpenLogs = isFeatureAllowedForUser({ id: 'visitor_admin_logs', permission: 'visitor:security_logs' }, user);

  useEffect(() => registerScrollRef?.(scrollRef), [registerScrollRef]);

  const loadBoard = useCallback(() => {
    if (activeOrgId) void dispatch(fetchWalkInBoard(activeOrgId));
  }, [activeOrgId, dispatch]);

  // Coming back from another tab: refresh without a spinner. The first load is the hook's own.
  const openedBefore = useRef(false);
  useFocusEffect(
    useCallback(() => {
      void loadActiveAlerts();
      loadBoard();
      if (openedBefore.current && activeOrgId) {
        void loadPendingWalkIns(activeOrgId);
        void fetchActiveVisitors(activeOrgId);
        void reloadToday();
      }
      openedBefore.current = true;
    }, [activeOrgId, loadActiveAlerts, loadBoard, loadPendingWalkIns, fetchActiveVisitors, reloadToday])
  );

  // A phone that slept can miss the message that an SOS was closed.
  useEffect(() => {
    const wake = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadActiveAlerts();
    });
    return () => wake?.remove?.();
  }, [loadActiveAlerts]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => setStatusMessage(null), RESULT_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [statusMessage, setStatusMessage]);

  const refused = scanResultSheetOpen && REFUSED.includes(scanResult?.status || '');
  useEffect(() => {
    if (refused) signalDecision(false, t('gate_do_not_allow', 'Do not allow'));
    // Said once per refused pass, not again when the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refused]);

  const { boardList, pendingList, resolvedList } = gate.walkIns || {};
  const lists = useMemo(() => [boardList, pendingList, resolvedList], [boardList, pendingList, resolvedList]);

  const openWalkIns = (tab: 'REQUESTS' | 'INSIDE') =>
    router.navigate({ pathname: '/(resident)/gate-walk-ins', params: { tab, at: String(Date.now()) } } as any);

  const openLogs = () => (canOpenLogs ? router.navigate('/(resident)/gate-logs' as any) : openWalkIns('REQUESTS'));

  const refresh = () => {
    void loadActiveAlerts();
    void reloadFlats();
    void reloadToday();
    loadBoard();
    setPulling(true);
    void gate.loadData().finally(() => setPulling(false));
  };

  // Back online: today's figures and the pass list are old.
  useReconnectEffect(() => {
    void loadActiveAlerts();
    void reloadFlats();
    void reloadToday();
    loadBoard();
    void gate.loadData();
  });

  const scanners = (
    <>
      <GateScanners gate={gate}>
        <WalkInButton onPress={() => router.push('/(resident)/gate-walk-in' as any)} />
      </GateScanners>
      <GateCodeEntry gate={gate} />
    </>
  );
  const desk = (
    <EnterView index={1}>
      <GateStats
        active={activeCount}
        pending={pendingCount}
        today={today}
        onActive={() => openWalkIns('INSIDE')}
        onPending={() => openWalkIns('REQUESTS')}
        onEntries={openLogs}
      />
    </EnterView>
  );
  const queue = (
    <GateQueue
      lists={lists}
      mode={gate.walkInSettings?.multiVillaApprovalMode}
      flats={flats}
      onOpen={() => openWalkIns('REQUESTS')}
      onDecision={loadBoard}
    />
  );
  const extras = <RecentLogs logs={recent} onViewMore={openLogs} />;

  return (
    <View className="relative min-h-0 flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <DashboardBackground />

      <CollapsibleHeader
        collapsedHeight={Math.max(insets.top, 16) + 4}
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 30, backgroundColor: colors.background }}
      >
        <MobileHeader transparent />
      </CollapsibleHeader>

      <KeyboardAwareScrollView
        ref={scrollRef}
        extraScrollHeight={32}
        alwaysBounceVertical
        onScroll={scrollHandlerProps.onScroll}
        scrollEventThrottle={16}
        className="min-h-0 flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={pulling} onRefresh={refresh} progressViewOffset={headerHeight} />
        }
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: headerHeight + 8,
          paddingBottom: Math.max(insets.bottom, 24) + sizes.bottomNavClearance,
          gap: 16,
        }}
      >
        <SosBanner alerts={activeAlerts} onPress={() => router.push('/(resident)/sos/guard-console' as any)} />
        <GuardHero name={user?.name || user?.username || ''} />
        {gate.offlineGate.isOffline ? <OfflineBanner roster={gate.offlineGate.roster} /> : null}
        {unsent > 0 ? <UnsentBanner count={unsent} /> : null}

        {isTablet && isLandscape ? (
          <View className="flex-row items-start gap-8">
            <View className="min-w-0 flex-1 gap-4">
              {scanners}
              {desk}
            </View>
            <View className="min-w-0 flex-1 gap-4">
              {queue}
              {extras}
            </View>
          </View>
        ) : (
          <>
            {scanners}
            {desk}
            {queue}
            {extras}
          </>
        )}
      </KeyboardAwareScrollView>

      <GateConsoleModals gate={gate} />
    </View>
  );
}

/** Gate entries and requests saved on this phone and not yet sent. */
function useUnsentCount(userId: string) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let mounted = true;
    const show = (items: { kind: string; userId: string }[]) => {
      if (!mounted) return;
      setCount(items.filter((i) => i.userId === userId && (i.kind === GATE_WALKIN || i.kind === GATE_CHECKIN)).length);
    };
    void getQueuedActions(userId).then(show);
    const unsubscribe = subscribeQueue(show);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [userId]);
  return count;
}

function UnsentBanner({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3 rounded-2xl bg-warning-soft p-4">
      <Icon as={CloudUpload} size={20} className="text-warning" />
      <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 font-bold text-foreground">
        {t('gate_unsent', 'Saved, will send: {count}', { count })}
      </Text>
    </View>
  );
}

/** Only while an SOS is open. With none raised there is no bar at all. */
function SosBanner({ alerts: known, onPress }: { alerts: SosAlertItem[]; onPress: () => void }) {
  const { t } = useTranslation();
  const alerts = known.filter((alert) => OPEN_SOS.includes(alert.status));
  if (alerts.length === 0) return null;
  // One nobody has answered comes first.
  const first = alerts.find((alert) => alert.status === 'ACTIVE') ?? alerts[0];
  const who = [first.villaNumber, first.residentName].filter(Boolean).join(' · ');
  const more = alerts.length > 1 ? ` ${t('guard_sos_more', 'and {count} more', { count: alerts.length - 1 })}` : '';
  const title = t('guard_sos_active', 'Active SOS');
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${who}${more}`}
      className="flex-row items-center gap-3 rounded-3xl bg-destructive p-4"
    >
      <Icon as={Siren} size={24} className="text-destructive-foreground" />
      <View className="min-w-0 flex-1" accessibilityLiveRegion="assertive">
        <Text className="text-base leading-7 font-bold text-destructive-foreground">{title}</Text>
        <Text skipTranslate numberOfLines={2} className="text-sm leading-6 font-medium text-destructive-foreground">
          {who}
          {more}
        </Text>
      </View>
      <Icon as={ChevronRight} size={20} className="text-destructive-foreground" />
    </PressableScale>
  );
}

function OfflineBanner({ roster }: { roster: GateRoster | null }) {
  const { t } = useTranslation();
  // The same test the lookup uses: an expired list is not checked against.
  const savedAt = isRosterUsable(roster) ? roster?.savedAt : undefined;
  const time = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <View accessibilityRole="alert" className="flex-row items-center gap-3 rounded-2xl bg-warning-soft p-4">
      <Icon as={CloudOff} size={20} className="text-warning" />
      <View className="min-w-0 flex-1">
        <Text className="text-sm leading-6 font-bold text-foreground">{t('guard_offline', 'Offline')}</Text>
        <Text className="text-xs leading-5 font-medium text-foreground">
          {time
            ? t('guard_offline_saved', 'Passes are checked against the list saved at {time}.', { time })
            : t('guard_offline_none', 'No saved pass list on this phone. Call the resident to confirm visitors.')}
        </Text>
      </View>
      <Button onPress={retryConnection} className="h-12 rounded-full px-5">
        <Text className="text-sm leading-6 font-bold text-primary-foreground">{t('retry', 'Retry')}</Text>
      </Button>
    </View>
  );
}
