import * as React from 'react';
import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Text } from './text';
import { cn } from '@/lib/utils';
import { usePressScale } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme';

/**
 * What the action does. The intent picks the colour so every screen reads the same:
 *  - primary: the main forward action (Add, Create, Save, Invite)
 *  - neutral: a secondary change (Edit, Manage, Test, View)
 *  - danger:  anything that removes or revokes (Delete, Remove, Disconnect)
 *  - success: a positive state change (Activate, Approve, Set Primary)
 */
export type ActionIntent = 'primary' | 'neutral' | 'danger' | 'success';

const SURFACE: Record<ActionIntent, string> = {
  primary: 'bg-primary border border-primary',
  neutral: 'bg-card border border-border',
  danger: 'bg-danger-soft border border-danger/25',
  success: 'bg-success-soft border border-success/25',
};

const INK: Record<ActionIntent, string> = {
  primary: 'text-primary-foreground',
  neutral: 'text-foreground',
  danger: 'text-danger',
  success: 'text-success',
};

const SIZE = {
  sm: { box: 'h-9 px-3.5', text: 'text-xs' },
  md: { box: 'h-11 px-4', text: 'text-sm' },
} as const;

export interface ActionButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** The words on the button. Keep it to a verb or two: "Edit", "Delete unit". */
  label: string;
  intent?: ActionIntent;
  size?: keyof typeof SIZE;
  loading?: boolean;
  /** Stretch to fill the row (use inside a flex-row of actions). */
  fill?: boolean;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * The one action button for admin screens: text only, pill shaped, spring press feedback,
 * colour by intent. Use it for edit / delete / remove / add style actions so they all match.
 */
export function ActionButton({
  label,
  intent = 'neutral',
  size = 'sm',
  loading = false,
  fill = false,
  disabled,
  onPress,
  className,
  accessibilityLabel,
  ...props
}: ActionButtonProps) {
  const { colors } = useTheme();
  const press = usePressScale(0.95);
  const inactive = !!disabled || loading;

  const spinnerColor =
    intent === 'primary' ? colors.onPrimary : intent === 'danger' ? colors.danger : intent === 'success' ? colors.success : colors.foreground;

  return (
    <AnimatedPressable
      {...props}
      disabled={inactive}
      onPressIn={inactive ? undefined : press.onPressIn}
      onPressOut={inactive ? undefined : press.onPressOut}
      onPress={(event) => {
        Haptics.impactAsync(intent === 'danger' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.(event);
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={press.animatedStyle}
      className={cn(
        'flex-row items-center justify-center gap-2 rounded-full',
        SIZE[size].box,
        SURFACE[intent],
        fill && 'flex-1',
        inactive && 'opacity-50',
        className
      )}
    >
      {loading ? <ActivityIndicator size="small" color={spinnerColor} /> : null}
      <Text numberOfLines={1} className={cn('font-bold tracking-tight', SIZE[size].text, INK[intent])}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export default ActionButton;
