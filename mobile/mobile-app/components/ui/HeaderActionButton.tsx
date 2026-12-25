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
  /** A labelled action that repeats down a list: outline instead of solid. */
  quiet?: boolean;
  className?: string;
  /** Set when `label` is already translated, so Text doesn't translate it a second time. */
  skipTranslate?: boolean;
}

/**
 * The one control that sits in a screen header's action slot.
 *
 * A labelled action is the screen's main action, so it is the same solid
 * orange with a dark label as every other primary button (7:1 in both themes).
 * An icon-only action is usually secondary (filter, refresh, more), so it
 * stays neutral. `quiet` is for a labelled action that repeats, such as one
 * per list row, where a column of solid pills would shout.
 */
export function HeaderActionButton({
  label,
  icon: ActionIcon,
  loading = false,
  quiet = false,
  className,
  skipTranslate,
  disabled,
  ...props
}: HeaderActionButtonProps) {
  const { colors } = useTheme();
  const solid = Boolean(label) && !quiet;
  const iconColor = solid ? colors.onPrimary : colors.foreground;

  return (
    <Pressable
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: loading }}
      disabled={disabled || loading}
      className={cn(
        label
          ? 'h-10 min-w-10 max-w-[150px] shrink flex-row items-center justify-center gap-1.5 rounded-full ps-3 pe-3.5'
          : 'h-10 w-10 items-center justify-center rounded-full border border-border bg-foreground/[0.04] active:bg-foreground/[0.10]',
        label && (solid ? 'bg-primary active:bg-primary-strong' : 'border border-border bg-foreground/[0.04] active:bg-foreground/[0.10]'),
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
          className={cn('min-w-0 shrink text-xs font-bold', solid ? 'text-primary-foreground' : 'text-foreground')}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

export default HeaderActionButton;
