import React from 'react';
import { View } from 'react-native';
import { FeatureIcon } from './FeatureIcon';
import { useTheme } from '../../lib/theme/useTheme';
import { uiScale } from '../../src/utils/uiScale';

/**
 * The one feature icon used by the dashboard Quick Actions, All Features and
 * Customise screens.
 *
 * It is a circle, not a rounded square: the app's controls are all pills, and
 * a round glyph tile is the only shape that sits correctly next to them.
 *
 *   mono    warm brand wash, orange-ink glyph — the default. It carries the
 *           app icon's colour instead of reading as a grid of black dots,
 *           and `primaryInk` keeps the glyph legible on a white canvas.
 *   orange  solid brand circle, ink glyph — marks the one lead action
 *   navy    alias of mono, kept so existing call sites keep working
 */
export const FEATURE_ICON_TILE = 48;
export const FEATURE_ICON_GLYPH = 24;
export const FEATURE_ICON_STROKE = 1.9;
/** Kept for callers that still read it; the tile itself is a circle. */
export const FEATURE_ICON_RADIUS = 9999;

export interface PremiumIconTileProps {
  /** Key into the shared icon mapping in components/ui/FeatureIcon.tsx. */
  iconName: string;
  /** Accepted for backward compatibility; the tile derives its colours from the theme. */
  color?: string;
  /** Tile edge in points. Defaults to 48. */
  size?: number;
  variant?: 'mono' | 'orange' | 'navy';
}

export const PremiumIconTile: React.FC<PremiumIconTileProps> = ({ iconName, size, variant = 'mono' }) => {
  const { colors, isDark } = useTheme();
  const tile = size ?? Math.round(FEATURE_ICON_TILE * uiScale);
  const glyph = Math.round(tile * (FEATURE_ICON_GLYPH / FEATURE_ICON_TILE));

  let box: string;
  let ink: string;
  let fill: string;
  let border: string;

  if (variant === 'orange') {
    box = colors.primary;
    ink = colors.onPrimary;
    fill = 'rgba(16, 29, 53, 0.16)';
    border = 'transparent';
  } else if (variant === 'navy') {
    box = isDark ? colors.cardInkSoft : '#FBEEE2';
    ink = isDark ? colors.onCardInk : colors.primaryInk;
    fill = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 138, 36, 0.22)';
    border = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255, 138, 36, 0.20)';
  } else {
    box = isDark ? 'rgba(255, 138, 36, 0.16)' : '#FFF1E4';
    ink = colors.primaryInk;
    fill = isDark ? 'rgba(255, 138, 36, 0.22)' : 'rgba(255, 138, 36, 0.20)';
    border = isDark ? 'rgba(255, 138, 36, 0.24)' : 'rgba(255, 138, 36, 0.22)';
  }

  return (
    <View
      style={{
        width: tile,
        height: tile,
        borderRadius: tile / 2,
        backgroundColor: box,
        borderWidth: border === 'transparent' ? 0 : 1,
        borderColor: border,
        alignItems: 'center',
        justifyContent: 'center',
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
