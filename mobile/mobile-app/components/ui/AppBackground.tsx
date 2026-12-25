import React, { memo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../lib/theme/useTheme';

export interface AppBackgroundProps {
  style?: ViewStyle;
  testID?: string;
}

/**
 * NAHOM screen canvas.
 *
 * Plain: pure white in light, near-black in dark. Nothing is drawn on it — no
 * wash, no gradient, no texture. Structure comes from typography, hairlines
 * and the few surfaces that genuinely float (the dock, sheets, ink panels),
 * so every screen starts from the same silence.
 *
 * The colour comes from the theme palette: change `background` in
 * lib/theme/tokens.ts + global.css and every screen follows.
 */
export const AppBackground: React.FC<AppBackgroundProps> = memo(({ style, testID }) => {
  const { colors } = useTheme();

  return (
    <View
      testID={testID}
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }, style]}
      pointerEvents="none"
    />
  );
});

AppBackground.displayName = 'AppBackground';

export default AppBackground;
