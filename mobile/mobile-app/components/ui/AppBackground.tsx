import React, { memo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useTheme } from '../../lib/theme/useTheme';

export interface AppBackgroundProps {
  style?: ViewStyle;
}

/**
 * NAHOM screen canvas.
 *
 * A calm ivory (light) / night (dark) base with one soft warm wash at the top
 * of the screen, so headers feel lit without competing with content.
 * Colours come from the theme palette: change `background` / `primary` in
 * lib/theme/tokens.ts + global.css and every screen follows.
 */
export const AppBackground: React.FC<AppBackgroundProps> = memo(({ style }) => {
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }, style]}
      pointerEvents="none"
      // Static artwork: cache it as a bitmap so it is not re-rasterised on every screen frame.
      renderToHardwareTextureAndroid
      shouldRasterizeIOS
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 900" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="nahomCanvasWash" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={isDark ? colors.navySoft : colors.primary} stopOpacity={isDark ? 0.5 : 0.1} />
            <Stop offset="38%" stopColor={colors.background} stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="nahomCanvasGlow" cx="92%" cy="0%" r="55%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity={isDark ? 0.1 : 0.12} />
            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="900" fill="url(#nahomCanvasWash)" />
        <Rect x="0" y="0" width="400" height="900" fill="url(#nahomCanvasGlow)" />
      </Svg>
    </View>
  );
});

export default AppBackground;
