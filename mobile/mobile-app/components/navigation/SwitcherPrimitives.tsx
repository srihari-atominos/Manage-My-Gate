import React from 'react';
import { View } from 'react-native';
import { KeyboardAvoidingContainer } from '@/components/layout/KeyboardAvoidingContainer';
import Animated from 'react-native-reanimated';
import { Check, ChevronRight, X, type LucideIcon } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { enter, PressableScale } from '../../lib/theme/motion';

/**
 * Presentational building blocks shared by the navigation overlays
 * (role / villa / organisation / assignment switchers, profile, notifications,
 * global navigation). Layout and styling only: no state, no navigation.
 *
 * Language: a soft canvas surface (`bg-background`, rounded-3xl) holding white
 * panels; rows live inside one panel with round icons and hairline dividers.
 */

/** Rows after this index appear without a staggered entrance. */
const MAX_STAGGERED_ROWS = 8;

/** Scrim + centred dialog card (max 480 wide). Render inside a transparent `Modal`. */
export function DialogSurface({ children, className }: { children: React.ReactNode; className?: string }) {
  const { colors } = useTheme();
  const { dialogMaxWidth } = useResponsive();
  return (
    <View className="flex-1 items-center justify-center p-4" style={{ backgroundColor: colors.overlay }}>
      <View
        className={cn('w-full gap-4 rounded-3xl bg-background p-5 shadow-2xl', className)}
        style={{ maxWidth: dialogMaxWidth }}
      >
        {children}
      </View>
    </View>
  );
}

/** Scrim + bottom sheet (max 640 wide, centred on tablets). Render inside a transparent `Modal`. */
export function SheetSurface({
  children,
  className,
  backdrop,
}: {
  children: React.ReactNode;
  className?: string;
  /** Optional element rendered behind the sheet (e.g. a dismiss area). */
  backdrop?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const { sheetMaxWidth } = useResponsive();
  return (
    <KeyboardAvoidingContainer className="flex-1 items-center justify-end" style={{ backgroundColor: colors.overlay }}>
      {backdrop}
      <View
        className={cn('w-full overflow-hidden rounded-t-3xl bg-background shadow-2xl', className)}
        style={sheetMaxWidth ? { maxWidth: sheetMaxWidth } : undefined}
      >
        <GrabHandle />
        {children}
      </View>
    </KeyboardAvoidingContainer>
  );
}

/** Grab handle shown at the top of bottom sheets. */
export function GrabHandle() {
  return (
    <View className="items-center pb-1 pt-3">
      <View className="h-1.5 w-10 rounded-full bg-border" />
    </View>
  );
}

/** Circular 44pt close button. */
export function CloseButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={label}>
      <View className="h-touch w-touch shrink-0 items-center justify-center rounded-full bg-card shadow-xs">
        <Icon as={X} size={18} className="text-foreground" />
      </View>
    </PressableScale>
  );
}

/** White panel that groups rows or content on the canvas surface. */
export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <View className={cn('overflow-hidden rounded-2xl bg-card border border-border/60 shadow-xs', className)}>{children}</View>;
}

/** Leading icon tile used in headers and rows. */
export function IconTile({
  icon,
  active = true,
  size = 'md',
}: {
  icon: LucideIcon;
  active?: boolean;
  size?: 'md' | 'lg';
}) {
  return (
    <View
      className={cn(
        'shrink-0 items-center justify-center',
        size === 'lg' ? 'h-16 w-16 rounded-full' : 'h-11 w-11 rounded-full',
        active ? 'bg-primary/10' : 'bg-muted'
      )}
    >
      <Icon
        as={icon}
        size={size === 'lg' ? 28 : 20}
        className={active ? 'text-primary' : 'text-muted-foreground'}
      />
    </View>
  );
}

/** Overlay header: icon tile, title (+ optional subtitle) and close button. */
export function OverlayHeader({
  icon,
  title,
  subtitle,
  onClose,
  closeLabel,
  trailing,
}: {
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeLabel: string;
  trailing?: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center gap-3">
      {icon ? <IconTile icon={icon} /> : null}
      <View className="min-w-0 flex-1">
        <Text accessibilityRole="header" numberOfLines={2} className="text-lg font-bold tracking-tight text-foreground">
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      <CloseButton onPress={onClose} label={closeLabel} />
    </View>
  );
}

/** Centred icon + title + message block for inline confirmations. */
export function ConfirmHero({
  icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <View className="items-center gap-3">
      <Animated.View entering={enter.pop(0)}>
        <IconTile icon={icon} size="lg" />
      </Animated.View>
      <Text accessibilityRole="header" className="text-center text-lg font-bold tracking-tight text-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Quiet well listing label/value pairs. */
export function DetailWell({ children }: { children: React.ReactNode }) {
  return <Panel className="gap-3 p-4">{children}</Panel>;
}

export function DetailRow({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
      <Text
        numberOfLines={1}
        className={cn('min-w-0 shrink text-right text-sm text-foreground', strong ? 'font-bold' : 'font-semibold')}
      >
        {value}
      </Text>
    </View>
  );
}

export interface OptionRowProps {
  icon?: LucideIcon;
  /** Custom leading element; replaces the icon tile. */
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Selected rows get the warm tint and an orange check. */
  selected?: boolean;
  /** Navigation rows show a chevron instead of a check. */
  chevron?: boolean;
  /** Small element after the title (e.g. a badge). */
  titleAccessory?: React.ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Position in the list: staggers the entrance of the first rows. */
  index?: number;
  /** Hairline under the row. Pass false for the last row of a panel. */
  divider?: boolean;
}

/** List row for switchers and menus (place inside a `Panel`): 60pt target, tinted when selected. */
export function OptionRow({
  icon,
  leading,
  title,
  subtitle,
  selected = false,
  chevron = false,
  titleAccessory,
  onPress,
  accessibilityLabel,
  index,
  divider = true,
}: OptionRowProps) {
  const row = (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityState={chevron ? undefined : { selected }}
      accessibilityLabel={accessibilityLabel}
    >
      <View
        className={cn(
          'min-h-[3.75rem] flex-row items-center gap-3 px-4 py-3',
          selected && 'bg-secondary',
          divider && 'border-b border-border/60'
        )}
      >
        {leading ?? (icon ? <IconTile icon={icon} active={selected || chevron} /> : null)}
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Text numberOfLines={1} className="min-w-0 shrink text-sm font-bold text-foreground">
              {title}
            </Text>
            {titleAccessory}
          </View>
          {subtitle ? (
            <Text numberOfLines={2} className="text-xs font-medium text-muted-foreground">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {chevron ? (
          <Icon as={ChevronRight} size={18} className="shrink-0 text-muted-foreground" />
        ) : selected ? (
          <View className="h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
            <Icon as={Check} size={14} className="text-primary-foreground" />
          </View>
        ) : null}
      </View>
    </PressableScale>
  );

  if (index === undefined || index > MAX_STAGGERED_ROWS) return row;
  return <Animated.View entering={enter.rise(index)}>{row}</Animated.View>;
}

/** Uppercase overline above a group of rows. */
export function SectionOverline({ children }: { children: React.ReactNode }) {
  return (
    <Text className="px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">{children}</Text>
  );
}
