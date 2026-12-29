import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { brand } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';
import { NAVY } from './GateScanCards';
import { ART, GateTile } from './GateTile';
import { ArrivingPerson, useScanClock } from './ScanMotion';

/** Navy with a hard-edged orange corner: blending the two turns muddy brown. */
export function WalkInButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const clock = useScanClock(0.25);
  return (
    <GateTile
      label={t('gate_walk_in', 'Walk in')}
      onPress={onPress}
      textClassName="text-white"
      style={{ backgroundColor: NAVY }}
      backdrop={
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 80 112" preserveAspectRatio="xMaxYMin slice">
            <Path d="M46 0 C50 15 68 13 80 29 V0 Z" fill="#FFC48C" />
            <Path d="M53 0 C57 11 70 9 80 22 V0 Z" fill={brand.orange} />
          </Svg>
        </View>
      }
    >
      <ArrivingPerson clock={clock} size={ART} color={brand.white} accent={brand.orange} />
    </GateTile>
  );
}
