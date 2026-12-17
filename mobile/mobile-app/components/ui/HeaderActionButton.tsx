import React from 'react';
import { ActivityIndicator, Pressable, PressableProps } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { Text } from './text';
import { cn } from '@/lib/utils';
import { useTheme } from '@/lib/theme/useTheme';

interface HeaderActionButtonProps extends Omit<PressableProps, 'children'> {
  /** Optional text label. Omit for icon-only compact button. */
  label?: string;
  icon: LucideIcon;
  loading?: boolean;
  className?: string;
  /** Set when `label` is already translated, so Text doesn't translate it a second time. */
  skipTranslate?: boolean;
}

export function HeaderActionButton({
  label,
  icon: ActionIcon,
  loading = false,
  className,
  skipTranslate,
  disabled,
  ...props
}: HeaderActionButtonProps) {
  const { colors } = useTheme();
  const iconColor = colors.foreground;

  return (
    <Pressable
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: loading }}
      disabled={disabled || loading}
      className={cn(
        label
          ? 'h-10 min-w-10 max-w-[136px] shrink flex-row items-center justify-center gap-1.5 rounded-full bg-card ps-2.5 pe-3 active:bg-muted'
          : 'h-10 w-10 items-center justify-center rounded-full bg-card active:bg-muted',
        (disabled || loading) && 'opacity-50',
        className
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={iconColor} />
      ) : (
        <ActionIcon size={label ? 16 : 18} color={iconColor} strokeWidth={2.5} />
      )}
      {label ? (
        <Text
          skipTranslate={skipTranslate}
          className="min-w-0 shrink text-xs font-bold text-foreground"
          numberOfLines={1}
          minimumFontScale={0.85}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export default HeaderActionButton;
