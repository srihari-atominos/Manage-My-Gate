import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Ellipse } from 'react-native-svg';
import { FeatureIcon } from './FeatureIcon';

export interface PremiumIconTileProps {
  iconName: string;
  /** Feature colour as #rrggbb; the tile is lit from this hue. */
  color: string;
  size?: number;
}

/** Blend a #rrggbb colour toward white (p > 0) or black (p < 0). */
const blend = (hex: string, target: 'white' | 'black', p: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const t = target === 'white' ? 255 : 0;
  const amount = Math.abs(p);
  const mixed = channels.map((c) => Math.round(c + (t - c) * amount));
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Glossy, lit icon tile: gradient body, top highlight, soft coloured shadow and a white glyph.
 * Built from vector shapes so it renders on every device without image assets.
 */
export const PremiumIconTile: React.FC<PremiumIconTileProps> = ({ iconName, color, size = 56 }) => {
  const safe = /^#[0-9a-f]{6}$/i.test(color) ? color : '#245FA8';
  const top = blend(safe, 'white', 0.22);
  const bottom = blend(safe, 'black', 0.12);
  const id = `prem${safe.slice(1)}`;
  const radius = size * 0.3;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        shadowColor: safe,
        shadowOpacity: 0.35,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 5 },
        elevation: 4,
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 56 56" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="56" height="56" rx="16" fill={`url(#${id})`} />
        <Ellipse cx="28" cy="10" rx="22" ry="11" fill="#FFFFFF" fillOpacity={0.28} />
        <Rect x="0.75" y="0.75" width="54.5" height="54.5" rx="15.25" fill="none" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={1.5} />
      </Svg>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <FeatureIcon iconName={iconName} color="#FFFFFF" size={Math.round(size * 0.5)} strokeWidth={2.1} />
      </View>
    </View>
  );
};

export default PremiumIconTile;
