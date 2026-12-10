import React, { memo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../lib/theme/useTheme';

export interface DashboardBackgroundProps {
  style?: ViewStyle;
  testID?: string;
}

/**
 * Dashboard canvas.
 *
 * Same quiet treatment as `components/ui/AppBackground`: the ivory (light) /
 * night (dark) canvas with one soft warm wash at the top, so the home screen
 * and every other screen share one background language.
 */
export const DashboardBackground: React.FC<DashboardBackgroundProps> = memo(
  ({ style, testID = 'dashboard-background' }) => {
    const { colors, isDark } = useTheme();

    return (
      <View
        testID={testID}
        style={[StyleSheet.absoluteFill, styles.container, { backgroundColor: colors.background }, style]}
        pointerEvents="none"
        renderToHardwareTextureAndroid
        shouldRasterizeIOS
      >
        
      </View>
    );
  }
);

DashboardBackground.displayName = 'DashboardBackground';

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    zIndex: 0,
  },
});

export default DashboardBackground;
