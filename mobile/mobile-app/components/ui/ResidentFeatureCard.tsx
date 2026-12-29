import React from 'react';
import { View } from 'react-native';
import { Text } from './text';
import { FeatureIcon } from './FeatureIcon';
import { cn } from '@/lib/utils';
import { PressableScale } from '@/lib/theme/motion';
import { useTheme } from '@/lib/theme/useTheme';
import type { ThemePalette } from '@/lib/theme/tokens';
import { RESIDENT_CARD, residentCardShadow } from './residentCard';

/** One colour per part of the app, so a card is found by its colour before it is read. */
const TONES: [RegExp, (c: ThemePalette) => [ink: string, wash: string]][] = [
  [/^sos/, (c) => [c.danger, c.dangerSoft]],
  [/^(amenities|billing|financial)/, (c) => [c.success, c.successSoft]],
  [/^(complaints|notices|community_engagement)/, (c) => [c.warning, c.warningSoft]],
];
export const featureTone = (id: string, colors: ThemePalette): [ink: string, wash: string] =>
  (TONES.find(([prefix]) => prefix.test(id))?.[1] ?? ((c: ThemePalette) => [c.info, c.infoSoft] as [string, string]))(colors);

interface Props {
  id: string;
  iconName: string;
  label: string;
  onPress: () => void;
  badge?: string;
  className?: string;
  /** Just the icon with its name under it, no box: for quick actions. */
  plain?: boolean;
}

/** A resident's feature: a coloured icon and its name, on a raised white card unless `plain`. */
export const ResidentFeatureCard = React.memo(function ResidentFeatureCard({ id, iconName, label, onPress, badge, className, plain = false }: Props) {
  const { colors } = useTheme();
  const [ink, wash] = featureTone(id, colors);
  const count = badge ? (
    <View className={cn('min-w-6 items-center rounded-full bg-destructive px-1.5 py-0.5', plain && 'absolute -end-1.5 -top-1')}>
      <Text skipTranslate className="text-micro font-bold text-destructive-foreground">{badge}</Text>
    </View>
  ) : null;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={plain ? 0.9 : 0.95}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      testID={`feature-card-${id}`}
      style={{ flex: 1 }}
    >
      {plain ? (
        <View className={cn('items-center gap-2 py-1', className)}>
          <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: wash }}>
            <FeatureIcon iconName={iconName} color={ink} fill="transparent" size={26} strokeWidth={2} />
            {count}
          </View>
          <Text skipTranslate numberOfLines={3} className="text-center text-xs font-semibold leading-[1.125rem] text-foreground">{label}</Text>
        </View>
      ) : (
        <View className={cn(RESIDENT_CARD, 'min-h-28 grow justify-between gap-2.5 p-3', className)} style={residentCardShadow}>
          <View className="flex-row items-start justify-between">
            <View className="h-11 w-11 items-center justify-center rounded-2xl" style={{ backgroundColor: wash }}>
              <FeatureIcon iconName={iconName} color={ink} fill="transparent" size={22} strokeWidth={2} />
            </View>
            {count}
          </View>
          <Text skipTranslate numberOfLines={2} className="text-xs font-bold leading-[1.125rem] text-foreground">{label}</Text>
        </View>
      )}
    </PressableScale>
  );
});
