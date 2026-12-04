import React from 'react';
import { View, ViewProps } from 'react-native';
import { Text } from '../ui/text';
import { cn } from '../../lib/utils';

export interface BadgeProps extends ViewProps {
  label: string;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'outline';
  size?: 'sm' | 'md';
  className?: string;
  labelClassName?: string;
}

export const Badge = ({
  label,
  variant = 'default',
  size = 'md',
  className,
  labelClassName,
  ...props
}: BadgeProps) => {
  const variantClasses = {
    default: 'bg-muted',
    primary: 'bg-primary/10',
    success: 'bg-success-soft',
    warning: 'bg-warning-soft',
    error: 'bg-danger-soft',
    outline: 'border border-border bg-transparent',
  };

  const textClasses = {
    default: 'text-foreground',
    primary: 'text-primary-ink',
    success: 'text-success',
    warning: 'text-warning',
    error: 'text-danger',
    outline: 'text-muted-foreground',
  };

  const sizeClasses = {
    sm: 'px-2 py-0.5',
    md: 'px-2.5 py-1',
  };

  const textSizeClasses = {
    sm: 'text-micro',
    md: 'text-2xs',
  };

  return (
    <View
      className={cn(
        'items-center justify-center rounded-full',
        sizeClasses[size],
        variantClasses[variant],
        className
      )}
      {...props}
    >
      <Text
        numberOfLines={1}
        className={cn(
          'font-bold uppercase tracking-wider',
          textSizeClasses[size],
          textClasses[variant],
          labelClassName
        )}
      >
        {label}
      </Text>
    </View>
  );
};
