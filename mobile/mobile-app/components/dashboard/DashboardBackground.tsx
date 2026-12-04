import React, { memo } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Rect } from 'react-native-svg';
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
        <Svg width="100%" height="100%" viewBox="0 0 400 900" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="dashboardCanvasWash" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop
                offset="0%"
                stopColor={isDark ? colors.navySoft : colors.primary}
                stopOpacity={isDark ? 0.5 : 0.1}
              />
              <Stop offset="38%" stopColor={colors.background} stopOpacity="0" />
            </LinearGradient>
            <RadialGradient id="dashboardCanvasGlow" cx="92%" cy="0%" r="55%">
              <Stop offset="0%" stopColor={colors.primary} stopOpacity={isDark ? 0.1 : 0.12} />
              <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="900" fill="url(#dashboardCanvasWash)" />
          <Rect x="0" y="0" width="400" height="900" fill="url(#dashboardCanvasGlow)" />
        </Svg>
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
