import { cssInterop } from 'nativewind';
import React from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { Icon } from './icon';
import { Text, TextClassContext } from './text';
import { cn } from '../../lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { usePressScale } from '../../lib/theme/motion';
import { haptics } from '../../lib/theme/haptics';
import { AppLoader } from '@/components/ui/AppLoader';
import { motion } from '../../lib/theme/tokens';
import { useResidentLook } from '@/src/features/persona/residentLook';
import { PURPOSES, PurposeMotion, type ButtonPurpose } from './buttonPurpose';

/**
 * NAHOM Button — the single source of truth for every button in the app.
 *
 * Two families. A **solid** button is a flat fill: no glow and no shadow, so
 * nothing appears to sit behind it. A **quiet** button is
 * glass: a low-opacity tint of either the canvas's own foreground
 * (`secondary`, `outline`, `ghost`, `continue`) or of its semantic colour
 * (`warning`, `info`, `edit`, `*-outline`), over a hairline. Because the tint
 * is an opacity rather than a fixed grey, the same variant adapts to the
 * white canvas and the near-black one without a `dark:` override.
 * `components/common/Button` re-exports this component, so a change to a
 * variant or size here restyles all buttons everywhere.
 *
 * Variant roles:
 *   default / primary         → the one main action on a screen (brand orange, ink label)
 *   navy                      → the ink pill: an equally strong action that is not the
 *                               brand moment (confirm, continue inside a dark panel)
 *   secondary                 → supporting action (white pill on the paper canvas)
 *   outline                   → neutral alternative (hairline, card surface)
 *   ghost / link              → tertiary, inline actions
 *   destructive / stop        → irreversible actions (solid red)
 *   *-outline, edit, warning, info      → tinted contextual actions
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
        default: cn('bg-primary active:bg-primary-strong', Platform.OS === 'web' ? 'hover:bg-primary-strong' : ''),
        primary: cn('bg-primary active:bg-primary-strong', Platform.OS === 'web' ? 'hover:bg-primary-strong' : ''),
        // The ink pill. Near-black in light, lifted charcoal in dark.
        navy: cn('bg-card-ink active:bg-card-ink-soft', Platform.OS === 'web' ? 'hover:bg-card-ink-soft' : ''),
        continue: cn(
          'border border-border bg-foreground/[0.04] active:bg-foreground/[0.09]',
          Platform.OS === 'web' ? 'hover:bg-muted' : ''
        ),
        destructive: cn(
          'bg-destructive active:opacity-90',
          Platform.OS === 'web'
            ? 'hover:opacity-90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40'
            : ''
        ),
        'destructive-outline': cn(
          'border border-danger/35 bg-danger/[0.10] active:bg-danger/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        stop: cn('bg-destructive active:opacity-90', Platform.OS === 'web' ? 'hover:opacity-90' : ''),
        'stop-outline': cn(
          'border border-danger/35 bg-danger/[0.10] active:bg-danger/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        success: cn(
          'bg-success active:opacity-90',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        edit: cn(
          'border border-success/35 bg-success/[0.10] active:bg-success/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        warning: cn(
          'border border-warning/40 bg-warning/[0.12] active:bg-warning/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        'warning-solid': cn(
          'bg-warning active:opacity-90',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        info: cn(
          'border border-info/35 bg-info/[0.10] active:bg-info/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        'info-solid': cn(
          'bg-info active:opacity-90',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        // Kept for the variant union only. There is no purple in the system:
        // it renders as the brand tint so a stray call site stays coherent.
        purple: cn(
          'border border-primary/35 bg-primary/[0.10] active:bg-primary/20',
          Platform.OS === 'web' ? 'hover:opacity-90' : ''
        ),
        outline: cn(
          'border border-input bg-foreground/[0.03] active:bg-foreground/[0.08]',
          Platform.OS === 'web' ? 'hover:bg-foreground/[0.08]' : ''
        ),
        // The secondary action *on an ink card* (wallet hero, dues hero). A
        // plain `secondary` there turns into a grey slab that reads as disabled.
        'on-ink': cn(
          'border border-white/25 bg-white/10 active:bg-white/20',
          Platform.OS === 'web' ? 'hover:bg-white/20' : ''
        ),
        secondary: cn(
          'border border-border bg-foreground/[0.05] active:bg-foreground/[0.10]',
          Platform.OS === 'web' ? 'hover:bg-foreground/[0.10]' : ''
        ),
        ghost: cn('active:bg-foreground/[0.07]', Platform.OS === 'web' ? 'hover:bg-foreground/[0.07]' : ''),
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
    'text-foreground text-center leading-tight text-[1rem] font-bold tracking-tight',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground font-bold',
        primary: 'text-primary-foreground font-bold',
        navy: 'text-card-ink-foreground font-bold',
        continue: 'text-foreground font-bold',
        destructive: 'text-destructive-foreground font-bold',
        'destructive-outline': 'text-destructive font-bold',
        stop: 'text-destructive-foreground font-bold',
        'stop-outline': 'text-destructive font-bold',
        // Not plain white: the dark-mode green is a pale mint, where white
        // text measures 1.9:1. `--success-foreground` is white in light and
        // ink in dark, so a confirm button stays readable in both.
        success: 'text-success-foreground font-bold',
        edit: 'text-success font-bold',
        warning: 'text-warning-ink font-bold',
        'warning-solid': 'text-primary-foreground font-bold',
        info: 'text-info font-bold',
        'info-solid': 'text-info-foreground font-bold',
        purple: 'text-primary-ink font-bold',
        outline: 'text-foreground font-semibold',
        'on-ink': 'text-card-ink-foreground font-bold',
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
const LOADER_TONE: Record<string, 'onPrimary' | 'inverse' | 'onSuccess'> = {
  default: 'onPrimary',
  primary: 'onPrimary',
  navy: 'inverse',
  destructive: 'inverse',
  stop: 'inverse',
  success: 'onSuccess',
  'warning-solid': 'onPrimary',
  'info-solid': 'inverse',
  'on-ink': 'inverse',
};

export interface ButtonProps
  extends React.ComponentPropsWithoutRef<typeof Pressable> {
  variant?: 
    | 'default' 
    | 'continue'
    | 'primary' 
    | 'destructive' 
    | 'destructive-outline'
    | 'on-ink'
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
  /** What the button is for. Residents see that purpose's colour and moving icon; nobody else sees a change. */
  purpose?: ButtonPurpose;
  /** The words to show with a purpose, when the children are more than plain text. */
  purposeLabel?: string;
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
      variant: variantProp,
      size,
      leftIcon: LeftIcon,
      rightIcon: RightIconProp,
      purpose,
      purposeLabel,
      loading: loadingProp,
      isLoading,
      disabled = false,
      textClassName,
      numberOfLines: customNumberOfLines,
      minimumFontScale: customMinimumFontScale,
      adjustsFontSizeToFit: customAdjustsFontSizeToFit,
      children: childrenProp,
      ...props
    },
    ref
  ) => {
    const residentLook = useResidentLook();
    const look = purpose && residentLook ? PURPOSES[purpose] : null;
    const variant = look?.variant ?? variantProp;
    const children = look && purposeLabel ? purposeLabel : childrenProp;
    const RightIcon = look ? undefined : RightIconProp;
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
      <TextClassContext.Provider value={cn(buttonTextVariants({ variant: variant as any, size }), textClassName, look?.text)}>
        <AnimatedPressable
          ref={ref as any}
          disabled={isDisabled}
          className={cn(
            isDisabled && 'opacity-50',
            buttonVariants({ variant: variant as any, size }),
            'min-w-0',
            className,
            minimumTouchTarget,
            look?.box
          )}
          {...props}
          onPressIn={(e) => {
            setPressed(true);
            if (animatePress) pressScale.onPressIn();
            // On press-in, with the scale, so the button feels physical rather
            // than acknowledging after the fact. Destructive actions get the
            // firmer tap; `link` is inline text and stays silent.
            if (!isDisabled) {
              if (variant === 'destructive' || variant === 'stop') haptics.commit();
              else if (variant !== 'link') haptics.tap();
            }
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
              ) : look ? (
                <PurposeMotion motion={look.motion} pressed={pressed}>
                  <Icon as={look.icon} size={iconSize} className={look.text} />
                </PurposeMotion>
              ) : (
                LeftIcon && <Icon as={LeftIcon as LucideIcon} size={iconSize} className={cn(buttonTextVariants({ variant }))} />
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
                <Icon as={RightIcon as LucideIcon} size={iconSize} className={cn(buttonTextVariants({ variant }))} />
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
