import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { type LucideIcon } from 'lucide-react-native';

export interface BannerPalette {
  from: string;
  to: string;
  accent: string;
}

export interface BannerArtProps {
  palette: BannerPalette;
  /** Left out where text covers the right side. */
  icon?: LucideIcon;
  id: string;
  width: number;
  height: number;
  variant?: 'art' | 'scrim';
}

/**
 * Vector banner background or photo scrim: brand gradient, soft rings and a faded module icon.
 * In `scrim` mode, provides a directional readability veil over real banner photography.
 */
const BannerArtBase: React.FC<BannerArtProps> = ({
  palette,
  icon: Icon,
  id,
  width,
  height,
  variant = 'art',
}) => {
  const isScrim = variant === 'scrim';
  const gid = `bannerGrad-${variant}-${id}`;
  const rid = `bannerGlow-${variant}-${id}`;
  return (
    <View style={{ width, height }} pointerEvents="none">
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2={isScrim ? '0.25' : '1'}>
            {/* react-native-svg clones every child, so never pass null here */}
            {[
              <Stop key="a" offset="0" stopColor={palette.from} stopOpacity={isScrim ? 0.92 : 1} />,
              ...(isScrim ? [<Stop key="b" offset="0.52" stopColor={palette.from} stopOpacity={0.68} />] : []),
              <Stop key="c" offset="1" stopColor={palette.to} stopOpacity={isScrim ? 0.16 : 1} />,
            ]}
          </LinearGradient>
          <RadialGradient id={rid} cx="0.8" cy="0.2" rx="0.6" ry="0.6">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={isScrim ? 0.12 : 0.28} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill={`url(#${gid})`} />
        <Rect x="0" y="0" width={width} height={height} fill={`url(#${rid})`} />
        {!isScrim ? (
          <>
            <Circle cx={width * 0.82} cy={height * 0.18} r={height * 0.62} stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={1.2} fill="none" />
            <Circle cx={width * 0.82} cy={height * 0.18} r={height * 0.9} stroke="#FFFFFF" strokeOpacity={0.08} strokeWidth={1.2} fill="none" />
            <Path
              d={`M0 ${height * 0.78} C ${width * 0.3} ${height * 0.6}, ${width * 0.55} ${height * 0.98}, ${width} ${height * 0.7} L ${width} ${height} L 0 ${height} Z`}
              fill={palette.accent}
              fillOpacity={0.35}
            />
            <Path
              d={`M0 ${height * 0.9} C ${width * 0.4} ${height * 0.78}, ${width * 0.7} ${height * 1.02}, ${width} ${height * 0.86} L ${width} ${height} L 0 ${height} Z`}
              fill={palette.accent}
              fillOpacity={0.5}
            />
          </>
        ) : null}
      </Svg>
      {!isScrim && Icon ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', right: width * 0.06, top: height * 0.14, opacity: 0.18 }}>
          <Icon size={height * 0.62} color="#FFFFFF" strokeWidth={1.4} />
        </View>
      ) : null}
    </View>
  );
};

/** Memoised: the art is static, so a parent re-render must not redraw every SVG layer. */
export const BannerArt = React.memo(BannerArtBase);

export default BannerArt;
