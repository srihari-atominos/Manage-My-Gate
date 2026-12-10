import React, { useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';
import { successHaptic } from '@/lib/feedback';

interface AnimatedSuccessIconProps {
  icon: LucideIcon;
  size?: number;
  color?: string;
  /** Vibrate once when the icon appears (default true). */
  haptic?: boolean;
  className?: string;
}

/** Icon that pops in with a small bounce; used for payment / pass / booking confirmations. */
export const AnimatedSuccessIcon = ({
  icon: IconComp,
  size = 28,
  color,
  haptic = true,
  className,
}: AnimatedSuccessIconProps) => {
  const scale = useSharedValue(0.4);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 180 });
    scale.value = withSequence(withSpring(1.18, { damping: 6, stiffness: 180 }), withSpring(1));
    if (haptic) successHaptic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={style}>
      <IconComp size={size} color={color} className={className} />
    </Animated.View>
  );
};

export default AnimatedSuccessIcon;
