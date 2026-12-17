import * as React from 'react';
import { ActivityIndicator, Animated, Easing, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, type LucideIcon } from 'lucide-react-native';
import { Text } from './text';

export type SubmitStatus = 'idle' | 'loading' | 'success';

type SubmitStatusButtonProps = {
  status: SubmitStatus;
  label: string;
  loadingLabel?: string;
  successLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  /** Solid fill colour at rest and while loading. */
  color?: string;
  /** Label/icon colour at rest and while loading (white by default). */
  textColor?: string;
  /** Icon shown before the label at rest. */
  icon?: LucideIcon;
  className?: string;
};

const SUCCESS = '#16A34A';

/**
 * A submit button that shows a spinner while the request runs, then morphs into a
 * green tick when it succeeds. The parent drives it through `status`.
 */
export function SubmitStatusButton({
  status,
  label,
  loadingLabel = 'Submitting…',
  successLabel = 'Submitted',
  onPress,
  disabled = false,
  color = SUCCESS,
  textColor = '#FFFFFF',
  icon: IdleIcon,
  className,
}: SubmitStatusButtonProps) {
  const checkScale = React.useRef(new Animated.Value(0)).current;
  const press = React.useRef(new Animated.Value(1)).current;
  // 0 → resting colour, 1 → success green (cross-faded overlay).
  const successFill = React.useRef(new Animated.Value(0)).current;
  // Ring that ripples outward once when the action succeeds.
  const ring = React.useRef(new Animated.Value(0)).current;
  // Label slides up into place whenever the state changes.
  const labelIn = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    labelIn.setValue(0);
    Animated.timing(labelIn, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    if (status === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      checkScale.setValue(0);
      ring.setValue(0);
      Animated.parallel([
        Animated.timing(successFill, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(checkScale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }),
        Animated.timing(ring, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.spring(press, { toValue: 1.04, useNativeDriver: true, speed: 30, bounciness: 10 }),
          Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 8 }),
        ]),
      ]).start();
    } else {
      checkScale.setValue(0);
      successFill.setValue(0);
      ring.setValue(0);
    }
  }, [status, checkScale, successFill, ring, labelIn, press]);

  const busy = status !== 'idle';
  const ink = status === 'success' ? '#FFFFFF' : textColor;
  const inactive = disabled || busy;

  return (
    <Animated.View style={{ transform: [{ scale: press }] }} className={className}>
      {/* Success ripple: expands from the button edge and fades away. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: 26,
          borderWidth: 2,
          borderColor: SUCCESS,
          opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.7, 0] }),
          transform: [{ scaleX: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }, { scaleY: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
        }}
      />
      <Pressable
        onPress={onPress}
        disabled={inactive}
        onPressIn={() => Animated.timing(press, { toValue: 0.97, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 6 }).start()}
        accessibilityRole="button"
        accessibilityLabel={status === 'success' ? successLabel : status === 'loading' ? loadingLabel : label}
        accessibilityState={{ disabled: inactive, busy: status === 'loading' }}
        style={{
          height: 52,
          borderRadius: 26,
          paddingHorizontal: 20,
          backgroundColor: color,
          overflow: 'hidden',
          opacity: disabled && !busy ? 0.5 : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: SUCCESS, opacity: successFill }}
        />
        {status === 'loading' ? <ActivityIndicator color={ink} /> : null}
        {status === 'idle' && IdleIcon ? <IdleIcon size={18} color={ink} strokeWidth={2.5} /> : null}
        {status === 'success' ? (
          <Animated.View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: checkScale }],
            }}
          >
            <Check size={17} color={SUCCESS} strokeWidth={3.5} />
          </Animated.View>
        ) : null}
        <Animated.View
          className="min-w-0 shrink"
          style={{ opacity: labelIn, transform: [{ translateY: labelIn.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="text-base font-bold" style={{ color: ink }}>
            {status === 'success' ? successLabel : status === 'loading' ? loadingLabel : label}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export default SubmitStatusButton;
