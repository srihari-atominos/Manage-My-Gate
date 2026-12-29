import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { CloudOff, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useUiPersona } from '@/src/features/persona/useUiPersona';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { checkServer } from '@/src/services/checkServer';
import { useTranslation } from '@/src/utils/i18n';
import { GlobalNetworkBanner, useNetworkStatus } from './NetworkRecoveryProvider';
import { ShimmerBox, ShimmerGroup } from './ShimmerBox';

/** A blip shorter than this never covers the page. */
const SHOW_AFTER_MS = 1200;
/** Long enough to be seen as "checking", even when the answer is instant. */
const MIN_CHECK_MS = 1400;
const AUTO_CHECK_MS = 15_000;

let askRetry: (() => void) | null = null;
/** Lets the guard Home's offline card run the same check, once the page was closed with "Continue offline". */
export const retryConnection = () => askRetry?.();

/**
 * A full page with Retry for whoever is using the app: every role, one created later, or nobody signed in.
 * Only the wording and the loading shape differ, so a new role needs nothing here.
 */
export function ConnectionNotice() {
  const { issue } = useNetworkStatus();
  // A slow answer or planned maintenance is not a lost connection.
  if (issue === 'timeout' || issue === 'maintenance') return <GlobalNetworkBanner />;
  return <ConnectionPage />;
}

function ConnectionPage() {
  const isGuard = useUiPersona() === 'guard';
  const { isAuthenticated } = useAuth();
  const { isOnline, issue } = useNetworkStatus();
  const noInternet = !isOnline || issue === 'offline';
  const down = noInternet || issue === 'backend_unavailable';

  const [due, setDue] = useState(false);
  const [closed, setClosed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!down) {
      setDue(false);
      setClosed(false);
      setFailed(false);
      return;
    }
    const show = setTimeout(() => setDue(true), SHOW_AFTER_MS);
    const again = setInterval(() => void checkServer(), AUTO_CHECK_MS);
    return () => {
      clearTimeout(show);
      clearInterval(again);
    };
  }, [down]);

  const retry = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    const [ok] = await Promise.all([checkServer(), new Promise((done) => setTimeout(done, MIN_CHECK_MS))]);
    busy.current = false;
    setFailed(!ok);
    if (!ok) setClosed(false);
    setChecking(false);
  }, []);

  useEffect(() => {
    askRetry = () => void retry();
    return () => {
      askRetry = null;
    };
  }, [retry]);

  const visible = checking || (down && due && !closed);
  useEffect(() => {
    if (!visible) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setClosed(true);
      return true;
    });
    return () => back.remove();
  }, [visible]);

  if (!visible) {
    // Closed with "Continue offline". A guard's Home has its own offline card, with Retry on it.
    return down && closed && !isGuard ? <GlobalNetworkBanner onRetry={() => void retry()} /> : null;
  }
  return (
    <View
      accessibilityViewIsModal
      className="bg-card"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000 }}
    >
      {checking ? (
        <CheckingPage isGuard={isGuard} />
      ) : (
        <NoConnectionPage
          noInternet={noInternet}
          failed={failed}
          user={!isAuthenticated ? 'none' : isGuard ? 'guard' : 'other'}
          onRetry={() => void retry()}
          onContinue={() => setClosed(true)}
        />
      )}
    </View>
  );
}

interface NoConnectionPageProps {
  noInternet: boolean;
  failed: boolean;
  user: 'guard' | 'other' | 'none';
  onRetry: () => void;
  onContinue: () => void;
}

function NoConnectionPage({ noInternet, failed, user, onRetry, onContinue }: NoConnectionPageProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
      <ScrollView contentContainerClassName="grow items-center justify-center gap-8 px-6 py-8" showsVerticalScrollIndicator={false}>
        <View className="size-44 items-center justify-center rounded-full bg-primary/5">
          <View className="size-32 items-center justify-center rounded-full bg-primary/10">
            <View className="size-20 items-center justify-center rounded-full border border-border bg-card shadow-sm">
              <Icon as={noInternet ? WifiOff : CloudOff} size={36} className="text-primary-ink" />
            </View>
          </View>
        </View>

        <View className="max-w-sm items-center gap-2" accessibilityRole="alert">
          <Text skipTranslate className="text-center text-2xl leading-10 font-bold text-foreground">
            {noInternet ? t('net_no_internet', 'No internet connection') : t('net_no_server', "Can't reach NAHOM")}
          </Text>
          <Text skipTranslate className="text-center text-base leading-7 text-muted-foreground">
            {noInternet
              ? t('net_no_internet_help', 'Check the Wi-Fi or mobile data on this phone, then try again.')
              : t('net_no_server_help', 'Your internet may be fine, but NAHOM is not answering. Please try again.')}
          </Text>
          {failed ? (
            <Text skipTranslate accessibilityLiveRegion="polite" className="text-center text-sm leading-6 font-semibold text-destructive">
              {t('net_still_down', 'Still not connected.')}
            </Text>
          ) : null}
        </View>

        {user !== 'none' ? (
          <View className="w-full max-w-sm flex-row items-center gap-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
            <Icon as={ShieldCheck} size={24} className="text-success" />
            <Text skipTranslate className="min-w-0 flex-1 text-sm leading-6 text-foreground">
              {user === 'guard'
                ? t('net_keep_working', 'You can keep working. Walk-ins are saved on this phone and sent when you are back online.')
                : t('net_info_safe', 'Your information is safe. You can still see what was last saved on this phone.')}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View className="w-full max-w-sm gap-3 self-center px-6">
        <Button onPress={onRetry} className="h-16 flex-row gap-2 rounded-2xl">
          <Icon as={RefreshCw} size={20} className="text-primary-foreground" />
          <Text className="text-lg leading-8 font-bold text-primary-foreground">{t('retry', 'Retry')}</Text>
        </Button>
        <Button variant="outline" onPress={onContinue} className="h-14 rounded-2xl">
          <Text skipTranslate className="text-base leading-7 font-semibold text-foreground">
            {user === 'none' ? t('close', 'Close') : t('net_continue_offline', 'Continue offline')}
          </Text>
        </Button>
      </View>
    </View>
  );
}

/** Home's own shape in grey boxes while the server is asked again. */
function CheckingPage({ isGuard }: { isGuard: boolean }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const label = t('net_checking', 'Checking connection…');
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      className="flex-1 gap-4 overflow-hidden px-5"
      style={{ paddingTop: insets.top + 12 }}
    >
      <ShimmerGroup>
        <View className="flex-row items-center justify-between">
          <ShimmerBox className="h-11 w-44 rounded-full" />
          <View className="flex-row gap-2">
            <ShimmerBox className="size-11 rounded-full" />
            <ShimmerBox className="size-11 rounded-full" />
          </View>
        </View>
        <ShimmerBox className="h-44 rounded-3xl" />
        <Text skipTranslate className="text-center text-sm leading-6 font-semibold text-muted-foreground">
          {label}
        </Text>
        <View className="flex-row gap-3">
          <ShimmerBox className="h-40 flex-1 rounded-3xl" />
          {isGuard ? (
            <ShimmerBox className="h-40 flex-1 rounded-3xl" />
          ) : (
            <View className="flex-1 gap-3">
              <ShimmerBox className="flex-1" />
              <ShimmerBox className="flex-1" />
            </View>
          )}
        </View>
        <ShimmerBox className="h-16" />
        <View className="flex-row gap-3">
          <ShimmerBox className="h-24 flex-1" />
          <ShimmerBox className="h-24 flex-1" />
          <ShimmerBox className="h-24 flex-1" />
        </View>
        <ShimmerBox className="h-20" />
        <ShimmerBox className="h-20" />
      </ShimmerGroup>
    </View>
  );
}
