import { Icon } from '@/components/ui/icon';
import React from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '../ui/text';
import { Minus, Plus } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface QuantitySelectorProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  className?: string;
}

export const QuantitySelector = ({
  value,
  min = 1,
  max = 99,
  onChange,
  className,
}: QuantitySelectorProps) => {
  const handleDecrement = () => {
    if (value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrement = () => {
    if (value < max) {
      onChange(value + 1);
    }
  };

  return (
    <View
      className={cn(
        'h-touch flex-row items-center overflow-hidden rounded-full bg-muted shrink-0',
        className
      )}
    >
      <Pressable
        onPress={handleDecrement}
        disabled={value <= min}
        className={cn('h-touch w-touch items-center justify-center rounded-full active:bg-border', value <= min && 'opacity-40')}
        accessibilityRole="button"
        accessibilityLabel="Decrease count"
        accessibilityState={{ disabled: value <= min }}
      >
        <Icon as={Minus} size={16} className="text-foreground" />
      </Pressable>

      <View className="h-touch min-w-10 items-center justify-center px-1">
        <Text className="text-sm font-bold text-foreground">
          {value}
        </Text>
      </View>

      <Pressable
        onPress={handleIncrement}
        disabled={value >= max}
        className={cn('h-touch w-touch items-center justify-center rounded-full active:bg-border', value >= max && 'opacity-40')}
        accessibilityRole="button"
        accessibilityLabel="Increase count"
        accessibilityState={{ disabled: value >= max }}
      >
        <Icon as={Plus} size={16} className="text-foreground" />
      </Pressable>
    </View>
  );
};
