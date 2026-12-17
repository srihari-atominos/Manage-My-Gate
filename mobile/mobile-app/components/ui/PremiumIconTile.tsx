import React from 'react';
import { View } from 'react-native';
import { FeatureIcon } from './FeatureIcon';
import { brand } from '../../lib/theme/tokens';
import { useTheme } from '../../lib/theme/useTheme';
import { useResponsive } from '../../lib/theme/responsive';
import { uiScale } from '../../src/utils/uiScale';

/**
 * The one feature icon used by the dashboard Quick Actions, All Features and
 * Customise screens. Spec (identical everywhere, every platform):
 *   tile 48x48, radius 14, wash #FFF1E6, soft orange shadow
 *   glyph 24x24, stroke 1.75, colour #E87522, duotone fill (18% of the same orange)
 */
export const FEATURE_ICON_TILE = 48;
export const FEATURE_ICON_GLYPH = 24;
export const FEATURE_ICON_STROKE = 1.75;
export const FEATURE_ICON_RADIUS = 14;

export interface PremiumIconTileProps {
  /** Key into the shared icon mapping in components/ui/FeatureIcon.tsx. */
  iconName: string;
  /** Accepted for backward compatibility; the tile always uses the brand orange. */
  color?: string;
  /** Tile edge in points. Defaults to 48. */
  size?: number;
  /** 'navy' = navy outline with an orange fill on a warm wash (All Features). Default 'mono' (follows the theme: light box and dark glyph; reversed on tablets in dark mode). */
  variant?: 'mono' | 'orange' | 'navy';
}

export const PremiumIconTile: React.FC<PremiumIconTileProps> = ({ iconName, size, variant = 'mono' }) => {
  const { isDark } = useTheme();
  // Phones keep the light tile in both themes; only tablets flip it for dark mode.
  const { isTablet } = useResponsive();
  const flip = isDark && isTablet;
  const tile = size ?? Math.round(FEATURE_ICON_TILE * uiScale);
  const glyph = Math.round(tile * (FEATURE_ICON_GLYPH / FEATURE_ICON_TILE));
  const mono = variant === 'mono';
  const navy = variant === 'navy';
  // mono: white box with black glyph; tablets in dark mode get a dark box with white glyph. navy / orange kept for reuse.
  const ink = mono ? (flip ? '#F5F7FB' : '#0B0B0F') : navy ? (isDark ? '#E6ECFA' : brand.navySoft) : brand.iconInk;
  const fill = mono ? (flip ? 'rgba(245, 247, 251, 0.14)' : 'rgba(11, 11, 15, 0.08)') : navy ? 'rgba(255, 138, 36, 0.9)' : 'rgba(232, 117, 34, 0.18)';
  // mono box: card surface with a slight orange coating (warm tint, orange rim, soft orange glow)
  const box = mono
    ? (flip ? '#231F26' : '#FFFAF5')
    : isDark ? 'rgba(232, 117, 34, 0.16)' : brand.iconWash;
  return (
  <View
    style={{
      width: tile,
      height: tile,
      borderRadius: FEATURE_ICON_RADIUS * uiScale,
      backgroundColor: box,
      borderWidth: mono ? 1 : 0,
      borderColor: mono ? 'rgba(255, 138, 36, 0.5)' : 'rgba(11, 11, 15, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: mono ? brand.orange : brand.iconInk,
      shadowOpacity: mono ? (flip ? 0.3 : isDark ? 0.45 : 0.22) : isDark ? 0 : 0.1,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 1,
    }}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <FeatureIcon
      iconName={iconName}
      color={ink}
      fill={fill}
      size={glyph}
      strokeWidth={FEATURE_ICON_STROKE}
    />
  </View>
  );
};

export default PremiumIconTile;
