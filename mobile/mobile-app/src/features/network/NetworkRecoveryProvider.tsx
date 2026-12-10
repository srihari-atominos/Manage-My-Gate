import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff, CloudOff, RefreshCw } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme/useTheme';
import {
  getNetworkStatus,
  refreshNetworkStatus,
  startNetworkMonitoring,
  subscribeNetworkStatus,
  type NetworkStatus,
} from '@/src/services/networkStatus';

const NetworkStatusContext = createContext<NetworkStatus>(getNetworkStatus());

export const useNetworkStatus = () => useContext(NetworkStatusContext);

/** Runs `callback` each time connectivity is restored (not on first mount). */
export const useReconnectEffect = (callback: () => void) => {
  const { recoveredAt } = useNetworkStatus();
  const callbackRef = React.useRef(callback);
  callbackRef.current = callback;
  const seen = React.useRef(recoveredAt);
  useEffect(() => {
    if (recoveredAt && recoveredAt !== seen.current) {
      seen.current = recoveredAt;
      callbackRef.current();
    }
  }, [recoveredAt]);
};

/** True while the global connectivity banner is on screen (it already covers the status-bar inset). */
export const useIsNetworkBannerVisible = () => {
  const network = useNetworkStatus();
  return !network.isOnline || Boolean(network.issue);
};

function GlobalNetworkBanner() {
  const network = useNetworkStatus();
  const [checking, setChecking] = useState(false);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  if (network.isOnline && !network.issue) return null;

  const offline = !network.isOnline || network.issue === 'offline';
  const Icon = offline ? WifiOff : CloudOff;
  const maintenance = network.issue === 'maintenance';
  const untilText = network.maintenanceUntil
    ? new Date(network.maintenanceUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : null;
  const message = offline
    ? "You're offline. Showing your last saved information."
    : maintenance
      ? untilText
        ? `Scheduled maintenance until ${untilText}.`
        : 'Scheduled maintenance in progress.'
      : network.issue === 'timeout'
      ? 'Connection is taking longer than usual.'
      : 'Service is temporarily unavailable.';
  const detail = offline
    ? 'Check your internet connection to continue.'
    : maintenance
      ? network.maintenanceMessage || 'Your information is safe. Saved information is shown meanwhile.'
      : network.issue === 'timeout'
      ? 'Your information is safe. You can try again shortly.'
      : 'Your information is safe. Please try again shortly.';
  // Warm tinted notice from the theme tokens, so it reads as part of the app rather than a system overlay
  const tone = offline
    ? { surface: 'bg-warning-soft border-warning/20', iconColor: colors.warning }
    : { surface: 'bg-secondary border-border', iconColor: colors.primaryInk };

  const checkConnection = async () => {
    setChecking(true);
    try {
      await refreshNetworkStatus();
    } finally {
      setChecking(false);
    }
  };

  return (
    <View
      className={`flex-row items-center border-b px-4 pb-3 ${tone.surface}`}
      style={{
        // Sit below the status bar / notch; screens drop their own top inset while this shows.
        paddingTop: Math.max(insets.top, 8) + 6,
      }}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={tone.iconColor} />
      <View className="ms-3 min-w-0 flex-1">
        <Text className="text-xs font-bold text-foreground">{message}</Text>
        <Text className="mt-0.5 text-2xs font-medium text-muted-foreground">{detail}</Text>
      </View>
      {offline ? <TouchableOpacity
        onPress={checkConnection}
        disabled={checking}
        activeOpacity={0.7}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        className="ms-3 min-h-8 flex-row items-center justify-center rounded-lg border border-warning/20 bg-card px-3"
        style={{ opacity: checking ? 0.65 : 1 }}
        accessibilityRole="button"
        accessibilityLabel="Check connection"
      >
        <RefreshCw size={14} color={tone.iconColor} />
        <Text className="ms-1 text-2xs font-bold text-foreground">
          {checking ? 'Checking' : 'Check'}
        </Text>
      </TouchableOpacity> : null}
    </View>
  );
}

export const NetworkRecoveryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const network = useSyncExternalStore(subscribeNetworkStatus, getNetworkStatus, getNetworkStatus);

  useEffect(() => {
    const unsubscribe = startNetworkMonitoring();
    return () => unsubscribe();
  }, []);

  const insets = useSafeAreaInsets();
  const bannerVisible = !network.isOnline || Boolean(network.issue);
  // While the banner covers the status bar, every screen below it must not reserve that inset again.
  const childInsets = useMemo(
    () => (bannerVisible ? { ...insets, top: 0 } : insets),
    [bannerVisible, insets]
  );

  return (
    <NetworkStatusContext.Provider value={network}>
      <GlobalNetworkBanner />
      <SafeAreaInsetsContext.Provider value={childInsets}>
        <View style={{ flex: 1 }}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </NetworkStatusContext.Provider>
  );
};

export default NetworkRecoveryProvider;