import { Text } from './text';
import { cn } from '../../lib/utils';
import { cva } from 'class-variance-authority';
import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import * as React from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useTranslation } from '../../src/utils/i18n';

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

const variantStyles: Record<string, { card: string; iconContainer: string; iconColor: string }> = {
  default: {
    card: 'bg-card border-border/70 shadow-2xs',
    iconContainer: 'bg-primary/10 border border-primary/20',
    iconColor: '#EA580C',
  },
  primary: {
    card: 'bg-primary/10 border-primary/25 shadow-2xs',
    iconContainer: 'bg-primary',
    iconColor: '#ffffff',
  },
  success: {
    card: 'bg-emerald-500/10 border-emerald-500/20 shadow-2xs',
    iconContainer: 'bg-emerald-500',
    iconColor: '#ffffff',
  },
  destructive: {
    card: 'bg-destructive/10 border-destructive/20 shadow-2xs',
    iconContainer: 'bg-destructive',
    iconColor: '#ffffff',
  },
  warning: {
    card: 'bg-amber-500/10 border-amber-500/20 shadow-2xs',
    iconContainer: 'bg-amber-500',
    iconColor: '#ffffff',
  },
  info: {
    card: 'bg-sky-500/10 border-sky-500/20 shadow-2xs',
    iconContainer: 'bg-sky-500',
    iconColor: '#ffffff',
  },
  secondary: {
    card: 'bg-secondary/60 border-border/70 shadow-2xs',
    iconContainer: 'bg-secondary',
    iconColor: '#64748b',
  },
  accent: {
    card: 'bg-purple-500/10 border-purple-500/20 shadow-2xs',
    iconContainer: 'bg-purple-500',
    iconColor: '#ffffff',
  },
  muted: {
    card: 'bg-muted/40 border-border/50 shadow-2xs',
    iconContainer: 'bg-muted',
    iconColor: '#94a3b8',
  },
};

const kpiCardVariants = cva(
  cn(
    'w-[150px] overflow-hidden rounded-2xl p-3 phone-md:p-3.5 border justify-between active:bg-secondary/70 shadow-2xs min-h-[118px] phone-md:min-h-[124px]',
    Platform.select({
      web: 'transition-all duration-200 hover:border-border cursor-pointer select-none',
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

    // Safe Dynamic Lucide icon lookup
    const IconComponent = React.useMemo(() => {
      if (!iconName) return null;
      return getLucideIcon(iconName);
    }, [iconName]);

    const activeStyle = variantStyles[variant] || variantStyles.default;
    const effectiveIconColor = iconColor || activeStyle.iconColor;

    return (
      <Pressable
        ref={ref}
        onPress={onPress}
        disabled={!onPress}
        className={cn(
          kpiCardVariants(),
          activeStyle.card,
          onPress && 'active:opacity-75',
          className
        )}
      >
        {/* Top Section: Icon Circle & Trend Indicator */}
        <View className="flex-row items-center justify-between gap-1.5 mb-1">
          {IconComponent ? (
            <View
              className={cn(
                'w-7 h-7 rounded-full items-center justify-center shrink-0',
                activeStyle.iconContainer
              )}
            >
              <IconComponent size={14} color={effectiveIconColor} />
            </View>
          ) : (
            <View />
          )}

          {trend ? (
            <View className="flex-row items-center justify-end gap-0.5 flex-1 min-w-0">
              {trend.direction === 'up' ? (
                <TrendingUp size={12} color="#16a34a" />
              ) : (
                <TrendingDown size={12} color="#dc2626" />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
                className={cn(
                  'text-micro font-semibold shrink text-end',
                  trend.direction === 'up'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {translateText(trend.value)}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Middle & Bottom Info Container */}
        <View className="justify-end min-h-[58px]">
          {/* Metric Value */}
          <Text
            className="text-base phone-md:text-lg font-bold text-foreground tracking-tight"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {value}
          </Text>

          {/* Metric Title (fitted cleanly on 1 line without breaking) */}
          <Text
            className="text-xs font-semibold text-muted-foreground mt-0.5 leading-snug"
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            style={Platform.OS === 'web' ? ({ wordBreak: 'keep-all' } as any) : undefined}
          >
            {translateText(title)}
          </Text>

          {/* Subtitle Line (fitted cleanly on 1 line without breaking) */}
          {subtitle ? (
            <Text
              className="text-[11px] phone-md:text-xs text-muted-foreground/80 mt-0.5 font-medium leading-normal"
              numberOfLines={2}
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
      </Pressable>
    );
  }
);

KPICard.displayName = 'KPICard';

const MemoizedKPICard = React.memo(KPICard);

export { MemoizedKPICard as KPICard, kpiCardVariants };
export default MemoizedKPICard;
