import React from 'react';
import { View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Circle } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { Text } from './text';
import { cn } from '../../lib/utils';
import i18n from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';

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
  const columns = responsive.columns({ phone: 3, phoneLandscape: 5, tablet: 4, tabletLandscape: 6 });
  const cellGap = responsive.gridGap;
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
    <View className={cn('mb-6', className)}>
      {/* Optional Title Header */}
      {title ? (
        <View className="mb-3 mt-1 flex-row items-center justify-between">
          <Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">
            {i18n.translateText(title)}
          </Text>
          {headerRight}
        </View>
      ) : null}

      {/* Wrap grid: 3 columns on phones, more on tablets */}
      {filteredItems.length > 0 ? (
        <View className="flex-row flex-wrap justify-start" style={{ margin: -cellGap / 2 }}>
          {filteredItems.map((item) => {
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
              <View key={item.id} style={{ width: cellWidth, padding: cellGap / 2 }}>
                <Pressable
                  onPress={handlePress}
                  onPressIn={() => {
                    if (item.route && !item.disabled) router.prefetch(item.route as any);
                  }}
                  disabled={item.disabled}
                  accessibilityRole="button"
                  accessibilityLabel={displayName}
                  accessibilityState={{ disabled: Boolean(item.disabled) }}
                  className={cn(
                    'relative min-h-[100px] w-full items-center justify-center rounded-2xl border border-border/60 bg-card px-1.5 py-3 shadow-xs active:bg-muted',
                    item.disabled && 'opacity-50'
                  )}
                >
                  {/* Optional Badge Indicator */}
                  {item.badge ? (
                    <View
                      className={cn(
                        'absolute -end-1.5 -top-1.5 z-10 min-w-[20px] items-center rounded-full px-1.5 py-0.5',
                        item.badgeColor || 'bg-primary'
                      )}
                    >
                      <Text
                        className={cn(
                          'text-micro font-bold',
                          item.badgeColor ? 'text-white' : 'text-primary-foreground'
                        )}
                      >
                        {item.badge}
                      </Text>
                    </View>
                  ) : null}

                  {/* Icon tile */}
                  <View
                    className={cn(
                      'mb-2 h-11 w-11 items-center justify-center rounded-xl',
                      item.colorBg || 'bg-primary/10'
                    )}
                  >
                    {item.icon ? (
                      item.icon
                    ) : (
                      <IconComp
                        size={20}
                        color={item.colorIcon || colors.primary}
                        strokeWidth={2.2}
                      />
                    )}
                  </View>

                  <Text
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    className="w-full text-center text-2xs font-semibold text-foreground"
                  >
                    {displayName}
                  </Text>
                </Pressable>
              </View>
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
