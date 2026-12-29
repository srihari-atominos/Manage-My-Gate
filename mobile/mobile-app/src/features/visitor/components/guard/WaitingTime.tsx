import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { waitingTime } from '@/src/features/visitor/utils/waitingTime';
import { useTranslation } from '@/src/utils/i18n';
import { useScanClock } from './ScanMotion';

const DOT = 10;

/** "Waiting 12 min 5 sec", counting by itself. */
export function WaitingTime({ since, className }: { since?: string; className?: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const start = since ? new Date(since).getTime() : NaN;
  if (Number.isNaN(start)) return null;
  return (
    <Text skipTranslate className={className}>
      {`${t('gate_waiting', 'Waiting')} ${waitingTime(now - start, t)}`}
    </Text>
  );
}

/** Asked on the left, the answer still open on the right, and a dot running between them. */
export function WaitingTrack() {
  const clock = useScanClock();
  const [width, setWidth] = useState(0);
  const travel = Math.max(0, width - DOT);
  const runner = useAnimatedStyle(() => ({
    opacity: interpolate(clock.value % 1, [0, 0.1, 0.85, 1], [0, 1, 1, 0]),
    transform: [{ translateX: travel * (clock.value % 1) }],
  }));
  return (
    <View
      accessible={false}
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className="my-1 max-w-52 flex-row items-center"
      style={{ height: DOT }}
    >
      <View className="rounded-full bg-warning" style={{ width: DOT, height: DOT }} />
      <View className="h-0.5 flex-1 bg-warning/30" />
      <View className="rounded-full border-2 border-warning" style={{ width: DOT, height: DOT }} />
      <Animated.View style={[StyleSheet.absoluteFill, { width: DOT }, runner]}>
        <View className="flex-1 rounded-full bg-warning" />
      </Animated.View>
    </View>
  );
}
