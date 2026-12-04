import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '../ui/text';
import FeatureIcon from '../ui/FeatureIcon';
import { cn } from '../../lib/utils';
import { PressableScale, enter } from '../../lib/theme/motion';
import { useTheme } from '../../lib/theme/useTheme';

export interface QuickActionCardProps {
  iconName: string;
  label: string;
  subtitle?: string;
  onPress: () => void;
  /** Solid orange icon circle: marks the first quick action. */
  featured?: boolean;
  /** Position in the grid; staggers the entrance. */
  index?: number;
}

/**
 * Home-screen quick action: an icon circle with its label underneath.
 * Tiles have no card of their own; they sit together in the Quick Actions panel
 * and pop in one after another.
 */
export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  iconName,
  label,
  subtitle,
  onPress,
  featured = false,
  index = 0,
}) => {
  const { colors } = useTheme();

  return (
    <Animated.View entering={enter.pop(index)} className="w-full">
      <PressableScale
        onPress={onPress}
        scaleTo={0.9}
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${label} ${subtitle}` : label}>
        <View className="w-full items-center gap-2 py-1.5">
          <View
            className={cn(
              'h-14 w-14 items-center justify-center rounded-full',
              featured ? 'bg-primary shadow-cta' : 'bg-primary/10'
            )}>
            <FeatureIcon
              iconName={iconName}
              color={featured ? colors.onPrimary : colors.primary}
              size={24}
              strokeWidth={2}
            />
          </View>
          <View className="min-h-[32px] w-full justify-start">
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              className="w-full text-center text-xs font-semibold leading-4 text-foreground">
              {label}
            </Text>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
};

export default React.memo(QuickActionCard);
