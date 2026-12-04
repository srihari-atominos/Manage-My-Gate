import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '../ui/text';
import { cn } from '../../lib/utils';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { getStatusSemanticType, getStatusTabStyle } from '@/components/ui/statusTabColors';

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

/** Muted track with a raised card thumb (same look as the sign-in method selector). */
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
    <View className={cn('rounded-xl bg-muted p-1', className)} accessibilityRole="tablist">
      <View className="relative w-full flex-row items-center">
        <Animated.View
          pointerEvents="none"
          className="rounded-lg bg-card shadow-xs"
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
          const semantic = getStatusSemanticType(segment.key || segment.label);
          const isStatusSegment = semantic !== 'default';
          const statusStyle = isStatusSegment ? getStatusTabStyle(segment.key || segment.label, isActive) : null;

          return (
            <Pressable
              key={segment.key}
              onPress={() => onChange(segment.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              hitSlop={{ top: 4, bottom: 4 }}
              className="z-10 min-h-10 flex-1 items-center justify-center rounded-lg px-2 py-2"
              style={{ zIndex: 1 }}
            >
              <Text
                numberOfLines={1}
                className={cn(
                  'text-center text-xs',
                  isActive ? 'font-bold' : 'font-semibold',
                  isActive
                    ? isStatusSegment && statusStyle
                      ? statusStyle.textClass
                      : 'text-foreground'
                    : 'text-muted-foreground'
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
