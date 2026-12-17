import * as React from 'react';
import { Pressable, View, Platform, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import { getLucideIcon } from './iconRegistry';
import { cva, type VariantProps } from 'class-variance-authority';
import { Text, TextClassContext } from './text';
import { Icon } from './icon';
import { cn } from '../../lib/utils';
import {
  clamp,
} from '../../src/utils/draggablePhysics';

const fabVariants = cva(
  cn(
    'z-50 flex-row items-center justify-center shadow-lg',
    Platform.select({
      web: 'cursor-pointer select-none transition-shadow hover:shadow-xl',
    })
  ),
  {
    variants: {
      variant: {
        primary: 'bg-primary',
        secondary: 'border border-border bg-card',
      },
      hasLabel: {
        true: 'min-h-[3.375rem] gap-2 rounded-full px-5 py-3',
        false: 'h-[3.375rem] w-[3.375rem] rounded-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      hasLabel: false,
    },
  }
);

const fabTextVariants = cva('text-sm font-bold', {
  variants: {
    variant: {
      primary: 'text-primary-foreground',
      secondary: 'text-foreground',
    },
  },
  defaultVariants: {
    variant: 'primary',
  },
});

export interface FABProps extends VariantProps<typeof fabVariants> {
  iconName?: string;
  onPress: () => void;
  label?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
  /**
   * Enables interactive hold-and-move gesture with magnetic edge-snapping physics.
   * Defaults to true.
   */
  draggable?: boolean;
}

export const FAB = React.forwardRef<React.ComponentRef<typeof View>, FABProps>(
  (
    {
      iconName = 'Plus',
      onPress,
      label,
      variant = 'primary',
      className,
      draggable = true,
      ...props
    },
    ref
  ) => {
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    const hasLabel = Boolean(label && label.trim().length > 0);
    const fabWidth = hasLabel ? 140 : 54;
    const fabHeight = 54;

    // The button is anchored to the bottom-right of its container, and dragging stores an offset from
    // there. Screen-based top coordinates pushed it under the bottom bar whenever the container
    // started below a header, and long labels ran off the right edge.
    const restBottom = insets.bottom + 96;
    const minX = -Math.max(0, screenWidth - fabWidth - 32);
    const minY = -Math.max(0, screenHeight - fabHeight - restBottom - insets.top - 200);

    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const startX = useSharedValue(0);
    const startY = useSharedValue(0);

    const scale = useSharedValue(1);

    const handlePressIn = () => {
      scale.value = withTiming(0.92, { duration: 80 });
    };

    const handlePressOut = () => {
      scale.value = withTiming(1.0, { duration: 100 });
    };

    const triggerOnPress = () => {
      if (onPress) onPress();
    };

    // Pan Gesture for hold-and-move interaction
    const panGesture = Gesture.Pan()
      .minDistance(6)
      .onStart(() => {
        'worklet';
        startX.value = translateX.value;
        startY.value = translateY.value;
        scale.value = withSpring(1.1);
      })
      .onUpdate((event) => {
        'worklet';
        translateX.value = clamp(startX.value + event.translationX, minX, 0);
        translateY.value = clamp(startY.value + event.translationY, minY, 0);
      })
      .onEnd(() => {
        'worklet';
        // Snap to whichever side is closer.
        const snapX = translateX.value < minX / 2 ? minX : 0;
        const snapY = clamp(translateY.value, minY, 0);

        translateX.value = withSpring(snapX, {
          damping: 18,
          stiffness: 200,
          mass: 0.8,
        });
        translateY.value = withSpring(snapY, {
          damping: 18,
          stiffness: 200,
          mass: 0.8,
        });
        scale.value = withSpring(1.0);
      });

    // Tap Gesture
    const tapGesture = Gesture.Tap().onEnd(() => {
      'worklet';
      runOnJS(triggerOnPress)();
    });

    const composedGesture = Gesture.Race(panGesture, tapGesture);

    const animatedStyle = useAnimatedStyle(() => {
      if (!draggable) {
        return {
          transform: [{ scale: scale.value }],
        };
      }
      return {
        transform: [
          { translateX: translateX.value },
          { translateY: translateY.value },
          { scale: scale.value },
        ],
      };
    });

    const CustomIcon = iconName ? getLucideIcon(iconName) : undefined;
    const IconComponent = CustomIcon || Plus;

    if (!draggable) {
      return (
        <Pressable
          ref={ref as any}
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          className={cn('absolute bottom-20 end-4', fabVariants({ variant, hasLabel }), className, 'active:opacity-70')}
          accessibilityRole="button"
          accessibilityLabel={label || `Action button ${iconName}`}
          {...props}
        >
          <Animated.View
            style={[animatedStyle, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
          >
            <TextClassContext.Provider value={fabTextVariants({ variant })}>
              <Icon as={IconComponent} size={24} className={fabTextVariants({ variant })} />
              {hasLabel && (
                <Text className={fabTextVariants({ variant })} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </TextClassContext.Provider>
          </Animated.View>
        </Pressable>
      );
    }

    return (
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          style={[
            {
              position: 'absolute',
              right: 16,
              bottom: restBottom,
              zIndex: 9998,
            },
            animatedStyle,
          ]}
        >
          <Pressable
            ref={ref as any}
            className={cn(fabVariants({ variant, hasLabel }), className)}
            accessibilityRole="button"
            accessibilityLabel={label || `Action button ${iconName}`}
            {...props}
          >
            <TextClassContext.Provider value={fabTextVariants({ variant })}>
              <Icon as={IconComponent} size={24} className={fabTextVariants({ variant })} />
              {hasLabel && (
                <Text className={fabTextVariants({ variant })} numberOfLines={1}>
                  {label}
                </Text>
              )}
            </TextClassContext.Provider>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    );
  }
);

FAB.displayName = 'FAB';

export const FABSpacer: React.FC<{ className?: string }> = ({ className }) => (
  <View className={cn('h-24', className)} />
);

export { fabVariants, fabTextVariants };
export default FAB;
