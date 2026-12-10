import React, { memo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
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
      
    </View>
  );
});

export default AppBackground;
