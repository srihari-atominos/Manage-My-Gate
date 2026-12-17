import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { getLucideIcon } from '@/components/ui/iconRegistry';
import { cn } from '@/lib/utils';
import { PressableScale, enter, useResponsive, useTheme } from '@/lib/theme';

/**
 * Presentation-only building blocks shared by the visitor & gate screens:
 * section panels, stat tiles, icon-circle grids and pill filter chips.
 */

export type VisitorTone = 'primary' | 'success' | 'warning' | 'info' | 'danger' | 'neutral';

const TONE_BG: Record<VisitorTone, string> = {
  primary: 'bg-primary/10',
  success: 'bg-success-soft',
  warning: 'bg-warning-soft',
  info: 'bg-info-soft',
  danger: 'bg-danger-soft',
  neutral: 'bg-muted',
};

function useToneColor(tone: VisitorTone): string {
  const { colors } = useTheme();
  switch (tone) {
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'info':
      return colors.info;
    case 'danger':
      return colors.danger;
    case 'neutral':
      return colors.mutedForeground;
    default:
      return colors.primary;
  }
}

export interface VisitorPanelProps {
  title?: string;
  subtitle?: string;
  /** Optional element on the right of the panel title (link button, badge). */
  action?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

/** White section panel with its title inside. */
export function VisitorPanel({ title, subtitle, action, className, children }: VisitorPanelProps) {
  return (
    <View className={cn('rounded-3xl bg-card border border-border/60 p-4 shadow-sm', className)}>
      {title || action ? (
        <View className="mb-3 flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            {title ? (
              <Text accessibilityRole="header" numberOfLines={1} className="text-lg font-bold tracking-tight text-foreground">
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text numberOfLines={2} className="mt-0.5 text-xs font-medium text-muted-foreground">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export interface VisitorStatTileProps {
  label: string;
  value: string | number;
  iconName?: string;
  tone?: VisitorTone;
  caption?: string;
  onPress?: () => void;
  testID?: string;
}

/** Compact stat card: round tinted icon, big value, muted label. */
export function VisitorStatTile({ label, value, iconName, tone = 'primary', caption, onPress, testID }: VisitorStatTileProps) {
  const color = useToneColor(tone);
  const IconComp = iconName ? getLucideIcon(iconName) : null;
  const body = (
    <>
      <View className={cn('h-10 w-10 items-center justify-center rounded-full', TONE_BG[tone])}>
        {IconComp ? <IconComp size={20} color={color} /> : null}
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit className="mt-3 text-2xl font-extrabold tracking-tight text-foreground">
        {value}
      </Text>
      <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
        {label}
      </Text>
      {caption ? (
        <Text numberOfLines={1} className="mt-1 text-2xs font-semibold" style={{ color }}>
          {caption}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        testID={testID}
        className="min-h-[7.75rem] rounded-2xl bg-card border border-border/60 p-4 shadow-xs"
      >
        {body}
      </PressableScale>
    );
  }
  return (
    <View testID={testID} className="min-h-[7.75rem] rounded-2xl bg-card border border-border/60 p-4 shadow-xs">
      {body}
    </View>
  );
}

export interface VisitorIconAction {
  id: string;
  label: string;
  iconName: string;
  tone?: VisitorTone;
  badge?: string;
  onPress: () => void;
  onPressIn?: () => void;
  disabled?: boolean;
  testID?: string;
}

/** Grid of icon circles with a two-line label under each (no per-tile card). */
export function VisitorIconGrid({ items }: { items: VisitorIconAction[] }) {
  const { columns } = useResponsive();
  const count = columns({ compact: 3, phone: 4, phoneLandscape: 5, tablet: 5, tabletLandscape: 6 });
  const width = `${100 / count}%` as const;

  return (
    <View className="-mx-1 flex-row flex-wrap">
      {items.map((item, index) => (
        <Animated.View key={item.id} entering={enter.pop(Math.min(index, 8))} style={{ width }} className="px-1 py-2">
          <VisitorIconTile item={item} />
        </Animated.View>
      ))}
    </View>
  );
}

function VisitorIconTile({ item }: { item: VisitorIconAction }) {
  const tone = item.tone ?? 'primary';
  const color = useToneColor(tone);
  const IconComp = getLucideIcon(item.iconName);
  return (
    <PressableScale
      scaleTo={0.9}
      onPress={item.onPress}
      onPressIn={item.onPressIn}
      disabled={item.disabled}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ disabled: Boolean(item.disabled) }}
      testID={item.testID}
      className={cn('items-center gap-2', item.disabled && 'opacity-50')}
    >
      <View className={cn('h-14 w-14 items-center justify-center rounded-full', TONE_BG[tone])}>
        <IconComp size={24} color={color} />
        {item.badge ? (
          <View className="absolute -end-1 -top-1 min-w-[1.25rem] items-center rounded-full bg-destructive px-2 py-0.5">
            <Text className="text-micro font-bold text-destructive-foreground">{item.badge}</Text>
          </View>
        ) : null}
      </View>
      <Text numberOfLines={2} className="text-center text-xs font-semibold leading-tight text-foreground">
        {item.label}
      </Text>
    </PressableScale>
  );
}

export interface VisitorFilterChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  index?: number;
  accessibilityLabel?: string;
  testID?: string;
  icon?: React.ReactNode;
}

/** Pill filter chip: selected is brand orange with navy label. */
export function VisitorFilterChip({ label, selected, onPress, index = 0, accessibilityLabel, testID, icon }: VisitorFilterChipProps) {
  return (
    <Animated.View entering={enter.pop(Math.min(index, 8))}>
      <PressableScale
        onPress={onPress}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected }}
        testID={testID}
        className={cn(
          'min-h-9 flex-row items-center justify-center gap-2 rounded-full px-4',
          selected ? 'bg-primary' : 'bg-card shadow-xs',
        )}
      >
        {icon}
        <Text
          numberOfLines={1}
          className={cn('text-xs font-bold', selected ? 'text-primary-foreground' : 'text-muted-foreground')}
        >
          {label}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
