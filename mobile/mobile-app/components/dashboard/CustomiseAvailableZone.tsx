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
}

const AvailableFeatureCard: React.FC<AvailableFeatureCardProps> = React.memo(({
  feature,
  isSelected,
  onToggleSelect,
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
    <View className="w-full">
      <GestureDetector gesture={tapGesture}>
        <View
          className="flex-row items-center gap-3 border-b border-border/60 py-3"
          accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`${meta?.name || feature.name}, ${isSelected ? 'Pinned quick action' : 'Add to quick actions'}`}
        >
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
            <FeatureIcon iconName={iconName} color={colors.primary} size={22} strokeWidth={2} />
          </View>
          <Text className="min-w-0 flex-1 text-sm font-semibold text-foreground" numberOfLines={1}>
            {tFeatureName(feature.id, meta?.name || feature.name)}
          </Text>
          <View
            className={cn(
              'h-7 w-7 items-center justify-center rounded-full',
              isSelected ? 'bg-primary' : 'border border-border'
            )}
          >
            {isSelected ? <Star size={13} color={colors.onPrimary} fill={colors.onPrimary} /> : null}
          </View>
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
      <View>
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
