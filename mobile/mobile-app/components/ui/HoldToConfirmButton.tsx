import * as React from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CheckCircle2 } from 'lucide-react-native';
import { Text } from './text';
import { brand } from '../../lib/theme/tokens';

type HoldToConfirmButtonProps = {
  /** Label shown at rest, e.g. "Generate Pass". */
  label: string;
  /** Shown while the finger is down. */
  holdingLabel?: string;
  onConfirm: () => void;
  holdDurationMs?: number;
  loading?: boolean;
  disabled?: boolean;
};

/**
 * Press and hold to confirm. A fill sweeps across the button while held; letting go early
 * springs it back. When the fill completes the phone ticks (haptic) and onConfirm runs.
 * Screen-reader users activate it with a normal double tap (accessibilityActions).
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = 'Keep holding…',
  onConfirm,
  holdDurationMs = 800,
  loading = false,
  disabled = false,
}: HoldToConfirmButtonProps) {
  const progress = React.useRef(new Animated.Value(0)).current;
  const press = React.useRef(new Animated.Value(0)).current;
  const animRef = React.useRef<Animated.CompositeAnimation | null>(null);
  const [holding, setHolding] = React.useState(false);
  const inactive = disabled || loading;

  React.useEffect(() => {
    if (!loading) progress.setValue(0);
  }, [loading, progress]);

  const release = React.useCallback(() => {
    animRef.current?.stop();
    setHolding(false);
    Animated.parallel([
      Animated.spring(progress, { toValue: 0, useNativeDriver: false, speed: 18, bounciness: 4 }),
      Animated.spring(press, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6 }),
    ]).start();
  }, [press, progress]);

  const startHold = React.useCallback(() => {
    if (inactive) return;
    setHolding(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.spring(press, { toValue: 1, useNativeDriver: false, speed: 30, bounciness: 0 }).start();
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: holdDurationMs,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start(({ finished }) => {
      if (!finished) return;
      setHolding(false);
      Animated.spring(press, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 8 }).start();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onConfirm();
      // Ease the fill back out so the button is ready again (e.g. if validation stopped the submit).
      Animated.timing(progress, {
        toValue: 0,
        duration: 350,
        delay: 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }).start();
    });
  }, [holdDurationMs, inactive, onConfirm, press, progress]);

  const fillWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] });
  const glow = progress.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.7] });

  return (
    <Animated.View
      style={{
        flex: 1,
        transform: [{ scale }],
        borderRadius: 999,
        shadowColor: brand.orange,
        shadowOffset: { width: 0, height: 0 },
        shadowRadius: 14,
        shadowOpacity: glow,
      }}>
      <Pressable
        onPressIn={startHold}
        onPressOut={() => {
          if (holding) release();
        }}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Press and hold to confirm"
        accessibilityState={{ disabled: inactive, busy: loading }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate' && !inactive) onConfirm();
        }}
        style={{
          minHeight: 52,
          borderRadius: 999,
          overflow: 'hidden',
          backgroundColor: brand.orange,
          opacity: inactive && !loading ? 0.55 : 1,
          justifyContent: 'center',
        }}>
        {/* Hold progress: a darker navy sweep fills the button from the left */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: fillWidth,
            backgroundColor: brand.navy,
          }}
        />
        <View className="flex-row items-center justify-center gap-2 px-4">
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text skipTranslate numberOfLines={1} className="text-base font-bold text-white">
                {holding ? holdingLabel : label}
              </Text>
              <CheckCircle2 size={16} color="#FFFFFF" />
            </>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default HoldToConfirmButton;
