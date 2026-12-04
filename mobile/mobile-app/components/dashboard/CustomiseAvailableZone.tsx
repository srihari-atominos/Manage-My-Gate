import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { Star } from 'lucide-react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import FeatureIcon from '../ui/FeatureIcon';
import { ALL_AVAILABLE_FEATURES, AppFeatureItem } from '../../src/features/dashboard/dashboardCatalog';
import { useTranslation } from '../../src/utils/i18n';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';

export type AvailableFeatureCardItem = AppFeatureItem;

export interface CustomiseAvailableZoneProps {
  features: AvailableFeatureCardItem[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
}

interface AvailableFeatureCardProps {
  feature: AvailableFeatureCardItem;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  /** Cell width as a percentage of the grid (100 / columns). */
  widthPercent: number;
}

const AvailableFeatureCard: React.FC<AvailableFeatureCardProps> = React.memo(({
  feature,
  isSelected,
  onToggleSelect,
  widthPercent,
}) => {
  const { tFeatureName } = useTranslation();
  const { colors } = useTheme();
  const meta = ALL_AVAILABLE_FEATURES.find((item) => item.id === feature.id);
  const iconName = meta?.iconName || feature.iconName;

  const tapGesture = useMemo(
    () => Gesture.Tap().runOnJS(true).onEnd(() => onToggleSelect(feature.id)),
    [feature.id, onToggleSelect]
  );

  return (
    <View className="px-1.5 pb-3" style={{ width: `${widthPercent}%` }}>
      <GestureDetector gesture={tapGesture}>
        <View
          className="relative grow"
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`${meta?.name || feature.name}, ${isSelected ? 'Pinned quick action' : 'Add to quick actions'}`}
        >
          <View
            className={cn(
              'grow items-center rounded-2xl border bg-card px-1.5 pb-2.5 pt-3',
              isSelected ? 'border-primary shadow-xs' : 'border-border/60'
            )}
          >
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
              <FeatureIcon iconName={iconName} color={colors.primary} size={22} strokeWidth={2} />
            </View>
            <Text
              className={cn(
                'mt-2 min-h-[32px] w-full text-center text-2xs font-semibold',
                isSelected ? 'text-foreground' : 'text-muted-foreground'
              )}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {tFeatureName(feature.id, meta?.name || feature.name)}
            </Text>
          </View>

          {isSelected ? (
            <View className="absolute -right-1.5 -top-1.5 z-10 size-6 items-center justify-center rounded-full border-2 border-background bg-primary">
              <Star size={12} color={colors.onPrimary} fill={colors.onPrimary} />
            </View>
          ) : null}
        </View>
      </GestureDetector>
    </View>
  );
});

/** One selectable catalogue: starred tiles are the current first seven Quick Actions. */
export const CustomiseAvailableZone: React.FC<CustomiseAvailableZoneProps> = ({
  features,
  selectedIds,
  onToggleSelect,
}) => {
  const { columns, gutter } = useResponsive();
  const columnCount = columns({ compact: 3, phone: 4, tablet: 5, tabletLandscape: 5 });

  return (
    <View className="pb-2 pt-4" style={{ paddingHorizontal: gutter - 6 }}>
      <View className="flex-row flex-wrap">
        {features.map((feature) => (
          <AvailableFeatureCard
            key={feature.id}
            feature={feature}
            isSelected={selectedIds.includes(feature.id)}
            onToggleSelect={onToggleSelect}
            widthPercent={100 / columnCount}
          />
        ))}
      </View>
    </View>
  );
};

export default CustomiseAvailableZone;
