import React from 'react';
import { Pressable, PressableProps, View } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface IconButtonProps extends PressableProps {
  icon: LucideIcon;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline';
  disabled?: boolean;
  className?: string;
  iconClassName?: string;
}

export const IconButton = ({
  icon: Icon,
  size = 'md',
  variant = 'default',
  disabled = false,
  className,
  iconClassName,
  ...props
}: IconButtonProps) => {
  const sizeClasses = {
    // Icon-only controls keep the same 44pt minimum target as other mobile actions.
    sm: 'h-11 w-11',
    md: 'h-11 w-11',
    lg: 'h-12 w-12',
  };

  const iconSizes = {
    sm: 16,
    md: 20,
    lg: 24,
  };

  const variantClasses = {
    default: 'bg-card border border-border/60 shadow-xs active:bg-muted',
    primary: 'bg-primary active:bg-primary-strong',
    secondary: 'bg-secondary active:opacity-85',
    outline: 'bg-card border border-input active:bg-muted',
    ghost: 'bg-transparent active:bg-muted',
    destructive: 'bg-destructive active:opacity-90',
  };

  const iconColors = {
    default: 'text-foreground',
    primary: 'text-primary-foreground',
    secondary: 'text-secondary-foreground',
    outline: 'text-foreground',
    ghost: 'text-foreground',
    destructive: 'text-destructive-foreground',
  };

  return (
    <Pressable
      className={cn(
        'items-center justify-center rounded-full',
        sizeClasses[size],
        variantClasses[variant],
        disabled && 'opacity-50',
        className
      )}
      disabled={disabled}
      {...props}
      accessibilityRole={"button"}
      accessibilityState={{
        ...(props.accessibilityState || {}),
        disabled,
      }}
    >
      {({ pressed }) => (
        <View className={cn(pressed && 'opacity-70')}>
          <Icon
            size={iconSizes[size]}
            className={cn(iconColors[variant], iconClassName)}
          />
        </View>
      )}
    </Pressable>
  );
};
