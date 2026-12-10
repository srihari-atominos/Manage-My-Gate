import React from 'react';
import { View, ViewProps } from 'react-native';
import { cn } from '../../lib/utils';

export interface CardProps extends ViewProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'outline';
  className?: string;
}

export const Card = ({
  children,
  variant = 'default',
  className,
  ...props
}: CardProps) => {
  const variantClasses = {
    // default: borderless white panel · elevated: lifted · outline: no fill
    default: 'bg-card border border-border/60 shadow-xs',
    elevated: 'bg-card border border-border/60 shadow-md',
    outline: 'bg-transparent border border-border',
  };

  return (
    <View
      className={cn('rounded-2xl overflow-hidden', variantClasses[variant], className)}
      {...props}
    >
      {children}
    </View>
  );
};

export interface CardHeaderProps extends ViewProps {
  className?: string;
}
export const CardHeader = ({ className, ...props }: CardHeaderProps) => (
  <View className={cn('p-4 flex-col gap-1', className)} {...props} />
);

export interface CardContentProps extends ViewProps {
  className?: string;
}
export const CardContent = ({ className, ...props }: CardContentProps) => (
  <View className={cn('p-4 pt-0', className)} {...props} />
);

export interface CardFooterProps extends ViewProps {
  className?: string;
}
export const CardFooter = ({ className, ...props }: CardFooterProps) => (
  <View className={cn('p-4 pt-0 flex-row items-center', className)} {...props} />
);
