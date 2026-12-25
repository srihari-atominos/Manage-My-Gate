import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from '../ui/text';
import { PremiumIconTile } from '../ui/PremiumIconTile';
import { cn } from '../../lib/utils';
import { PressableScale, enter } from '../../lib/theme/motion';
import { useTheme } from '../../lib/theme/useTheme';
import { uiScale } from '../../src/utils/uiScale';

/** iPad: each quick action is its own large card with a bigger icon. */
const isPad = uiScale > 1;
const PAD_ICON_TILE = 72;

export interface QuickActionCardProps {
  iconName: string;
  /** Catalog hex color for the icon tile gradient. */
  color?: string;
  label: string;
  subtitle?: string;
  onPress: () => void;
  /** Solid orange icon circle: marks the first quick action. */
  featured?: boolean;
  /** 'large' is the tile used for the two lead actions; 'compact' is the grid item. */
  size?: 'compact' | 'large';
  /** Background tint for the large tile, e.g. 'bg-primary/10'. */
  tint?: string;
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
  color = '#FF8A24',
  label,
  subtitle,
  onPress,
  featured = false,
  index = 0,
  size = 'compact',
  tint,
}) => {
  const { colors } = useTheme();

  if (size === 'large') {
    return (
      <Animated.View entering={enter.pop(index)} className="min-w-0 flex-1">
        <PressableScale
          onPress={onPress}
          scaleTo={0.95}
          accessibilityRole="button"
          accessibilityLabel={subtitle ? `${label} ${subtitle}` : label}>
          {/* The lead action is an ink panel: the darkest thing in the grid,
              so the eye lands on it before anything else. */}
          <View
            className={cn('items-start justify-between rounded-3xl px-4 py-4', tint || 'bg-card-ink shadow-ink')}
            style={{ minHeight: 140 }}>
            <PremiumIconTile iconName={iconName} color={color} variant="orange" />
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              className="w-full text-left text-base font-bold leading-5 text-card-ink-foreground mt-auto pt-3">
              {label}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} className="w-full text-left text-2xs font-medium text-white/60">
                {subtitle}
              </Text>
            ) : null}
          </View>
        </PressableScale>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={enter.pop(index)} className="w-full">
      <PressableScale
        onPress={onPress}
        scaleTo={0.9}
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${label} ${subtitle}` : label}>
        <View
          className={cn(
            'w-full items-center gap-1 px-0.5 py-2',
            isPad && 'gap-3 rounded-3xl border border-border bg-card px-3 py-5 shadow-sm'
          )}>
          <PremiumIconTile
            iconName={iconName}
            color={color}
            variant={featured ? 'orange' : 'mono'}
            size={isPad ? PAD_ICON_TILE : undefined}
          />
          <View className={cn('min-h-[2rem] w-full items-center justify-start', isPad && 'min-h-[3rem]')}>
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              className={cn(
                'w-full text-center text-xs font-semibold leading-4 text-foreground',
                isPad && 'text-sm leading-5'
              )}>
              {label}
            </Text>
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
};

export default React.memo(QuickActionCard);
