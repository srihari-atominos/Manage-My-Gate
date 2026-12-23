import { cssInterop } from 'nativewind';
import React from 'react';
import { Text, TextClassContext } from './text';
import { cn } from '../../lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { usePressScale } from '../../lib/theme/motion';
import { AppLoader } from '@/components/ui/AppLoader';
import { motion } from '../../lib/theme/tokens';

/**
 * NAHOM Button — the single source of truth for every button in the app.
 * `components/common/Button` re-exports this component, so a change to a
 * variant or size here restyles all buttons everywhere.
 *
 * Variant roles:
 *   default / primary / navy  → the one main action on a screen (brand orange, navy label)
 *   secondary                 → supporting action (warm tint)
 *   outline                   → neutral alternative (hairline, card surface)
 *   ghost / link              → tertiary, inline actions
 *   destructive / stop        → irreversible actions (solid red)
 *   *-outline, edit, warning, info, purple → tinted contextual actions
 *   success / warning-solid / info-solid   → solid contextual actions
 */
const buttonVariants = cva(
  cn(
    'group flex-row items-center justify-center gap-2 rounded-full shadow-none',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    })
  ),
  {
    variants: {
      variant: {
        default: cn('bg-primary active:bg-primary-strong shadow-xs', Platform.OS === 'web' ? 'hover:bg-primary-strong' : ''),
        primary: cn('bg-primary active:bg-primary-strong shadow-xs', Platform.OS === 'web' ? 'hover:bg-primary-strong' : ''),
        navy: cn('bg-primary active:bg-primary-strong shadow-xs', Platform.OS === 'web' ? 'hover:bg-primary-strong' : ''),
        continue: cn(
          'bg-card active:bg-muted border border-input shadow-xs',
          Platform.OS === 'web' ? 'hover:bg-muted' : ''
        ),
        destructive: cn(
          'bg-destructive active:opacity-90 shadow-xs',
          Platform.OS === 'web'
            ? 'hover:opacity-90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40'
            : ''
        ),
        'destructive-outline': cn(
          'border border-danger/25 bg-danger-soft active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        stop: cn('bg-destructive active:opacity-90 shadow-xs', Platform.OS === 'web' ? 'hover:opacity-90' : ''),
        'stop-outline': cn(
          'border border-danger/25 bg-danger-soft active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        success: cn(
          'bg-emerald-700 active:bg-emerald-800 shadow-xs',
          Platform.OS === 'web' ? 'hover:bg-emerald-800' : ''
        ),
        edit: cn(
          'border border-success/25 bg-success-soft active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        warning: cn(
          'border border-warning/25 bg-warning-soft active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        'warning-solid': cn(
          'bg-amber-700 active:bg-amber-800 shadow-xs',
          Platform.OS === 'web' ? 'hover:bg-amber-800' : ''
        ),
        info: cn(
          'border border-info/25 bg-info-soft active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        'info-solid': cn(
          'bg-blue-600 active:bg-blue-700 shadow-xs',
          Platform.OS === 'web' ? 'hover:bg-blue-700' : ''
        ),
        purple: cn(
          'border border-purple-500/25 bg-purple-50 dark:bg-purple-950/40 active:opacity-80',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        outline: cn(
          'border border-input bg-card active:bg-muted',
          Platform.OS === 'web' ? 'hover:bg-muted' : ''
        ),
        secondary: cn(
          'bg-secondary active:opacity-85',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        ghost: cn('active:bg-muted', Platform.OS === 'web' ? 'hover:bg-muted' : ''),
        link: '',
      },
      size: {
        // Heights come from the control tokens (spacing.control*) and never
        // drop below the 44pt touch target.
        default: cn('min-h-control px-5 py-3 rounded-full', Platform.select({ web: 'has-[>svg]:px-4' })),
        sm: cn('min-h-touch gap-2 rounded-full px-4 py-2', Platform.select({ web: 'has-[>svg]:px-3' })),
        lg: cn('min-h-control-lg rounded-full px-6 py-3', Platform.select({ web: 'has-[>svg]:px-5' })),
        icon: 'h-touch w-touch rounded-full shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn(
    // Buttons are touch targets, not text blocks. Center labels by default so
    // wrapped labels remain visually balanced with their icon and surface.
    'text-foreground text-center leading-tight text-[1rem] font-bold tracking-tight font-sans',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground font-bold',
        primary: 'text-primary-foreground font-bold',
        navy: 'text-primary-foreground font-bold',
        continue: 'text-foreground font-bold',
        destructive: 'text-destructive-foreground font-bold',
        'destructive-outline': 'text-danger font-bold',
        stop: 'text-destructive-foreground font-bold',
        'stop-outline': 'text-danger font-bold',
        success: 'text-white font-bold',
        edit: 'text-success font-bold',
        warning: 'text-warning font-bold',
        'warning-solid': 'text-white font-bold',
        info: 'text-info font-bold',
        'info-solid': 'text-white font-bold',
        purple: 'text-purple-700 dark:text-purple-300 font-bold',
        outline: 'text-foreground font-semibold',
        secondary: 'text-secondary-foreground font-bold',
        ghost: 'text-foreground font-semibold',
        link: cn(
          'text-primary-ink font-bold group-active:underline',
          Platform.select({ web: 'underline-offset-4 hover:underline group-hover:underline' })
        ),
      },
      size: {
        default: '',
        sm: 'text-[0.875rem]',
        lg: 'text-[1.0625rem]',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

// Buttons spring back after a press so every tap feels acknowledged.
const isDisabledFor = (disabled?: boolean | null, a?: boolean, b?: boolean) => Boolean(disabled || a || b);
const BUTTON_PRESS_SCALE = 0.95;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
// NativeWind does not apply `className` to Reanimated components on web (cards and buttons lost their
// size/background there). Map it to `style` explicitly; native already works, so leave it alone.
if (Platform.OS === 'web') {
  cssInterop(AnimatedPressable, { className: 'style' });
}

/** Variants whose loader must contrast with a solid fill. */
const LOADER_TONE: Record<string, 'onPrimary' | 'inverse'> = {
  default: 'onPrimary',
  primary: 'onPrimary',
  navy: 'onPrimary',
  destructive: 'inverse',
  stop: 'inverse',
  success: 'inverse',
  'warning-solid': 'inverse',
  'info-solid': 'inverse',
};

export interface ButtonProps
  extends React.ComponentPropsWithoutRef<typeof Pressable> {
  variant?: 
    | 'default' 
    | 'continue'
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
  leftIcon?: React.ComponentType<{ size?: number; className?: string; color?: string }>;
  rightIcon?: React.ComponentType<{ size?: number; className?: string; color?: string }>;
  loading?: boolean;
  isLoading?: boolean;
  textClassName?: string;
  numberOfLines?: number;
  minimumFontScale?: number;
  adjustsFontSizeToFit?: boolean;
}

const Button = React.forwardRef<React.ElementRef<typeof Pressable>, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      leftIcon: LeftIcon,
      rightIcon: RightIcon,
      loading: loadingProp,
      isLoading,
      disabled = false,
      textClassName,
      numberOfLines: customNumberOfLines,
      minimumFontScale: customMinimumFontScale,
      adjustsFontSizeToFit: customAdjustsFontSizeToFit,
      children,
      ...props
    },
    ref
  ) => {
    const reduceMotion = useReducedMotion();
    const [pressed, setPressed] = React.useState(false);
    const pressScale = usePressScale(BUTTON_PRESS_SCALE);
    const animatePress = !isDisabledFor(disabled, loadingProp, isLoading) && variant !== 'link' && !reduceMotion;
    const loading = loadingProp || isLoading || false;
    const isDisabled = disabled || loading;
    const iconSize = size === 'sm' ? 16 : size === 'lg' ? 20 : 18;
    const minimumTouchTarget = variant === 'link'
      ? ''
      : size === 'icon'
        ? 'min-h-11 min-w-11'
        : 'min-h-11';

    return (
      <TextClassContext.Provider value={cn(buttonTextVariants({ variant: variant as any, size }), textClassName)}>
        <AnimatedPressable
          ref={ref as any}
          disabled={isDisabled}
          className={cn(
            isDisabled && 'opacity-50',
            buttonVariants({ variant: variant as any, size }),
            'min-w-0',
            className,
            minimumTouchTarget
          )}
          {...props}
          onPressIn={(e) => {
            setPressed(true);
            if (animatePress) pressScale.onPressIn();
            props.onPressIn?.(e);
          }}
          onPressOut={(e) => {
            setPressed(false);
            pressScale.onPressOut();
            props.onPressOut?.(e);
          }}
          // Plain object styles (not a style function) so NativeWind className interop keeps working.
          style={[
            typeof props.style === 'function' ? props.style({ pressed } as any) : props.style,
            // Spring press feedback (usePressScale honours Reduce Motion); none when disabled/loading/link.
            animatePress ? pressScale.animatedStyle : null,
          ] as any}
          role={"button"}
          accessibilityRole={"button"}
          accessibilityState={{
            ...(props.accessibilityState || {}),
            disabled: isDisabled,
            ...(loading ? { busy: true } : {}),
          }}
        >
          {(state) => (
            <>
              {loading ? (
                <AppLoader variant="inline" tone={LOADER_TONE[variant || 'default'] ?? 'default'} />
              ) : (
                LeftIcon && <LeftIcon size={iconSize} className={cn(buttonTextVariants({ variant }))} />
              )}
              {(() => {
                const effectiveNumberOfLines = customNumberOfLines ?? 1;
                const effectiveFontScale = customMinimumFontScale ?? 0.85;
                const shouldAdjustFont = customAdjustsFontSizeToFit ?? false;

                if (typeof children === 'function') {
                  return children(state);
                }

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
                      className="text-center shrink"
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
                          className="text-center shrink"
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
              })()}
              {!loading && RightIcon && (
                <RightIcon size={iconSize} className={cn(buttonTextVariants({ variant }))} />
              )}
            </>
          )}
        </AnimatedPressable>
      </TextClassContext.Provider>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonTextVariants, buttonVariants };
export default Button;
