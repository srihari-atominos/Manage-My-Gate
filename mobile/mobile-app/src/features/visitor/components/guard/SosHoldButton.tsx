import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Siren } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { haptics } from '@/lib/theme/haptics';
import { useTranslation } from '@/src/utils/i18n';

const HOLD_MS = 1500;

/** Raises an SOS only after a full hold, so a pocket or a stray thumb cannot. */
export function SosHoldButton({ sending, onConfirm }: { sending: boolean; onConfirm: () => void }) {
  const { t } = useTranslation();
  const progress = useRef(new Animated.Value(0)).current;
  const [holding, setHolding] = useState(false);

  useEffect(() => () => progress.stopAnimation(), [progress]);

  const start = () => {
    if (sending) return;
    setHolding(true);
    haptics.commit();
    Animated.timing(progress, {
      toValue: 1,
      duration: HOLD_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (!finished) return;
      setHolding(false);
      progress.setValue(0);
      haptics.heavy();
      onConfirm();
    });
  };

  const stop = () => {
    if (!holding) return;
    setHolding(false);
    progress.stopAnimation();
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  const label = t('gate_sos_hold', 'Hold for SOS');
  return (
    <Pressable
      onPressIn={start}
      onPressOut={stop}
      disabled={sending}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: sending, busy: sending }}
      // A screen reader cannot hold; its explicit activation is deliberate enough.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'activate' && !sending) onConfirm();
      }}
      className="min-h-16 justify-center overflow-hidden rounded-full border-2 border-destructive bg-danger-soft"
    >
      <Animated.View
        pointerEvents="none"
        className="bg-destructive"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          opacity: 0.35,
          width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
      <View className="flex-row items-center justify-center gap-2 px-4">
        <Icon as={Siren} size={24} className="text-danger" />
        <Text skipTranslate numberOfLines={1} className="text-base leading-7 font-bold text-danger">
          {holding ? t('gate_sos_holding', 'Keep holding…') : label}
        </Text>
      </View>
    </Pressable>
  );
}
