import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { useSelector } from 'react-redux';
import { createShakeDetector } from '../shakeDetector';
import { getShakeSosEnabled, subscribeShakeSos } from '../shakeSettings';
import { errorHaptic } from '@/lib/feedback';

const COOLDOWN_MS = 30000;
const SAMPLE_INTERVAL_MS = 80;

/**
 * Opens the SOS screen with its cancellable countdown when the phone is shaken hard, for residents who
 * switched the gesture on in Settings. Nothing is sent by the shake itself: the countdown can be cancelled.
 */
export function useShakeToSos() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const user = useSelector((s: any) => s.auth?.user ?? null);
  const isAuthenticated = useSelector((s: any) => Boolean(s.auth?.isAuthenticated));
  const [enabled, setEnabled] = useState(false);
  const lastTriggerRef = useRef(0);

  const permissions: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
  // Same grant that shows the SOS tile
  const canUseSos = permissions.includes('*') || permissions.includes('visitor:resident');
  const onSosScreen = segments.includes('sos');

  useEffect(() => {
    let mounted = true;
    getShakeSosEnabled().then((v) => mounted && setEnabled(v));
    const unsubscribe = subscribeShakeSos((v) => mounted && setEnabled(v));
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const active = enabled && isAuthenticated && canUseSos && !onSosScreen && Platform.OS !== 'web';

  useEffect(() => {
    if (!active) return;

    let subscription: { remove: () => void } | null = null;
    let appActive = AppState.currentState === 'active';
    const detect = createShakeDetector();

    const start = () => {
      if (subscription) return;
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { Accelerometer } = require('expo-sensors');
        Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
        subscription = Accelerometer.addListener(({ x, y, z }: { x: number; y: number; z: number }) => {
          const now = Date.now();
          if (now - lastTriggerRef.current < COOLDOWN_MS) return;
          if (detect(x, y, z, now)) {
            lastTriggerRef.current = now;
            errorHaptic();
            router.push({ pathname: '/(resident)/sos' as any, params: { autoStart: 'shake' } });
          }
        });
      } catch {
        // The sensor module is missing from this build: the gesture quietly stays unavailable
      }
    };
    const stop = () => {
      subscription?.remove();
      subscription = null;
    };

    if (appActive) start();
    const appStateSub = AppState.addEventListener('change', (state) => {
      appActive = state === 'active';
      if (appActive) start();
      else stop();
    });

    return () => {
      appStateSub.remove();
      stop();
    };
  }, [active, router]);
}

export default useShakeToSos;
