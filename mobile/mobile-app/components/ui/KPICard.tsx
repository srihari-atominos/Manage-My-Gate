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
  trend?: { direction: 'up' | 'down'; value: string };
  subtitle?: string;
  onPress?: () => void;
  className?: string;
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
  accent: 'bg-navy',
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
      return colors.onNavy;
    case 'muted':
      return colors.mutedForeground;
    default:
      return colors.primary;
  }
};

const kpiCardVariants = cva(
  cn(
    'min-h-[7.75rem] w-[9.375rem] justify-between rounded-3xl bg-card border border-border/40 p-4',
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

    return (
      <PressableScale
        ref={ref as any}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${translatedTitle}: ${value}`}
        className={cn(kpiCardVariants(), className)}
        style={[elevation.raised, { backgroundColor: colors.card }]}
      >
        {/* Top Section: Icon tile & Trend Indicator */}
        <View className="mb-2 flex-row items-center justify-between">
          {IconComponent ? (
            <View
              className={cn(
                'h-11 w-11 items-center justify-center rounded-2xl',
                iconTileClass[activeVariant]
              )}
            >
              <IconComponent size={20} color={effectiveIconColor} strokeWidth={2.25} />
            </View>
          ) : (
            <View />
          )}

          {trend ? (
            <View
              className={cn(
                'flex-row items-center gap-1 rounded-full px-2 py-0.5',
                trend.direction === 'up' ? 'bg-success-soft' : 'bg-danger-soft'
              )}
            >
              {trend.direction === 'up' ? (
                <TrendingUp size={12} color={colors.success} />
              ) : (
                <TrendingDown size={12} color={colors.danger} />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                className={cn(
                  'text-2xs font-semibold',
                  trend.direction === 'up' ? 'text-success' : 'text-danger'
                )}
              >
                {translateText(trend.value)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Middle & Bottom Info Container */}
        <View className="min-h-[3.625rem] justify-end">
          <Text
            className="text-2xl font-extrabold tracking-tight text-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {value}
          </Text>

          <Text
            className="mt-0.5 text-xs font-medium text-muted-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as any) : undefined}
          >
            {translatedTitle}
          </Text>

          {subtitle ? (
            <Text
              className="mt-0.5 text-2xs font-medium text-muted-foreground"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as any) : undefined}
            >
              {translateText(subtitle)}
            </Text>
          ) : (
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
