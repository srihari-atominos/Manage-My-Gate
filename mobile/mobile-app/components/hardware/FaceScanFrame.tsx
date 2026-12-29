import React, { useEffect } from 'react';
import { ActivityIndicator, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { LightStrip } from './LightStrip';

export type FaceGuidance = 'idle' | 'hint' | 'scanning' | 'error';

const MASK = 'rgba(4, 8, 18, 0.7)';
const TONE: Record<FaceGuidance, string> = {
  idle: '#FFFFFF',
  hint: '#FBBF24',
  scanning: '#34D399',
  error: '#F87171',
};

function capsulePath(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

export interface FaceScanFrameProps {
  guidance: FaceGuidance;
  message: string;
  probing?: boolean;
  /** Vertical centre of the face window, as a share of the screen height. */
  centerRatio?: number;
}

/**
 * Face-scanner HUD drawn over a live camera: a dimmed surround with a face-shaped window,
 * a glowing ring that takes the guidance colour, a breathing outer track, a scan sweep while
 * the camera is checking, and a frosted guidance chip.
 */
export function FaceScanFrame({ guidance, message, probing = false, centerRatio = 0.44 }: FaceScanFrameProps) {
  const { width: sw, height: sh } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const w = Math.min(sw - 110, 260);
  const h = Math.round(w * 1.3);
  const r = w / 2;
  const x = (sw - w) / 2;
  const y = Math.round(sh * centerRatio - h / 2);
  const tone = TONE[guidance];

  const breathe = useSharedValue(0);
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    breathe.value = withRepeat(
      withSequence(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.quad) })),
      -1
    );
    sweep.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [reduceMotion, breathe, sweep]);

  const trackStyle = useAnimatedStyle(() => ({
    opacity: 0.25 + breathe.value * 0.35,
    transform: [{ scale: 1 + breathe.value * 0.03 }],
  }));
  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * (h - 70) }] }));

  const showSweep = guidance === 'scanning' || probing;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
      <Svg width={sw} height={sh} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Path d={`M0 0H${sw}V${sh}H0Z ${capsulePath(x, y, w, h, r)}`} fill={MASK} fillRule="evenodd" />
      </Svg>

      {/* Breathing outer track */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: x - 14,
            top: y - 14,
            width: w + 28,
            height: h + 28,
            borderRadius: r + 14,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: tone,
          },
          trackStyle,
        ]}
      />

      {/* Face window ring + sweep */}
      <View
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: w,
          height: h,
          borderRadius: r,
          borderWidth: 3,
          borderColor: tone,
          overflow: 'hidden',
          shadowColor: tone,
          shadowOpacity: 0.85,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        {showSweep ? (
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 70 }, sweepStyle]}>
            <Svg width="100%" height={70}>
              <Defs>
                <LinearGradient id="faceSweep" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={tone} stopOpacity="0" />
                  <Stop offset="1" stopColor={tone} stopOpacity="0.35" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="68" fill="url(#faceSweep)" />
              <Rect x="0" y="67" width="100%" height="2.5" fill={tone} />
            </Svg>
          </Animated.View>
        ) : null}
      </View>

      <LightStrip left={x} top={y} width={w} height={h} radius={r} />

      {/* Guidance chip */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: y + h + 28 }} className="items-center px-8">
        <View className="flex-row items-center gap-2 overflow-hidden rounded-full border border-white/15 px-4 py-2.5">
          <BlurView intensity={45} tint="dark" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
          {probing ? (
            <ActivityIndicator size="small" color={tone} />
          ) : (
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: tone }} />
          )}
          <Text className="text-center text-xs font-bold text-white">{message}</Text>
        </View>
      </View>
    </View>
  );
}

export default FaceScanFrame;
