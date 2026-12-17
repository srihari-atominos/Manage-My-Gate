import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from '@/src/utils/safeRouter';
import { Circle } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { Text } from './text';
import { cn } from '../../lib/utils';
import i18n from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { PressableScale, enter } from '../../lib/theme/motion';
import { elevation } from '../../lib/theme/tokens';

// Badge text must use the foreground of its own background. Always using
// text-primary-foreground (navy ink) left counts invisible on bg-navy badges.
const BADGE_TEXT_CLASS: Record<string, string> = {
  'bg-primary': 'text-primary-foreground',
  'bg-navy': 'text-navy-foreground',
  'bg-destructive': 'text-destructive-foreground',
};
const badgeTextClass = (badgeColor?: string): string =>
  BADGE_TEXT_CLASS[badgeColor || 'bg-primary'] ?? 'text-white';

export interface ActionGridItem {
  id: string;
  name: string;
  route?: string;
  onPress?: () => void;
  iconName?: string;
  icon?: React.ReactNode;
  colorBg?: string; // e.g., 'bg-primary/10' or 'bg-teal-500/10'
  colorIcon?: string; // e.g., '#14b8a6' or theme token
  badge?: string | number;
  badgeColor?: string; // e.g., 'bg-primary' or 'bg-teal-500'
  disabled?: boolean;
}

export interface ActionGridProps {
  title?: string;
  items: ActionGridItem[];
  searchQuery?: string;
  className?: string;
  headerRight?: React.ReactNode;
}

export function ActionGrid({
  title,
  items = [],
  searchQuery = '',
  className,
  headerRight,
}: ActionGridProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const responsive = useResponsive();
  const columns = responsive.columns({ compact: 3, phone: 4, phoneLandscape: 6, tablet: 6, tabletLandscape: 8 });
  const cellWidth = `${100 / columns}%` as const;

  const filteredItems = React.useMemo(() => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const translated = i18n.t(item.id, item.name) || i18n.translateText(item.name);
      return (
        item.name.toLowerCase().includes(query) ||
        translated.toLowerCase().includes(query)
      );
    });
  }, [items, searchQuery]);

  return (
    <View className={cn('mb-6 rounded-3xl bg-card border border-border/40 p-4', className)} style={[elevation.raised, { backgroundColor: colors.card }]}>
      {/* Optional Title Header, inside the panel */}
      {title ? (
        <View className="mb-4 flex-row items-center justify-between gap-3">
          <Text
            className="min-w-0 flex-1 text-lg font-bold tracking-tight text-foreground"
            numberOfLines={1}
            accessibilityRole="header"
          >
            {i18n.translateText(title)}
          </Text>
          {headerRight}
        </View>
      ) : null}

      {/* Icon grid: 3 columns on small phones, 4 on phones, more on tablets */}
      {filteredItems.length > 0 ? (
        <View className="flex-row flex-wrap justify-start" style={{ rowGap: 16 }}>
          {filteredItems.map((item, index) => {
            const IconComp = item.iconName ? getLucideIcon(item.iconName) : Circle;

            const handlePress = () => {
              if (item.disabled) return;
              if (item.onPress) {
                item.onPress();
              } else if (item.route) {
                router.push(item.route as any);
              }
            };

            const displayName = i18n.t(item.id, item.name) || i18n.translateText(item.name);

            return (
              <Animated.View
                key={item.id}
                entering={index <= 8 ? enter.pop(index) : undefined}
                style={{ width: cellWidth, paddingHorizontal: 1 }}
              >
                <PressableScale
                  scaleTo={0.9}
                  onPress={handlePress}
                  onPressIn={() => {
                    if (item.route && !item.disabled) router.prefetch(item.route as any);
                  }}
                  disabled={item.disabled}
                  accessibilityRole="button"
                  accessibilityLabel={displayName}
                  accessibilityState={{ disabled: Boolean(item.disabled) }}
                  className={cn('w-full items-center', item.disabled && 'opacity-50')}
                >
                  {/* Icon circle */}
                  <View
                    className={cn(
                      'relative mb-2 h-14 w-14 items-center justify-center rounded-2xl border border-border/30',
                      item.colorBg || 'bg-primary/10'
                    )}
                  >
                    {item.icon ? (
                      item.icon
                    ) : (
                      <IconComp
                        size={24}
                        color={item.colorIcon || colors.primary}
                        strokeWidth={2.25}
                      />
                    )}

                    {/* Optional Badge Indicator */}
                    {item.badge ? (
                      <View
                        className={cn(
                          'absolute -end-1.5 -top-1 z-10 min-w-[1.25rem] items-center rounded-full border-2 border-card px-2 py-0.5',
                          item.badgeColor || 'bg-primary'
                        )}
                      >
                        <Text
                          className={cn(
                            'text-micro font-bold',
                            badgeTextClass(item.badgeColor)
                          )}
                        >
                          {item.badge}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    className="w-full text-center text-xs font-semibold leading-4 tracking-tight text-foreground"
                  >
                    {displayName}
                  </Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
      ) : (
        <View className="items-center rounded-2xl bg-muted p-4">
          <Text className="text-center text-xs font-medium text-muted-foreground">
            {i18n.t('no_matching_features', `No matching features found for "${searchQuery}"`)}
          </Text>
        </View>
      )}
    </View>
  );
}

export default ActionGrid;
