import * as React from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, View } from 'react-native';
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

  React.useEffect(() => {
    if (status === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      checkScale.setValue(0);
      Animated.spring(checkScale, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start();
    } else {
      checkScale.setValue(0);
    }
  }, [status, checkScale]);

  const busy = status !== 'idle';
  const ink = status === 'success' ? '#FFFFFF' : textColor;
  const inactive = disabled || busy;

  return (
    <Animated.View style={{ transform: [{ scale: press }] }} className={className}>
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
          backgroundColor: status === 'success' ? SUCCESS : color,
          opacity: disabled && !busy ? 0.5 : 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        }}
      >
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
        <View className="min-w-0 shrink">
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="text-base font-bold" style={{ color: ink }}>
            {status === 'success' ? successLabel : status === 'loading' ? loadingLabel : label}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default SubmitStatusButton;
