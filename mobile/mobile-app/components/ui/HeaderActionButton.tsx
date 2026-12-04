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
}

export function HeaderActionButton({
  label,
  icon: ActionIcon,
  loading = false,
  className,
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
          ? 'h-11 min-w-11 max-w-[180px] shrink flex-row items-center justify-center gap-1.5 rounded-full border border-border/60 bg-card px-3.5 shadow-xs active:bg-muted'
          : 'h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-card shadow-xs active:bg-muted',
        (disabled || loading) && 'opacity-50',
        className
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={iconColor} />
      ) : (
        <ActionIcon size={18} color={iconColor} strokeWidth={2.25} />
      )}
      {label ? (
        <Text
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
