import React from 'react';
import { View, Text } from 'react-native';
import { cn } from '../../lib/utils';
// Note: In real app, we would use @react-native-community/slider
// import Slider from '@react-native-community/slider';

export interface SliderInputProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
}

export const SliderInput = ({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  className,
}: SliderInputProps) => {
  // Mock structural implementation of a slider
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <View className={cn('w-full py-2', className)}>
      <View className="flex-row items-center justify-between mb-2">
        {Boolean(label) && (
          <Text className="font-sans text-xs font-semibold text-foreground">
            {label}
          </Text>
        )}
        <Text className="font-sans text-sm font-bold text-primary-ink">
          {value}
        </Text>
      </View>

      <View className="h-11 justify-center">
        {/* Track */}
        <View className="absolute left-0 right-0 h-1.5 rounded-full bg-sunken" />

        {/* Filled Track */}
        <View
          className="absolute left-0 h-1.5 rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />

        {/* Thumb */}
        <View
          className="absolute h-6 w-6 rounded-full border border-border bg-card shadow-md"
          style={{ left: `${Math.max(0, percent - 5)}%` }} // Adjust for thumb width approximation
        />
      </View>
    </View>
  );
};
