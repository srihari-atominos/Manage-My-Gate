import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '@/components/ui/text';
import { ChevronRight, ArrowRight } from 'lucide-react-native';
import { getLucideIcon } from '@/components/ui/iconRegistry';
import { useTheme } from '@/lib/theme/useTheme';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  count?: number;
  icon?: string | React.ComponentType<any>;
  iconBgColor?: string;
  iconColor?: string;
  actionLabel?: string;
  onAction?: () => void;
  isExpanded?: boolean;
  className?: string;
  containerClassName?: string;
  variant?: 'identity' | 'simple' | 'card';
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  count,
  icon,
  iconBgColor,
  iconColor,
  actionLabel,
  onAction,
  isExpanded,
  className,
  containerClassName,
  variant = 'identity',
}) => {
  const { colors, isDark } = useTheme();
  const { translateText } = useTranslation();

  // Resolve dynamic icon component
  let IconComponent: React.ComponentType<any> | null = null;
  if (typeof icon === 'string') {
    IconComponent = getLucideIcon(icon) || null;
  } else if (icon) {
    IconComponent = icon;
  }

  // Supporting subtitle text logic
  let displaySubtitle = subtitle;
  if (!displaySubtitle && count !== undefined) {
    displaySubtitle = `${count} ${count === 1 ? 'feature' : 'features'}`;
  } else if (displaySubtitle && count !== undefined) {
    displaySubtitle = `${displaySubtitle} · ${count} ${count === 1 ? 'feature' : 'features'}`;
  }

  const localizedTitle = translateText(title);
  const localizedSubtitle = displaySubtitle ? translateText(displaySubtitle) : undefined;
  const localizedActionLabel = actionLabel ? translateText(actionLabel) : undefined;

  // Fallback simple header style if not identity or minimal invocation
  if (variant === 'simple' && !IconComponent && !displaySubtitle) {
    return (
      <View
        className={cn(
          'flex-row items-center justify-between gap-2 px-1 py-2',
          containerClassName || className
        )}
      >
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          className="min-w-0 flex-1 text-2xs font-bold uppercase tracking-wider text-muted-foreground"
        >
          {localizedTitle}
        </Text>
        {actionLabel && onAction && (
          <Pressable
            onPress={onAction}
            hitSlop={10}
            className="shrink-0 flex-row items-center gap-1 px-1.5 py-1 active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={localizedActionLabel}
          >
            <Text className="text-xs font-bold text-primary-ink">{localizedActionLabel}</Text>
            <ChevronRight size={14} color={colors.primaryInk} />
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View
      className={cn(
        'flex-row items-center justify-between gap-3 px-1 py-2.5',
        containerClassName || className
      )}
    >
      {/* Left Column: Icon Badge + Title + Subtitle */}
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        {IconComponent ? (
          <View
            className={cn(
              'h-10 w-10 shrink-0 items-center justify-center rounded-full',
              isDark
                ? 'bg-secondary'
                : iconBgColor || 'bg-primary/10'
            )}
          >
            <IconComponent
              size={18}
              color={iconColor || colors.primary}
              strokeWidth={2.2}
            />
          </View>
        ) : null}

        <View className="min-w-0 flex-1 justify-center">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            minimumFontScale={0.65}
            className="text-lg font-bold tracking-tight text-foreground"
          >
            {localizedTitle}
          </Text>

          {displaySubtitle ? (
            <Text
              numberOfLines={1}
              minimumFontScale={0.65}
              className="mt-0.5 text-xs font-medium text-muted-foreground"
            >
              {localizedSubtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Right Action CTA Button (e.g. View all → / Show less) */}
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          hitSlop={{ top: 4, bottom: 4 }}
          className="min-h-9 shrink-0 flex-row items-center gap-1.5 rounded-full bg-secondary px-3.5 py-1 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel={localizedActionLabel}
        >
          <Text numberOfLines={1} minimumFontScale={0.85} className="text-xs font-bold text-secondary-foreground">
            {localizedActionLabel}
          </Text>
          {isExpanded !== undefined ? (
            <ChevronRight
              size={14}
              color={colors.secondaryForeground}
              strokeWidth={2.4}
              style={{
                transform: [{ rotate: isExpanded ? '90deg' : '0deg' }],
              }}
            />
          ) : (
            <ArrowRight size={14} color={colors.secondaryForeground} strokeWidth={2.4} />
          )}
        </Pressable>
      )}
    </View>
  );
};

export default SectionHeader;
