import { cn } from '../../lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { View, type ViewProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const skeletonVariants = cva('rounded-md', {
  variants: {
    variant: {
      text: 'h-4 w-[75%] rounded-sm bg-muted',
      circle: 'h-10 w-10 rounded-full bg-muted',
      card: 'mb-3 h-[7.5rem] w-full rounded-3xl bg-muted',
      listItem:
        'mb-3 h-[4.75rem] w-full flex-row items-center gap-3 rounded-2xl bg-card border border-border/60 p-4 shadow-xs',
      kpi: 'h-[7.75rem] w-[9.375rem] rounded-2xl bg-muted',
      detail: 'mb-2 h-5 w-full rounded-md bg-muted',
    },
  },
  defaultVariants: {
    variant: 'text',
  },
});

export interface SkeletonProps extends ViewProps {
  variant?: 'card' | 'listItem' | 'kpi' | 'detail' | 'text' | 'circle';
  count?: number;
  width?: number | string;
  height?: number | string;
  className?: string;
}

const Skeleton = React.forwardRef<React.ComponentRef<typeof View>, SkeletonProps>(
  (
    {
      variant = 'text',
      count = 1,
      width,
      height,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const opacity = useSharedValue(1);
    const reduceMotion = useReducedMotion();

    React.useEffect(() => {
      if (reduceMotion) {
        opacity.value = 1;
        return;
      }
      opacity.value = withRepeat(
        withSequence(
          withTiming(0.4, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1
      );
    }, [opacity, reduceMotion]);

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
    }));

    const inlineStyle = React.useMemo(() => {
      const result: Record<string, any> = {};
      if (width !== undefined) result.width = width;
      if (height !== undefined) result.height = height;
      return result;
    }, [width, height]);

    const renderItem = (
      index: number,
      itemRef?: React.Ref<React.ComponentRef<typeof View>>
    ) => {
      if (variant === 'listItem') {
        return (
          <Animated.View
            key={index}
            ref={itemRef}
            style={[animatedStyle, inlineStyle, style]}
            className={cn(skeletonVariants({ variant }), className)}
            {...props}
          >
            <View className="h-11 w-11 shrink-0 rounded-full bg-muted" />
            <View className="flex-1 justify-center gap-2">
              <View className="h-3.5 w-[60%] rounded-full bg-muted" />
              <View className="h-3 w-[40%] rounded-full bg-muted" />
            </View>
          </Animated.View>
        );
      }

      return (
        <Animated.View
          key={index}
          ref={itemRef}
          style={[animatedStyle, inlineStyle, style]}
          className={cn(skeletonVariants({ variant }), className)}
          {...props}
        />
      );
    };

    const itemCount = Math.max(1, count);

    if (itemCount > 1) {
      return (
        <View ref={ref} className="w-full flex-col">
          {Array.from({ length: itemCount }, (_, i) => renderItem(i))}
        </View>
      );
    }

    return renderItem(0, ref);
  }
);

Skeleton.displayName = 'Skeleton';

export { Skeleton, skeletonVariants };
export default Skeleton;
