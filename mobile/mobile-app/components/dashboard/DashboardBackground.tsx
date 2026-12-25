import React, { memo } from 'react';
import { ViewStyle } from 'react-native';
import { AppBackground } from '../ui/AppBackground';

export interface DashboardBackgroundProps {
  style?: ViewStyle;
  testID?: string;
}

/**
 * Dashboard canvas.
 *
 * The home screen uses the same canvas as every other screen — one background
 * language across the app — so this is a thin alias over `AppBackground`.
 */
export const DashboardBackground: React.FC<DashboardBackgroundProps> = memo(
  ({ style, testID = 'dashboard-background' }) => (
    <AppBackground style={style} testID={testID} />
  ),
);

DashboardBackground.displayName = 'DashboardBackground';

export default DashboardBackground;
