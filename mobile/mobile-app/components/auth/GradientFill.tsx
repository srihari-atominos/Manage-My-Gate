import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { brand } from '@/lib/theme/tokens';

/** Full-bleed orange gradient for pill buttons. Sits behind the button's content. */
export const GradientFill: React.FC<{ from?: string; to?: string }> = ({
  from = brand.orange,
  to = brand.orangeStrong,
}) => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="nahomCtaGradient" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#nahomCtaGradient)" />
    </Svg>
  </View>
);

export default GradientFill;
