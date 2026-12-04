import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import { cn } from '../../lib/utils';
import { useTheme } from '../../lib/theme/useTheme';

export interface AbsoluteOverlayProps extends ViewProps {
  children: React.ReactNode;
  visible?: boolean;
  backgroundColor?: string;
  className?: string;
}

export const AbsoluteOverlay = ({
  children,
  visible = true,
  backgroundColor,
  className,
  ...props
}: AbsoluteOverlayProps) => {
  const { colors } = useTheme();
  if (!visible) return null;

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: backgroundColor ?? colors.overlay, zIndex: 100 }]}
      className={cn('items-center justify-center', className)}
      {...props}
    >
      {children}
    </View>
  );
};
