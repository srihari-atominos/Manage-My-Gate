import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Text } from '../ui/text';
import { Star } from 'lucide-react-native';
import { useResponsive } from '../../lib/theme/responsive';
import { PremiumIconTile } from '../ui/PremiumIconTile';
import { ALL_AVAILABLE_FEATURES, AppFeatureItem } from '../../src/features/dashboard/dashboardCatalog';
import { useTranslation } from '../../src/utils/i18n';
import { useTheme } from '../../lib/theme/useTheme';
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
}

const AvailableFeatureCard: React.FC<AvailableFeatureCardProps> = React.memo(({
  feature,
  isSelected,
  onToggleSelect,
}) => {
  const { colors } = useTheme();
  const { tFeatureName } = useTranslation();
  const meta = ALL_AVAILABLE_FEATURES.find((item) => item.id === feature.id);
  const iconName = meta?.iconName || feature.iconName;

  const tapGesture = useMemo(
    () => Gesture.Tap().runOnJS(true).onEnd(() => onToggleSelect(feature.id)),
    [feature.id, onToggleSelect]
  );

  return (
    <View className="w-1/4 px-1">
      <GestureDetector gesture={tapGesture}>
        <View
          className="items-center py-3"
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`${meta?.name || feature.name}, ${isSelected ? 'Pinned quick action' : 'Add to quick actions'}`}
        >
          <View>
            <PremiumIconTile iconName={iconName} color={meta?.colorIcon || '#FF8A24'} />
            {isSelected ? (
              <View className="absolute -right-1.5 -top-1.5 size-6 items-center justify-center rounded-full border-2 border-background bg-primary">
                <Star size={12} color={colors.onPrimary} fill={colors.onPrimary} />
              </View>
            ) : null}
          </View>
          <Text
            className="mt-2 min-h-[32px] w-full px-0.5 text-center text-xs font-semibold leading-4 text-foreground"
            numberOfLines={2}
          >
            {tFeatureName(feature.id, meta?.name || feature.name)}
          </Text>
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
  const { gutter } = useResponsive();

  return (
    <View className="pb-2 pt-4" style={{ paddingHorizontal: gutter - 6 }}>
      <View className="-mx-1 flex-row flex-wrap">
        {features.map((feature) => (
          <AvailableFeatureCard
            key={feature.id}
            feature={feature}
            isSelected={selectedIds.includes(feature.id)}
            onToggleSelect={onToggleSelect}
          />
        ))}
      </View>
    </View>
  );
};

export default CustomiseAvailableZone;
