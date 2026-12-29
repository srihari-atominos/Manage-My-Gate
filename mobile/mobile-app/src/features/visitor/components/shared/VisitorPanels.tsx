import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { getLucideIcon } from '@/components/ui/iconRegistry';
import { StatStrip } from '@/components/ui/StatStrip';
import { cn } from '@/lib/utils';
import type { ThemePalette } from '@/lib/theme/tokens';
import { PressableScale, enter, useResponsive, useTheme } from '@/lib/theme';
import { ResidentFeatureCard } from '@/components/ui/ResidentFeatureCard';
import { RESIDENT_CARD, residentCardShadow } from '@/components/ui/residentCard';
import { useResidentLook } from '@/src/features/persona/residentLook';

/**
 * Presentation-only building blocks shared by the visitor & gate screens:
 * section panels, stat tiles, icon-circle grids and pill filter chips.
 */

export type VisitorTone = 'primary' | 'success' | 'warning' | 'info' | 'danger' | 'neutral';

function toneColor(tone: VisitorTone, colors: ThemePalette): string {
  switch (tone) {
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'info':
      return colors.info;
    case 'danger':
      return colors.danger;
    default:
      return colors.mutedForeground;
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

/**
 * A section, not a panel. It used to be an outlined white box, which produced
 * box-in-box wherever the rows inside were cards of their own. The header and
 * the content's own hairlines do the grouping now.
 */
export function VisitorPanel({ title, subtitle, action, className, children }: VisitorPanelProps) {
  return (
    <View className={cn('px-1', className)}>
      {title || action ? (
        <View className="mb-3 flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            {title ? (
              <Text accessibilityRole="header" numberOfLines={1} className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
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

/** The visitor screens' figures, on the shared card-free stat strip. The tone colours the caption. */
export function VisitorStatStrip({ items, className }: { items: VisitorStatTileProps[]; className?: string }) {
  const { colors } = useTheme();
  if (useResidentLook()) return <VisitorStatCards items={items} className={className} />;
  return (
    <StatStrip
      className={className}
      items={items.map(({ tone = 'primary', ...item }) => ({ ...item, captionColor: toneColor(tone, colors) }))}
    />
  );
}

/** The same figures as raised cards, for residents. */
function VisitorStatCards({ items, className }: { items: VisitorStatTileProps[]; className?: string }) {
  const { colors } = useTheme();
  return (
    <View className={cn('flex-row gap-3', className)}>
      {items.map((item) => {
        const StatIcon = item.iconName ? getLucideIcon(item.iconName) : null;
        const color = toneColor(item.tone ?? 'primary', colors);
        return (
          <PressableScale
            key={item.label}
            onPress={item.onPress}
            disabled={!item.onPress}
            testID={item.testID}
            accessibilityRole={item.onPress ? 'button' : undefined}
            accessibilityLabel={`${item.label}: ${item.value}`}
            style={{ flex: 1 }}
          >
            <View className={cn(RESIDENT_CARD, 'grow gap-1 p-3')} style={residentCardShadow}>
              <View className="flex-row items-center justify-between gap-1">
                <Text skipTranslate numberOfLines={1} className="text-2xl font-extrabold tracking-tight text-foreground">{item.value}</Text>
                {StatIcon ? <StatIcon size={20} color={color} strokeWidth={2.25} /> : null}
              </View>
              <Text numberOfLines={2} className="text-xs font-semibold leading-4 text-foreground">{item.label}</Text>
              {item.caption ? (
                <Text numberOfLines={1} className="text-2xs font-semibold" style={{ color }}>{item.caption}</Text>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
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
  const residentLook = useResidentLook();
  const count = columns({ compact: 3, phone: 4, phoneLandscape: 5, tablet: 5, tabletLandscape: 6 });
  const width = `${100 / count}%` as const;

  if (residentLook) {
    return (
      <View className="-mx-1 flex-row flex-wrap">
        {items.map((item) => (
          <View key={item.id} style={{ width }} className="px-1 py-1">
            <ResidentFeatureCard plain id={`visitor_${item.id}`} iconName={item.iconName} label={item.label} badge={item.badge} onPress={item.onPress} />
          </View>
        ))}
      </View>
    );
  }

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
  const { colors } = useTheme();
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
      <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
        <IconComp size={24} color={colors.primaryInk} />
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
          selected ? 'bg-chip shadow-md' : 'bg-card border border-border shadow-2xs',
        )}
      >
        {icon}
        <Text
          numberOfLines={1}
          className={cn('text-xs font-bold', selected ? 'text-chip-foreground' : 'text-muted-foreground')}
        >
          {label}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
