import * as React from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { brand, useTheme } from '@/lib/theme';
import { useReducedMotion } from '@/lib/theme/motion';

const TRACK_W = 52;
const TRACK_H = 30;
const PAD = 3;
const THUMB = TRACK_H - PAD * 2;
const TRAVEL = TRACK_W - THUMB - PAD * 2;

export type AnimatedSwitchProps = {
  value: boolean;
  /** Omit to render a display-only switch (the parent row handles the press). */
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
  /** Show the busy pulse while a change is being saved. */
  busy?: boolean;
  accessibilityLabel?: string;
};

/**
 * A premium on/off switch: the thumb springs across with a little stretch, the track
 * cross-fades to the brand colour, and a tick / cross glyph swaps inside the thumb.
 * Everything runs on the native driver (colour changes are opacity cross-fades).
 */
export function AnimatedSwitch({ value, onValueChange, disabled = false, busy = false, accessibilityLabel }: AnimatedSwitchProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = React.useRef(new Animated.Value(value ? 1 : 0)).current;
  const stretch = React.useRef(new Animated.Value(0)).current;
  const pulse = React.useRef(new Animated.Value(0)).current;
  const first = React.useRef(true);

  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      progress.setValue(value ? 1 : 0);
      return;
    }
    if (reduceMotion) {
      progress.setValue(value ? 1 : 0);
      return;
    }
    Animated.parallel([
      Animated.spring(progress, { toValue: value ? 1 : 0, useNativeDriver: true, speed: 16, bounciness: 9 }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(stretch, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 8 }),
      ]),
    ]).start();
  }, [value, progress, stretch, reduceMotion]);

  React.useEffect(() => {
    if (!busy || reduceMotion) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [busy, pulse, reduceMotion]);

  const handlePress = () => {
    if (disabled || !onValueChange) return;
    Haptics.selectionAsync().catch(() => {});
    onValueChange(!value);
  };

  const thumbStyle = {
    transform: [
      { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] }) },
      { scaleX: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
      { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) },
    ],
  };

  const track = (
    <View
      style={{
        width: TRACK_W,
        height: TRACK_H,
        borderRadius: TRACK_H / 2,
        padding: PAD,
        backgroundColor: colors.input,
        overflow: 'hidden',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {/* "On" colour layer fades in over the neutral track. */}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.primary, opacity: progress }}
      />
      <Animated.View
        style={[
          {
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: brand.white,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
            elevation: 2,
          },
          thumbStyle,
        ]}
      >
        <Animated.View style={{ position: 'absolute', opacity: progress, transform: [{ scale: progress }] }}>
          <Check size={13} color={colors.primary} strokeWidth={3.5} />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) }],
          }}
        >
          <X size={12} color={colors.mutedForeground} strokeWidth={3} />
        </Animated.View>
      </Animated.View>
    </View>
  );

  if (!onValueChange) {
    return (
      <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
        {track}
      </View>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled, busy }}
    >
      {track}
    </Pressable>
  );
}

export default AnimatedSwitch;
