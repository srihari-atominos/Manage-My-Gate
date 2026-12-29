import React, { useContext, useEffect } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { NavigationContext } from 'expo-router/react-navigation';
import { Phone } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

const LOOP_MS = 2400;

const SIZES = {
  md: { box: 'h-11 w-11', icon: 20 },
  lg: { box: 'h-14 w-14', icon: 24 },
  xl: { box: 'h-16 w-16', icon: 28 },
} as const;

interface CallButtonProps {
  phone?: string | null;
  /** Who is called. Only screen readers hear it: the button itself is just the icon. */ label: string;
  size?: keyof typeof SIZES;
  /** Replaces opening the phone's dialler. */ onPress?: () => void;
  className?: string;
}

/** The one call button of the app: a green circle whose phone rings every few seconds. Nothing without a number or an `onPress`. */
export function CallButton({ phone, label, size = 'md', onPress, className }: CallButtonProps) {
  const number = (phone || '').replace(/[^\d+]/g, '');
  const { t } = useTranslation();
  const ring = useRinging(Boolean(number || onPress));
  const dial = () =>
    void Linking.openURL(`tel:${number}`).catch(() =>
      // A tablet has no dialler: show the number so it can be typed on another phone.
      Alert.alert(t('call_no_dialler', 'This device cannot make calls'), number)
    );

  const shake = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${interpolate(ring.value, [0, 0.05, 0.11, 0.17, 0.23, 0.29, 0.35, 1], [0, -16, 16, -14, 14, -8, 0, 0])}deg` },
    ],
  }));
  const wave = useAnimatedStyle(() => ({
    opacity: interpolate(ring.value, [0, 0.04, 0.45, 1], [0, 0.45, 0, 0]),
    transform: [{ scale: interpolate(ring.value, [0, 0.45, 1], [1, 1.35, 1.35]) }],
  }));

  if (!number && !onPress) return null;
  const { box, icon } = SIZES[size];
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={onPress ?? dial}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      className={cn('shrink-0', box, className)}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wave]}>
        <View className="flex-1 rounded-full bg-success" />
      </Animated.View>
      <View className="flex-1 items-center justify-center rounded-full bg-success">
        <Animated.View style={shake}>
          <Icon as={Phone} size={icon} strokeWidth={2.25} className="text-success-foreground" />
        </Animated.View>
      </View>
    </PressableScale>
  );
}

/** Runs 0 to 1 over and over while its page is open. Still with Reduce Motion on. */
function useRinging(active: boolean) {
  const value = useSharedValue(0);
  const still = useReducedMotion();
  // Missing in sheets drawn outside the navigator; those only exist while open.
  const navigation = useContext(NavigationContext);

  useEffect(() => {
    if (!active || still) return;
    const start = () => {
      value.value = 0;
      value.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1);
    };
    const stop = () => {
      cancelAnimation(value);
      value.value = 0;
    };
    if (!navigation || navigation.isFocused()) start();
    const offFocus = navigation?.addListener('focus', start);
    const offBlur = navigation?.addListener('blur', stop);
    return () => {
      offFocus?.();
      offBlur?.();
      stop();
    };
  }, [active, navigation, still, value]);
  return value;
}

export default CallButton;
