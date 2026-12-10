import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../lib/theme/useTheme';

export interface GlassSurfaceProps {
  /** Corner radius in points. Use height / 2 for a pill or circle. */
  radius: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Frosted-glass surface that matches the floating bottom bar: system blur, a thin dark outer line
 * and a soft white inner glow. Content scrolling underneath shows through blurred.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({ radius, style, children }) => {
  const { isDark } = useTheme();
  return (
    <View
      style={[
        {
          borderRadius: radius,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.16)',
          backgroundColor: Platform.OS === 'ios' ? 'transparent' : isDark ? 'rgba(20,28,48,0.85)' : 'rgba(255,255,255,0.85)',
        },
        style,
      ]}
    >
      {Platform.OS === 'ios' ? (
        <BlurView
          pointerEvents="none"
          intensity={isDark ? 50 : 22}
          tint={isDark ? 'systemUltraThinMaterialDark' : 'extraLight'}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: radius,
          borderWidth: 1,
          borderColor: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.95)',
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 1,
          left: 1,
          right: 1,
          bottom: 1,
          borderRadius: Math.max(radius - 1, 0),
          borderWidth: 2,
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.45)',
        }}
      />
      {children}
    </View>
  );
};

export default GlassSurface;
