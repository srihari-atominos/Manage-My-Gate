import { Text } from './text';
import { cn } from '../../lib/utils';
import { cva } from 'class-variance-authority';
import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import * as React from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { PressableScale } from '../../lib/theme/motion';
import { elevation, type ThemePalette } from '../../lib/theme/tokens';

export interface KPICardProps {
  title: string;
  value: string | number;
  variant?: 'default' | 'primary' | 'secondary' | 'accent' | 'muted' | 'success' | 'info' | 'warning' | 'destructive';
  iconName?: string;
  iconColor?: string;
  bgColor?: string;
  /**
   * `direction` points the arrow; `tone` colours the chip. They are separate
   * because a falling number is often the good news ("0 open tickets —
   * All Clear"), and tying the colour to the arrow painted that red.
   */
  trend?: { direction: 'up' | 'down'; tone?: 'positive' | 'negative'; value: string };
  subtitle?: string;
  onPress?: () => void;
  className?: string;
  /** Compact density for 3-column phone rows so icon, trend pill, value, and label fit without clipping. */
  compact?: boolean;
}

type KPIVariant = NonNullable<KPICardProps['variant']>;

/** Every variant shares the card surface; the variant only tints the icon tile. */
const iconTileClass: Record<KPIVariant, string> = {
  default: 'bg-primary/10',
  primary: 'bg-primary',
  success: 'bg-success-soft',
  destructive: 'bg-danger-soft',
  warning: 'bg-warning-soft',
  info: 'bg-info-soft',
  secondary: 'bg-secondary',
  accent: 'bg-card-ink',
  muted: 'bg-muted',
};

const iconTone = (variant: KPIVariant, colors: ThemePalette): string => {
  switch (variant) {
    case 'primary':
      return colors.onPrimary;
    case 'success':
      return colors.success;
    case 'destructive':
      return colors.danger;
    case 'warning':
      return colors.warning;
    case 'info':
      return colors.info;
    case 'secondary':
      return colors.secondaryForeground;
    case 'accent':
      return colors.onCardInk;
    case 'muted':
      return colors.mutedForeground;
    default:
      return colors.primary;
  }
};

const kpiCardVariants = cva(
  cn(
    // A sunken well, not a raised card. On a pure-white canvas a hairline box
    // reads as a form field; a faint recess reads as a stat and needs no outline.
    'min-h-[7.75rem] w-[9.375rem] justify-between rounded-3xl bg-sunken p-4',
    Platform.select({
      web: 'cursor-pointer select-none transition-all duration-200',
    })
  ),
  {
    variants: {
      variant: {
        default: '',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

const KPICard = React.forwardRef<React.ComponentRef<typeof View>, KPICardProps>(
  (
    {
      title,
      value,
      variant = 'default',
      iconName,
      iconColor,
      bgColor,
      trend,
      subtitle,
      onPress,
      className,
      compact = false,
    },
    ref
  ) => {
    const { translateText } = useTranslation();
    const { colors } = useTheme();

    // Safe Dynamic Lucide icon lookup
    const IconComponent = React.useMemo(() => {
      if (!iconName) return null;
      return getLucideIcon(iconName);
    }, [iconName]);

    const activeVariant: KPIVariant = variant in iconTileClass ? variant : 'default';
    const effectiveIconColor = iconColor || iconTone(activeVariant, colors);
    const translatedTitle = translateText(title);
    const trendPositive = trend ? (trend.tone ? trend.tone === 'positive' : trend.direction === 'up') : true;

    return (
      <PressableScale
        ref={ref as any}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${translatedTitle}: ${value}`}
        className={cn(
          kpiCardVariants(),
          compact && 'min-h-[7.25rem] w-full min-w-0 rounded-2xl px-2.5 py-3',
          className
        )}
        style={[elevation.raised, { backgroundColor: colors.card }]}
      >
        {/* Top Section: Icon tile & Trend Indicator */}
        <View
          className={cn(
            'mb-2',
            compact ? 'flex-col items-start gap-1.5' : 'flex-row items-center justify-between'
          )}
        >
          {IconComponent ? (
            <View
              className={cn(
                'items-center justify-center',
                compact ? 'h-8 w-8 rounded-full' : 'h-12 w-12 rounded-full',
                iconTileClass[activeVariant]
              )}
            >
              <IconComponent
                size={compact ? 16 : 21}
                color={effectiveIconColor}
                strokeWidth={2.25}
              />
            </View>
          ) : (
            <View />
          )}

          {trend ? (
            <View
              className={cn(
                'max-w-full flex-row items-center rounded-full',
                compact ? 'gap-0.5 px-1.5 py-0.5' : 'gap-1 px-2 py-0.5',
                trendPositive ? 'bg-success-soft' : 'bg-danger-soft'
              )}
            >
              {trend.direction === 'up' ? (
                <TrendingUp size={compact ? 10 : 12} color={trendPositive ? colors.success : colors.danger} />
              ) : (
                <TrendingDown size={compact ? 10 : 12} color={trendPositive ? colors.success : colors.danger} />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.68}
                className={cn(
                  'shrink font-semibold',
                  compact ? 'text-micro' : 'text-2xs',
                  trendPositive ? 'text-success' : 'text-danger'
                )}
              >
                {translateText(trend.value)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Middle & Bottom Info Container */}
        <View className={cn('justify-end', compact ? 'min-h-[2.75rem]' : 'min-h-[3.625rem]')}>
          <Text
            className={cn(
              'font-extrabold tracking-tight text-foreground',
              compact ? 'text-xl' : 'text-3xl'
            )}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {value}
          </Text>

          <Text
            className={cn(
              'mt-0.5 font-medium text-muted-foreground',
              compact ? 'text-2xs' : 'text-xs'
            )}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as any) : undefined}
          >
            {translatedTitle}
          </Text>

          {subtitle ? (
            <Text
              className="mt-0.5 text-2xs font-medium text-muted-foreground"
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as any) : undefined}
            >
              {translateText(subtitle)}
            </Text>
          ) : compact ? null : (
            <View className="h-3" />
          )}
        </View>
      </PressableScale>
    );
  }
);

KPICard.displayName = 'KPICard';

const MemoizedKPICard = React.memo(KPICard);

export { MemoizedKPICard as KPICard, kpiCardVariants };
export default MemoizedKPICard;
