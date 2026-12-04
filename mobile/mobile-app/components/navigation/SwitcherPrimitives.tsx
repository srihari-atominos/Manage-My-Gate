import React from 'react';
import { Pressable, View } from 'react-native';
import { Check, ChevronRight, X, type LucideIcon } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/components/ui/icon';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';

/**
 * Presentational building blocks shared by the navigation overlays
 * (role / villa / organisation / assignment switchers, profile, notifications,
 * global navigation). Layout and styling only: no state, no navigation.
 */

/** Scrim + centred dialog card (max 480 wide). Render inside a transparent `Modal`. */
export function DialogSurface({ children, className }: { children: React.ReactNode; className?: string }) {
  const { colors } = useTheme();
  const { dialogMaxWidth } = useResponsive();
  return (
    <View className="flex-1 items-center justify-center p-4" style={{ backgroundColor: colors.overlay }}>
      <View
        className={cn('w-full gap-4 rounded-3xl bg-popover p-5 shadow-2xl', className)}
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
    <View className="flex-1 items-center justify-end" style={{ backgroundColor: colors.overlay }}>
      {backdrop}
      <View
        className={cn('w-full overflow-hidden rounded-t-3xl bg-popover shadow-2xl', className)}
        style={sheetMaxWidth ? { maxWidth: sheetMaxWidth } : undefined}
      >
        {children}
      </View>
    </View>
  );
}

/** Circular 44pt close button. */
export function CloseButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      className="h-touch w-touch shrink-0 items-center justify-center rounded-full bg-muted active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon as={X} size={18} className="text-foreground" />
    </Pressable>
  );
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
        size === 'lg' ? 'h-14 w-14 rounded-2xl' : 'h-10 w-10 rounded-xl',
        active ? 'bg-primary/10' : 'bg-muted'
      )}
    >
      <Icon
        as={icon}
        size={size === 'lg' ? 26 : 20}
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
    <View className="items-center gap-2.5">
      <IconTile icon={icon} size="lg" />
      <Text accessibilityRole="header" className="text-center text-lg font-bold tracking-tight text-foreground">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Quiet well listing label/value pairs. */
export function DetailWell({ children }: { children: React.ReactNode }) {
  return <View className="gap-2.5 rounded-2xl bg-muted p-4">{children}</View>;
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
}

/** List row for switchers and menus: 56pt target, tinted when selected. */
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
}: OptionRowProps) {
  return (
    <Pressable
      onPress={onPress}
      className={cn(
        'min-h-[56px] flex-row items-center gap-3 rounded-2xl px-3 py-2.5',
        selected ? 'bg-secondary' : 'active:bg-muted'
      )}
      accessibilityRole="button"
      accessibilityState={chevron ? undefined : { selected }}
      accessibilityLabel={accessibilityLabel}
    >
      {leading ?? (icon ? <IconTile icon={icon} active={selected || chevron} /> : null)}
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="min-w-0 shrink text-sm font-semibold text-foreground">
            {title}
          </Text>
          {titleAccessory}
        </View>
        {subtitle ? (
          <Text numberOfLines={2} className="text-2xs font-medium text-muted-foreground">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {chevron ? (
        <Icon as={ChevronRight} size={18} className="shrink-0 text-muted-foreground" />
      ) : selected ? (
        <Icon as={Check} size={20} className="shrink-0 text-primary" />
      ) : null}
    </Pressable>
  );
}

/** Uppercase overline above a group of rows. */
export function SectionOverline({ children }: { children: React.ReactNode }) {
  return (
    <Text className="px-1 text-micro font-bold uppercase tracking-widest text-muted-foreground">{children}</Text>
  );
}
