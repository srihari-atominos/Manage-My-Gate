import React from 'react';
import { View } from 'react-native';
import { UserPlus } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/ui/text';
import { brand } from '@/lib/theme';
import { PressableScale } from '@/lib/theme/motion';
import { useTranslation } from '@/src/utils/i18n';
import { NAVY } from './GateScanCards';

const HEIGHT = 64;
const SWOOSH = 116;

/** Navy for the words, orange for the icon, with a hard curve between: blending the two turns muddy brown. */
export function WalkInButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const label = t('gate_walk_in', 'Walk in');
  return (
    <PressableScale scaleTo={0.97} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <View className="flex-row items-center overflow-hidden rounded-full" style={{ height: HEIGHT, backgroundColor: NAVY }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0 }}>
          <Svg width={SWOOSH} height={HEIGHT} viewBox={`0 0 ${SWOOSH} ${HEIGHT}`}>
            <Path d="M34 0 C8 20 30 44 0 64 H116 V0 Z" fill="#FFC48C" />
            <Path d="M48 0 C22 20 44 44 14 64 H116 V0 Z" fill={brand.orange} />
          </Svg>
        </View>
        <View className="flex-1 pl-7" style={{ paddingRight: SWOOSH }}>
          <Text skipTranslate numberOfLines={1} className="text-lg leading-8 font-bold" style={{ color: brand.white }}>
            {label}
          </Text>
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', right: 26 }}>
          <UserPlus size={28} strokeWidth={2.4} color={NAVY} />
        </View>
      </View>
    </PressableScale>
  );
}
