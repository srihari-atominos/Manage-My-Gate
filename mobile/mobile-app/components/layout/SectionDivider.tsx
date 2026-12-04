import React from 'react';
import { View, Text, ViewProps } from 'react-native';
import { cn } from '../../lib/utils';

export interface SectionDividerProps extends ViewProps {
  label?: string;
  className?: string;
  lineClassName?: string;
  labelClassName?: string;
}

export const SectionDivider = ({
  label,
  className,
  lineClassName,
  labelClassName,
  ...props
}: SectionDividerProps) => {
  if (!label) {
    return (
      <View
        className={cn('h-px w-full bg-border', className)}
        {...props}
      />
    );
  }

  return (
    <View
      className={cn('my-4 flex-row items-center justify-center', className)}
      {...props}
    >
      <View className={cn('h-px flex-1 bg-border', lineClassName)} />
      <Text
        className={cn(
          'mx-4 font-sans text-2xs font-semibold uppercase tracking-wider text-muted-foreground',
          labelClassName
        )}
      >
        {label}
      </Text>
      <View className={cn('h-px flex-1 bg-border', lineClassName)} />
    </View>
  );
};
