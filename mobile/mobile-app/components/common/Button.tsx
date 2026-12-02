import React, { forwardRef } from 'react';
import { Pressable, View, PressableProps } from 'react-native';
import { Text, TextClassContext } from '../ui/text';
import { LucideIcon } from 'lucide-react-native';
import { cn } from '../../lib/utils';

export interface ButtonProps extends PressableProps {
  children: React.ReactNode;
  variant?: 
    | 'default' 
    | 'primary' 
    | 'destructive' 
    | 'destructive-outline'
    | 'stop'
    | 'stop-outline'
    | 'success'
    | 'edit'
    | 'warning'
    | 'warning-solid'
    | 'info'
    | 'info-solid'
    | 'purple'
    | 'navy'
    | 'outline' 
    | 'secondary' 
    | 'ghost' 
    | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
  loading?: boolean;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
  textClassName?: string;
  numberOfLines?: number;
  minimumFontScale?: number;
  adjustsFontSizeToFit?: boolean;
}

export const Button = forwardRef<React.ComponentRef<typeof View>, ButtonProps>(
  (
    {
      children,
      variant = 'default',
      size = 'default',
      leftIcon: LeftIcon,
      rightIcon: RightIcon,
      loading: loadingProp,
      isLoading,
      disabled = false,
      className,
      textClassName,
      numberOfLines,
      minimumFontScale,
      adjustsFontSizeToFit: customAdjustsFontSizeToFit,
      ...props
    },
    ref
  ) => {
    const loading = loadingProp || isLoading || false;
    const variantClasses = {
      default: 'bg-primary border border-primary/90 shadow-xs',
      primary: 'bg-primary border border-primary/90 shadow-xs',
      destructive: 'bg-rose-600 active:bg-rose-700 shadow-xs',
      'destructive-outline': 'border border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 shadow-xs',
      stop: 'bg-rose-600 active:bg-rose-700 shadow-xs',
      'stop-outline': 'border border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 shadow-xs',
      success: 'bg-emerald-600 active:bg-emerald-700 shadow-xs',
      edit: 'border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 shadow-xs',
      warning: 'border border-amber-500/40 bg-amber-50 dark:bg-amber-950/40 shadow-xs',
      'warning-solid': 'bg-amber-600 active:bg-amber-700 shadow-xs',
      info: 'border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 shadow-xs',
      'info-solid': 'bg-blue-600 active:bg-blue-700 shadow-xs',
      purple: 'border border-purple-500/40 bg-purple-50 dark:bg-purple-950/40 shadow-xs',
      navy: 'bg-primary active:opacity-90 shadow-xs',
      outline: 'border border-primary/30 dark:border-border/80 bg-card shadow-xs',
      secondary: 'bg-secondary active:bg-secondary/80 shadow-xs',
      ghost: 'bg-transparent active:bg-primary/10',
      link: 'bg-transparent underline-offset-4',
    };

    const textClasses = {
      default: 'text-primary-foreground',
      primary: 'text-primary-foreground',
      destructive: 'text-white font-bold',
      'destructive-outline': 'text-rose-600 dark:text-rose-400 font-bold',
      stop: 'text-white font-bold',
      'stop-outline': 'text-rose-600 dark:text-rose-400 font-bold',
      success: 'text-white font-bold',
      edit: 'text-emerald-700 dark:text-emerald-400 font-bold',
      warning: 'text-amber-700 dark:text-amber-400 font-bold',
      'warning-solid': 'text-white font-bold',
      info: 'text-blue-700 dark:text-blue-400 font-bold',
      'info-solid': 'text-white font-bold',
      purple: 'text-purple-700 dark:text-purple-400 font-bold',
      navy: 'text-white font-bold',
      outline: 'text-primary dark:text-foreground font-semibold',
      secondary: 'text-secondary-foreground font-bold',
      ghost: 'text-primary dark:text-foreground font-semibold',
      link: 'text-primary underline',
    };

    const sizeClasses = {
      // Every mobile action keeps the 44pt minimum touch target. Visual density
      // is preserved through padding and typography, not undersized press areas.
      default: 'min-h-11 px-4 py-2 rounded-xl',
      sm: 'min-h-11 rounded-lg px-3 py-1.5',
      lg: 'min-h-12 rounded-xl px-6 py-2.5',
      icon: 'h-11 w-11 rounded-xl shrink-0',
    };

    const isDisabled = disabled || loading;
    const minimumTouchTarget = variant === 'link'
      ? ''
      : size === 'icon'
        ? 'min-h-11 min-w-11'
        : 'min-h-11';

    const foregroundClass = cn(
      'text-center leading-tight',
      textClasses[variant],
      textClassName
    );

    return (
      <TextClassContext.Provider value={foregroundClass}>
        <Pressable
          ref={ref}
          disabled={isDisabled}
          className={cn(
            'flex-row items-center justify-center min-w-0 overflow-hidden',
            variantClasses[variant],
            sizeClasses[size],
            isDisabled && 'opacity-50',
            className,
            minimumTouchTarget
          )}
          role="button"
          accessibilityRole="button"
          accessibilityState={{
            ...(props.accessibilityState || {}),
            disabled: isDisabled,
            ...(loading ? { busy: true } : {}),
          }}
          {...props}
        >
          {({ pressed }) => {
            const renderChildren = () => {
              if (loading) {
                return (
                  <Text
                    numberOfLines={1}
                    className={cn('text-center leading-tight text-sm font-semibold shrink', foregroundClass)}
                  >
                    Loading...
                  </Text>
                );
              }

              if (typeof children === 'function') {
                return (children as any)({ pressed });
              }

              const effectiveNumberOfLines = numberOfLines ?? 1;
              const effectiveFontScale = minimumFontScale ?? 0.85;
              const shouldAdjustFont = customAdjustsFontSizeToFit ?? false;

              if (
                typeof children === 'string' ||
                typeof children === 'number' ||
                (Array.isArray(children) &&
                  children.every(
                    (c) => c == null || typeof c === 'string' || typeof c === 'number' || typeof c === 'boolean'
                  ))
              ) {
                return (
                  <Text
                    adjustsFontSizeToFit={shouldAdjustFont}
                    minimumFontScale={effectiveFontScale}
                    numberOfLines={effectiveNumberOfLines}
                    className={cn('text-center leading-tight text-sm font-semibold shrink', foregroundClass)}
                  >
                    {children}
                  </Text>
                );
              }

              if (Array.isArray(children)) {
                return React.Children.map(children, (child) => {
                  if (typeof child === 'string' || typeof child === 'number') {
                    return (
                      <Text
                        adjustsFontSizeToFit={shouldAdjustFont}
                        minimumFontScale={effectiveFontScale}
                        numberOfLines={effectiveNumberOfLines}
                        className={cn('text-center leading-tight text-sm font-semibold shrink', foregroundClass)}
                      >
                        {child}
                      </Text>
                    );
                  }
                  if (React.isValidElement(child) && (child.type === Text || (child.type as any)?.displayName === 'Text')) {
                    return React.cloneElement(child as React.ReactElement<any>, {
                      adjustsFontSizeToFit: (child.props as any).adjustsFontSizeToFit ?? shouldAdjustFont,
                      minimumFontScale: (child.props as any).minimumFontScale ?? effectiveFontScale,
                      numberOfLines: (child.props as any).numberOfLines ?? effectiveNumberOfLines,
                      className: cn('text-center shrink', (child.props as any).className),
                    });
                  }
                  return child;
                });
              }

              if (React.isValidElement(children) && (children.type === Text || (children.type as any)?.displayName === 'Text')) {
                return React.cloneElement(children as React.ReactElement<any>, {
                  adjustsFontSizeToFit: (children.props as any).adjustsFontSizeToFit ?? shouldAdjustFont,
                  minimumFontScale: (children.props as any).minimumFontScale ?? effectiveFontScale,
                  numberOfLines: (children.props as any).numberOfLines ?? effectiveNumberOfLines,
                  className: cn('text-center shrink', (children.props as any).className),
                });
              }

              return children;
            };

            return (
              <View className={cn('flex-row items-center justify-center min-w-0 max-w-full shrink overflow-hidden px-1', pressed && variant !== 'link' && 'opacity-80')}>
                {LeftIcon && !loading && (
                  <LeftIcon size={16} className={cn('me-1.5 shrink-0', textClasses[variant])} />
                )}
                {renderChildren()}
                {RightIcon && !loading && (
                  <RightIcon size={16} className={cn('ms-1.5 shrink-0', textClasses[variant])} />
                )}
              </View>
            );
          }}
        </Pressable>
      </TextClassContext.Provider>
    );
  }
);
Button.displayName = 'Button';
