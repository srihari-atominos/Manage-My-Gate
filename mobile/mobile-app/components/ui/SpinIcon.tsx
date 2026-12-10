import * as React from 'react';
import { Animated, Easing } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Icon } from './icon';

type SpinIconProps = {
  as: LucideIcon;
  spinning: boolean;
  size?: number;
  className?: string;
};

/**
 * An icon that rotates while `spinning` is true (e.g. a refresh button while loading).
 *
 * Use this instead of toggling NativeWind's `animate-spin` class: adding an animation class
 * after the first render makes NativeWind remount the component and log a warning.
 */
export function SpinIcon({ as, spinning, size, className }: SpinIconProps) {
  const rotation = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!spinning) {
      rotation.stopAnimation();
      rotation.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spinning, rotation]);

  const rotate = rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <Icon as={as} size={size} className={className} />
    </Animated.View>
  );
}
