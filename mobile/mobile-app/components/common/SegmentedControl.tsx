import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '../ui/text';
import { cn } from '../../lib/utils';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

export interface SegmentItem {
  key: string;
  label: string;
}

export interface SegmentedControlProps {
  segments: SegmentItem[];
  activeSegment: string;
  onChange: (key: string) => void;
  className?: string;
}

/** Pill track with an orange thumb; the active label is navy. */
export const SegmentedControl = ({
  segments,
  activeSegment,
  onChange,
  className,
}: SegmentedControlProps) => {
  const activeIndex = segments.findIndex((s) => s.key === activeSegment);
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0;
  const segmentWidth = 100 / (segments.length || 1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      left: `${safeActiveIndex * segmentWidth}%`,
      width: `${segmentWidth}%`,
    };
  });

  return (
    <View className={cn('rounded-full bg-muted p-1', className)} accessibilityRole="tablist">
      <View className="relative w-full flex-row items-center">
        <Animated.View
          pointerEvents="none"
          className="rounded-full bg-primary shadow-xs"
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              zIndex: 0,
            },
            animatedStyle,
          ]}
        />
        {segments.map((segment) => {
          const isActive = segment.key === activeSegment;

          return (
            <Pressable
              key={segment.key}
              onPress={() => onChange(segment.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              hitSlop={{ top: 4, bottom: 4 }}
              className="z-10 min-h-9 flex-1 items-center justify-center rounded-full px-2 py-2 active:opacity-70"
              style={{ zIndex: 1 }}
            >
              <Text
                numberOfLines={1}
                className={cn(
                  'text-center text-xs',
                  isActive ? 'font-bold text-primary-foreground' : 'font-semibold text-muted-foreground'
                )}
              >
                {segment.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};
