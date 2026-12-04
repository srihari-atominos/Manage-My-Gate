import React from 'react';
import { View } from 'react-native';
import { ArrowUpRight } from 'lucide-react-native';
import { Text } from '../ui/text';
import { Icon } from '../ui/icon';
import { cn } from '../../lib/utils';
import { PressableScale } from '../../lib/theme/motion';
import { useTheme } from '../../lib/theme/useTheme';
import { useTranslation } from '../../src/utils/i18n';

export type SmartCardStatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface SmartCardStatusBadge {
  label: string;
  variant?: SmartCardStatusVariant;
  dot?: boolean;
}

export interface ActionTileProps {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  metaValue?: string;
  statusBadge?: SmartCardStatusBadge | string;
  progress?: number;
  footerText?: string;
  onPress: () => void;
  badge?: string;
  badgeColor?: string;
  iconBgColor?: string;
  iconShapeClass?: string;
  containerClassName?: string;
  showArrow?: boolean;
  isAccent?: boolean;
  accentBg?: string;
  variant?: 'default' | 'metallic';
  hasHangerHole?: boolean;
}

/**
 * Feature tile: a quiet card with one tinted icon tile and a label that wraps
 * to two lines. The width comes from `containerClassName` (grid cell).
 */
export const ActionTile: React.FC<ActionTileProps> = ({
  icon,
  label,
  subtitle,
  metaValue,
  onPress,
  iconBgColor,
  iconShapeClass,
  containerClassName = 'w-[31.6%]',
  showArrow = false,
  isAccent = false,
  accentBg,
  variant = 'metallic',
  hasHangerHole = false,
}) => {
  const { translateText } = useTranslation();
  const { colors } = useTheme();

  const displaySubtitle = metaValue || subtitle;
  const translatedLabel = translateText(label);
  const translatedSubtitle = displaySubtitle ? translateText(displaySubtitle) : '';

  const showHangerHole = hasHangerHole && variant === 'metallic' && !showArrow;
  const iconTileColor = isAccent ? accentBg : iconBgColor;

  return (
    <View className={cn('justify-start', containerClassName)}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.96}
        style={{ flexGrow: 1, width: '100%' }}
        accessibilityRole="button"
        accessibilityLabel={`${translatedLabel}${translatedSubtitle ? ` ${translatedSubtitle}` : ''}`}>
        <View className="relative grow items-center rounded-2xl border border-border/60 bg-card px-1.5 pb-2.5 pt-3 shadow-xs">
          {showArrow ? (
            <View className="absolute right-1.5 top-1.5 z-10 h-5 w-5 items-center justify-center rounded-full bg-muted">
              <Icon as={ArrowUpRight} size={12} className="text-muted-foreground" />
            </View>
          ) : null}

          {showHangerHole ? (
            <View
              testID="action-tile-hanger-hole"
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 12,
                height: 12,
                borderRadius: 6,
                borderWidth: 1.5,
                borderColor: colors.border,
                backgroundColor: 'transparent',
                zIndex: 5,
              }}
            />
          ) : null}

          <View
            className={cn(
              'h-11 w-11 items-center justify-center rounded-xl',
              isAccent ? 'bg-primary' : 'bg-primary/10',
              iconShapeClass
            )}
            style={iconTileColor ? { backgroundColor: iconTileColor } : undefined}>
            {icon}
          </View>

          <View className="mt-2 min-h-[32px] w-full items-center justify-start">
            <Text
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              className="w-full text-center text-2xs font-semibold text-foreground">
              {translatedLabel}
            </Text>
          </View>
        </View>
      </PressableScale>
    </View>
  );
};

export const MemoizedActionTile = React.memo(ActionTile);
export default MemoizedActionTile;
