import { NAVY } from '@/lib/theme/navy';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ScanTileArt } from '@/components/hardware/ScanTileArt';
import { ART, GateTile } from './GateTile';
import { Breathe, Eyes, ScanBeam, useScanClock } from './ScanMotion';
import { brand } from '@/lib/theme';
import { useTranslation } from '@/src/utils/i18n';

/** `brand.navy` is near-black these days; this is the real colour. */
export { NAVY };

/** Fixed in light and dark: these are pictures, like the hero banners. */
const LOOK = {
  qr: { from: '#2A313D', to: '#0E0F11', ink: 'rgba(255,255,255,0.94)', accent: brand.orange, glow: brand.orange },
  face: { from: brand.white, to: brand.white, glow: NAVY },
} as const;

/**
 * The guard's scanners, and whatever else belongs in the same row. The scanners are pictures only;
 * their names stay for screen readers.
 */
export function GateScanCards({ onQr, onFace, children }: { onQr: () => void; onFace: () => void; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-2.5">
      <GateTile
        label={t('open_qr_scanner', 'Open QR Scanner')}
        onPress={onQr}
        style={{ backgroundColor: LOOK.qr.to }}
        backdrop={<Backdrop kind="qr" />}
      >
        <QrArt />
      </GateTile>
      <GateTile
        label={t('gate_face_scan', 'Face Scan')}
        onPress={onFace}
        className="border border-border"
        style={{ backgroundColor: LOOK.face.to }}
        backdrop={<Backdrop kind="face" />}
      >
        <FaceArt />
      </GateTile>
      {children}
    </View>
  );
}

function Backdrop({ kind }: { kind: keyof typeof LOOK }) {
  const look = LOOK[kind];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`gate-${kind}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={look.from} />
            <Stop offset="1" stopColor={look.to} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#gate-${kind})`} />
        <Circle cx="100%" cy="0" r="46" fill={look.glow} fillOpacity={kind === 'face' ? 0.04 : 0.1} />
        <Circle cx="100%" cy="0" r="26" fill={look.glow} fillOpacity={kind === 'face' ? 0.05 : 0.12} />
      </Svg>
    </View>
  );
}

function QrArt() {
  const clock = useScanClock();
  const art = { kind: 'qr', ink: LOOK.qr.ink, accent: LOOK.qr.accent, size: ART, bleed: 4 } as const;
  return (
    <View style={{ width: ART, height: ART }}>
      <Breathe clock={clock}>
        <ScanTileArt {...art} layers={['frame']} />
      </Breathe>
      <View style={StyleSheet.absoluteFill}>
        <ScanTileArt {...art} layers={['picture']} />
      </View>
      <ScanBeam clock={clock} size={ART} color={LOOK.qr.accent} />
    </View>
  );
}

/** Four corner brackets around two eyes and a smile. */
function FaceArt() {
  // Half a turn behind the QR card, so the two do not move in step.
  const clock = useScanClock(0.5);
  return (
    <View style={{ width: ART, height: ART }}>
      <Breathe clock={clock}>
        <Svg width={ART} height={ART} viewBox="0 0 100 100" fill="none">
          <Path
            d="M6 32 V22 Q6 6 22 6 H32 M68 6 H78 Q94 6 94 22 V32 M94 68 V78 Q94 94 78 94 H68 M32 94 H22 Q6 94 6 78 V68"
            stroke={NAVY}
            strokeWidth={8}
            strokeLinecap="round"
          />
        </Svg>
      </Breathe>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={ART} height={ART} viewBox="0 0 100 100" fill="none">
          <Path d="M31 62 Q50 80 69 62" stroke={NAVY} strokeWidth={8} strokeLinecap="round" />
        </Svg>
      </View>
      <Eyes clock={clock} size={ART} color={NAVY} />
      <ScanBeam clock={clock} size={ART} color={brand.orange} />
    </View>
  );
}
