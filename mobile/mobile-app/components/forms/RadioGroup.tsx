import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { cn } from '../../lib/utils';

export interface RadioOption {
  label: string;
  value: string;
  description?: string;
}

export interface RadioGroupProps {
  options: RadioOption[];
  value: string;
  onValueChange: (value: string) => void;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export const RadioGroup = ({
  options,
  value,
  onValueChange,
  orientation = 'vertical',
  className,
}: RadioGroupProps) => {
  return (
    <View
      className={cn(
        'flex',
        orientation === 'horizontal' ? 'flex-row flex-wrap gap-x-6 gap-y-1' : 'flex-col gap-1',
        className
      )}
      accessibilityRole="radiogroup"
    >
      {options.map((option) => {
        const isSelected = value === option.value;

        return (
          <Pressable
            key={option.value}
            className={cn(
              'min-h-touch flex-row items-center active:opacity-80',
              orientation === 'vertical' && 'w-full'
            )}
            onPress={() => onValueChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={option.label}
          >
            <View
              className={cn(
                'h-[1.375rem] w-[1.375rem] items-center justify-center rounded-full border-[1.5px] bg-card',
                isSelected ? 'border-primary' : 'border-input'
              )}
            >
              {isSelected && <View className="h-3 w-3 rounded-full bg-primary" />}
            </View>
            <View className={cn('ms-3', orientation === 'vertical' && 'min-w-0 flex-1')}>
              <Text className="font-sans text-sm font-medium text-foreground">
                {option.label}
              </Text>
              {option.description && (
                <Text className="mt-0.5 font-sans text-xs text-muted-foreground">
                  {option.description}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};
