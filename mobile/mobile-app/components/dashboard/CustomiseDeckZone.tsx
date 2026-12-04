import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from '../ui/text';
import { Plus, ArrowDown, Star } from 'lucide-react-native';
import { Icon } from '../ui/icon';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import FeatureIcon from '../ui/FeatureIcon';
import { ALL_AVAILABLE_FEATURES } from '../../src/features/dashboard/dashboardCatalog';
import { useTranslation } from '../../src/utils/i18n';

export interface DeckItem {
  id: string;
  name: string;
  iconName: string;
  colorBg: string;
  colorIcon: string;
}

export interface CustomiseDeckZoneProps {
  activeItems: DeckItem[];
  maxCapacity?: number;
  onRemoveItem: (id: string) => void;
  onReorderItem?: (fromIndex: number, toIndex: number) => void;
  isDropTargetActive?: boolean;
  embedded?: boolean;
}

export const CustomiseDeckZone: React.FC<CustomiseDeckZoneProps> = ({
  activeItems,
  maxCapacity = 7,
  onRemoveItem,
  onReorderItem,
  isDropTargetActive = false,
  embedded = false,
}) => {
  const { t, tFeatureName } = useTranslation();
  const { colors } = useTheme();
  const emptySlotsCount = Math.max(0, maxCapacity - activeItems.length);

  return (
    <View
      className={cn(
        'px-3.5 pb-3.5 pt-3',
        isDropTargetActive ? 'bg-primary/10' : embedded ? '' : 'border-b border-border/60 bg-muted'
      )}
    >
      <View className="mb-2.5 flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
          <Text numberOfLines={1} className="shrink text-micro font-bold uppercase tracking-widest text-foreground">
            {t('active_quick_actions_deck', 'Quick Actions')}
          </Text>
          <View className="size-5 items-center justify-center rounded-full bg-primary">
            <Star size={10} color={colors.onPrimary} fill={colors.onPrimary} />
          </View>
          {isDropTargetActive ? (
            <View className="flex-row items-center gap-1 rounded-full bg-primary px-2 py-0.5">
              <ArrowDown size={10} color={colors.onPrimary} />
              <Text className="text-micro font-bold uppercase text-primary-foreground">{t('drop_here', 'Drop Here')}</Text>
            </View>
          ) : null}
        </View>
        <Text className="shrink-0 text-2xs font-medium text-muted-foreground">
          {activeItems.length}/{maxCapacity} {t('selected', 'Selected')}
        </Text>
      </View>

      {/* Fixed-height cards keep the two-row, four-column action deck aligned. */}
      <View className="-mx-1 flex-row flex-wrap gap-y-2.5">
        {activeItems.map((item) => {
          const meta = ALL_AVAILABLE_FEATURES.find((f) => f.id === item.id);
          const iconName = meta?.iconName || item.iconName;

          return (
            <View key={item.id} className="w-1/4 px-1">
              <View className="relative items-center">
                <View className="h-20 w-full items-center justify-center rounded-2xl border border-border/60 bg-card shadow-xs">
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <FeatureIcon iconName={iconName} color={colors.primary} size={22} strokeWidth={2} />
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => onRemoveItem(item.id)}
                  activeOpacity={0.7}
                  hitSlop={10}
                  className="absolute -right-1.5 -top-1.5 size-6 items-center justify-center rounded-full border-2 border-background bg-primary"
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.name} from quick actions`}
                >
                  <Star size={12} color={colors.onPrimary} fill={colors.onPrimary} />
                </TouchableOpacity>

                <Text
                  className="mt-2 min-h-[32px] px-0.5 text-center text-2xs font-semibold text-foreground"
                  numberOfLines={2}
                >
                  {tFeatureName(item.id, meta?.name || item.name)}
                </Text>
              </View>
            </View>
          );
        })}

        {/* Empty Slots with Dashed Borders */}
        {Array.from({ length: emptySlotsCount }).map((_, index) => (
          <View key={`empty_${index}`} className="w-1/4 px-1">
            <View
              className={cn(
                'h-20 w-full items-center justify-center rounded-2xl border border-dashed p-2',
                isDropTargetActive ? 'border-primary bg-primary/10' : 'border-border bg-card'
              )}
            >
              <Icon as={Plus} size={16} className={isDropTargetActive ? 'text-primary' : 'text-muted-foreground'} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                className={cn(
                  'mt-1 text-2xs',
                  isDropTargetActive ? 'font-bold text-primary-ink' : 'font-medium text-muted-foreground'
                )}
              >
                {isDropTargetActive ? 'Drop Here' : t('empty_slot', 'Empty Slot')}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

export default CustomiseDeckZone;
