import React, { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { brand } from '@/lib/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Once round the border. */
const LAP_MS = 2600;
/** Room outside the border for the glow. */
const GLOW = 12;

/** Longest and faintest first, so the light fades out behind its bright head. */
const LAYERS = [
  { share: 0.3, width: 12, opacity: 0.18 },
  { share: 0.24, width: 6, opacity: 0.4 },
  { share: 0.16, width: 4, opacity: 0.9 },
];

export const borderPath = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
export const borderLength = (w: number, h: number, r: number) => 2 * (w + h) - 8 * r + 2 * Math.PI * r;

/** `turn` runs 0 to 1. The head leads; each layer trails back from it. */
function Light({ turn, d, lap, width, share, opacity }: { turn: SharedValue<number>; d: string; lap: number; width: number; share: number; opacity: number }) {
  // Two lights, opposite each other.
  const half = lap / 2;
  const length = half * share * 2;
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length - turn.value * lap }));
  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={brand.orange}
      strokeWidth={width}
      strokeOpacity={opacity}
      strokeLinecap="round"
      strokeDasharray={[length, half - length]}
      animatedProps={animatedProps}
    />
  );
}

/**
 * Two orange lights chasing each other round a scanner's border. Drawn over a box of `width` by `height`
 * with corners of `radius`. With Reduce Motion on, they stand still.
 */
export function LightStrip({ width, height, radius, left = 0, top = 0 }: { width: number; height: number; radius: number; left?: number; top?: number }) {
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    turn.value = 0;
    turn.value = withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [still, turn]);

  const r = Math.min(radius, width / 2, height / 2);
  const d = borderPath(GLOW, GLOW, width, height, r);
  const lap = borderLength(width, height, r);
  return (
    <Svg
      pointerEvents="none"
      testID="scanner-light-strip"
      width={width + GLOW * 2}
      height={height + GLOW * 2}
      style={{ position: 'absolute', left: left - GLOW, top: top - GLOW }}
    >
      <Path d={d} fill="none" stroke={brand.orange} strokeOpacity={0.28} strokeWidth={2} />
      {LAYERS.map((layer) => (
        <Light key={layer.width} turn={turn} d={d} lap={lap} {...layer} />
      ))}
    </Svg>
  );
}
