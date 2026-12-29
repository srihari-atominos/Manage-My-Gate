import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ScanTileArt } from '@/components/hardware/ScanTileArt';
import { brand } from '@/lib/theme';
import { PressableScale } from '@/lib/theme/motion';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/src/utils/i18n';

/** `brand.navy` is near-black these days; this is the real colour. */
export const NAVY = '#1B3160';

/** Fixed in light and dark: these are pictures, like the hero banners. */
const LOOK = {
  qr: { from: '#2A313D', to: '#0E0F11', ink: 'rgba(255,255,255,0.94)', accent: brand.orange, glow: brand.orange },
  face: { from: brand.white, to: brand.white, glow: NAVY },
} as const;

/** The guard's two scanners. Pictures only; the names stay for screen readers. */
export function GateScanCards({ onQr, onFace }: { onQr: () => void; onFace: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row gap-3">
      <Card kind="qr" label={t('open_qr_scanner', 'Open QR Scanner')} onPress={onQr} />
      <Card kind="face" label={t('gate_face_scan', 'Face Scan')} onPress={onFace} />
    </View>
  );
}

function Card({ kind, label, onPress }: { kind: keyof typeof LOOK; label: string; onPress: () => void }) {
  const look = LOOK[kind];
  return (
    <PressableScale scaleTo={0.96} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1 }}>
      <View className={cn('h-44 items-center justify-center overflow-hidden rounded-3xl', kind === 'face' && 'border border-border')} style={{ backgroundColor: look.to }}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={`gate-${kind}`} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={look.from} />
                <Stop offset="1" stopColor={look.to} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#gate-${kind})`} />
            <Circle cx="100%" cy="0" r="84" fill={look.glow} fillOpacity={kind === 'face' ? 0.04 : 0.1} />
            <Circle cx="100%" cy="0" r="48" fill={look.glow} fillOpacity={kind === 'face' ? 0.05 : 0.12} />
          </Svg>
        </View>
        {kind === 'face' ? <FaceArt /> : <ScanTileArt kind="qr" ink={LOOK.qr.ink} accent={LOOK.qr.accent} size={112} bleed={4} />}
      </View>
    </PressableScale>
  );
}

/** Four corner brackets around two eyes and a smile. */
function FaceArt() {
  return (
    <Svg width={108} height={108} viewBox="0 0 100 100" fill="none">
      <Path
        d="M6 32 V22 Q6 6 22 6 H32 M68 6 H78 Q94 6 94 22 V32 M94 68 V78 Q94 94 78 94 H68 M32 94 H22 Q6 94 6 78 V68"
        stroke={NAVY}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <Circle cx={34} cy={40} r={6.5} fill={NAVY} />
      <Circle cx={66} cy={40} r={6.5} fill={NAVY} />
      <Path d="M31 62 Q50 80 69 62" stroke={NAVY} strokeWidth={8} strokeLinecap="round" />
    </Svg>
  );
}
