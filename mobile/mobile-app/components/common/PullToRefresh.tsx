import React from 'react';
import { RefreshControl, RefreshControlProps } from 'react-native';
import { useTheme } from '@/lib/theme/useTheme';

export interface PullToRefreshProps extends RefreshControlProps {
  // Inherits all standard RefreshControl props
}

export const PullToRefresh = (props: PullToRefreshProps) => {
  const { colors } = useTheme();
  return (
    <RefreshControl
      tintColor={colors.primary}
      colors={[colors.primary]}
      progressBackgroundColor={colors.card}
      {...props}
    />
  );
};
