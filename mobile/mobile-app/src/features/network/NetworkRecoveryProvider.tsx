import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff, CloudOff, RefreshCw } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { brand } from '@/lib/theme/tokens';
import { useTranslation } from '@/src/utils/i18n';
import {
  getNetworkStatus,
  refreshNetworkStatus,
  startNetworkMonitoring,
  stopNetworkMonitoring,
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

/**
 * Compact floating status pill: brand navy glass with an orange live dot. It slides in under the
 * status bar and floats over the screen, so content never jumps when connectivity changes.
 */
export function GlobalNetworkBanner({ onRetry }: { onRetry?: () => void } = {}) {
  const network = useNetworkStatus();
  const [checking, setChecking] = useState(false);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const visible = !network.isOnline || Boolean(network.issue);

  const [reduceMotion, setReduceMotion] = useState(false);
  const [mounted, setMounted] = useState(visible);
  const enter = React.useRef(new Animated.Value(visible ? 1 : 0)).current;
  const pulse = React.useRef(new Animated.Value(0)).current;
  const spin = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  // Slide down with a soft spring on show; lift and fade away on recovery.
  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (reduceMotion) {
        enter.setValue(1);
      } else {
        Animated.spring(enter, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }).start();
      }
    } else if (mounted) {
      Animated.timing(enter, {
        toValue: 0,
        duration: reduceMotion ? 0 : 220,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => finished && setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduceMotion]);

  // Breathing ring around the status dot while the pill is shown.
  useEffect(() => {
    if (!mounted || reduceMotion) return;
    pulse.setValue(0);
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [mounted, reduceMotion, pulse]);

  useEffect(() => {
    if (!checking || reduceMotion) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [checking, reduceMotion, spin]);

  if (!mounted) return null;

  const offline = !network.isOnline || network.issue === 'offline';
  const Icon = offline ? WifiOff : CloudOff;
  const maintenance = network.issue === 'maintenance';
  const untilText = network.maintenanceUntil
    ? new Date(network.maintenanceUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : null;
  const message = offline
    ? "You're offline"
    : maintenance
      ? untilText
        ? t('network_maintenance_until', 'Maintenance until {time}', { time: untilText })
        : 'Scheduled maintenance'
      : network.issue === 'timeout'
      ? 'Slow connection'
      : "Can't reach NAHOM right now";
  const detail = offline
    ? 'Showing your last saved information'
    : maintenance
      ? network.maintenanceMessage || 'Your information is safe'
      : network.issue === 'timeout'
      ? 'Still trying. Your information is safe'
      : "Your information is safe. We'll reconnect shortly";
  // Offline reads amber; server-side issues use the brand orange.
  const accent = offline ? '#FBBF24' : brand.orange;

  const checkConnection = async () => {
    if (onRetry) {
      onRetry();
      return;
    }
    setChecking(true);
    try {
      await refreshNetworkStatus();
    } finally {
      setChecking(false);
    }
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: Math.max(insets.top, 8) + 6,
        left: 16,
        right: 16,
        zIndex: 1000,
        alignItems: 'center',
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
          { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
      }}
    >
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${message}. ${detail}`}
        style={{
          width: '100%',
          maxWidth: 440,
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 8,
          paddingLeft: 10,
          paddingRight: offline || onRetry ? 6 : 14,
          borderRadius: 999,
          backgroundColor: '#101D35',
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.10)',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.28,
          shadowRadius: 18,
          elevation: 8,
        }}
      >
        {/* Status icon with a breathing ring */}
        <View style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute',
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: accent,
              opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
              transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.35] }) }],
            }}
          />
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(255, 138, 36, 0.16)',
            }}
          >
            <Icon size={14} color={accent} strokeWidth={2.4} />
          </View>
        </View>

        <View style={{ flex: 1, minWidth: 0, marginStart: 10 }}>
          <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
            {message}
          </Text>
          <Text numberOfLines={1} style={{ color: 'rgba(226, 232, 240, 0.72)', fontSize: 11, fontWeight: '500', marginTop: 1 }}>
            {detail}
          </Text>
        </View>

        {offline || onRetry ? (
          <TouchableOpacity
            onPress={checkConnection}
            disabled={checking}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{
              marginStart: 8,
              height: 30,
              paddingHorizontal: 12,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: brand.orange,
              opacity: checking ? 0.75 : 1,
            }}
            accessibilityRole="button"
            accessibilityLabel={t('check_connection', 'Check connection')}
          >
            <Animated.View
              style={{
                transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
              }}
            >
              <RefreshCw size={12} color="#FFFFFF" strokeWidth={2.6} />
            </Animated.View>
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700', marginStart: 5 }}>
              {checking ? 'Checking' : 'Retry'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </Animated.View>
  );
}

export const NetworkRecoveryProvider: React.FC<{ children: React.ReactNode; notice?: React.ReactNode }> = ({
  children,
  notice = <GlobalNetworkBanner />,
}) => {
  const network = useSyncExternalStore(subscribeNetworkStatus, getNetworkStatus, getNetworkStatus);

  useEffect(() => {
    startNetworkMonitoring();
    // Not just unsubscribing: a mount after this one must start the checks again.
    return stopNetworkMonitoring;
  }, []);

  // The status pill floats over the screen, so screens keep their own safe-area insets.
  return (
    <NetworkStatusContext.Provider value={network}>
      <View style={{ flex: 1 }}>
        {children}
        {notice}
      </View>
    </NetworkStatusContext.Provider>
  );
};

export default NetworkRecoveryProvider;