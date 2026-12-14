import { cn } from '../../lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, StyleSheet, Text as RNText, TextStyle, type Role } from 'react-native';
import i18n, { I18nContext } from '../../src/utils/i18n';
import {
  DEFAULT_MAX_FONT_SIZE_MULTIPLIER,
  scaleFontSize,
} from '../../src/utils/responsiveTypography';

const textVariants = cva(
  cn(
    'text-foreground font-medium text-left',
    Platform.select({
      web: 'select-text',
    })
  ),
  {
    variants: {
      variant: {
        default: 'text-sm phone-md:text-base',
        // Internal: default styling without a size, used when the caller sets one.
        unsized: '',
        h1: cn(
          'text-center text-2xl phone-md:text-3xl font-extrabold tracking-tight',
          Platform.select({ web: 'scroll-m-20 text-balance' })
        ),
        h2: cn(
          'border-border border-b pb-2 text-xl phone-md:text-2xl font-bold tracking-tight text-left',
          Platform.select({ web: 'scroll-m-20 first:mt-0' })
        ),
        h3: cn(
          'text-lg phone-md:text-xl font-bold tracking-tight text-start',
          Platform.select({ web: 'scroll-m-20' })
        ),
        h4: cn(
          'text-base phone-md:text-lg font-bold tracking-tight text-start',
          Platform.select({ web: 'scroll-m-20' })
        ),
        p: 'mt-2 text-xs phone-md:text-sm leading-relaxed text-start',
        blockquote: 'mt-3 border-s-2 ps-3 italic sm:ps-6 text-start',
        code: cn(
          'bg-muted relative rounded px-[0.35rem] py-[0.2rem] font-mono text-micro phone-md:text-xs font-semibold'
        ),
        lead: 'text-muted-foreground text-sm phone-md:text-base leading-relaxed text-start',
        large: 'text-sm phone-md:text-base font-semibold tracking-tight text-start',
        small: 'text-caption phone-md:text-xs font-medium leading-tight text-start',
        muted: 'text-muted-foreground text-caption phone-md:text-xs leading-normal text-start',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

// An unprefixed font-size class (not a colour or alignment class).
const BASE_SIZE_CLASS = /(^|\s)text-(micro|caption|2xs|xs|sm|base|lg|xl|[2-9]xl|\[\d[\d.]*(px|rem)?\])(?=\s|$)/;
const PHONE_SIZE_CLASS = /(^|\s)phone-md:text-(micro|caption|2xs|xs|sm|base|lg|xl|[2-9]xl)(?=\s|$)/g;

/**
 * Merges variant classes with the caller's. tailwind-merge only replaces classes with the same
 * breakpoint prefix, so the variant's `phone-md:text-*` would otherwise survive a caller's `text-xs`
 * and resize it on every device 390pt and wider.
 */
export function resolveTextClassName(variantClassName: string, ...overrides: (string | false | undefined)[]): string {
  const custom = cn(...overrides);
  const base = BASE_SIZE_CLASS.test(custom)
    ? variantClassName.replace(PHONE_SIZE_CLASS, '$1')
    : variantClassName;
  return cn(base, custom);
}

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  blockquote: Platform.select({ web: 'blockquote' as Role }),
  code: Platform.select({ web: 'code' as Role }),
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  h1: '1',
  h2: '2',
  h3: '3',
  h4: '4',
};

const TextClassContext = React.createContext<string | undefined>(undefined);

/**
 * Matches an explicit font-size utility (text-xs, text-2xl, text-[0.9375rem] ...).
 * The default variant carries a responsive size (`phone-md:text-base`), and a
 * breakpoint class always beats a plain class. Without this check a screen's
 * own `text-2xl` or `text-xs` was silently replaced by 17px on phones >= 390pt,
 * flattening the type hierarchy. When the caller sets a size, theirs wins.
 */
const EXPLICIT_TEXT_SIZE = /(^|\s)([a-z-]+:)*text-(micro|caption|2xs|xs|sm|base|lg|xl|[2-9]xl|\[\d)/;

function translateChildren(node: React.ReactNode): React.ReactNode {
  if (typeof node === 'string') {
    const translated = i18n.translateText(node);
    if (translated === node) return node;

    const leadingWhitespace = node.match(/^\s*/)?.[0] || '';
    const trailingWhitespace = node.match(/\s*$/)?.[0] || '';
    return `${leadingWhitespace}${translated.trim()}${trailingWhitespace}`;
  }
  if (Array.isArray(node)) {
    return React.Children.map(node, (child) => translateChildren(child));
  }
  return node;
}

export type TextProps = React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
    skipTranslate?: boolean;
    noTranslate?: boolean;
    adaptive?: boolean;
  };

function Text({
  className,
  asChild = false,
  variant = 'default',
  children,
  style,
  skipTranslate,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  adaptive = false,
  maxFontSizeMultiplier = DEFAULT_MAX_FONT_SIZE_MULTIPLIER,
  ...props
}: TextProps) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;

  const i18nCtx = React.useContext(I18nContext);
  const [fallbackLang, setFallbackLang] = React.useState(() => i18n.getCurrentLanguage());

  React.useEffect(() => {
    if (!i18nCtx) {
      return i18n.subscribe((newLang) => setFallbackLang(newLang));
    }
  }, [i18nCtx]);

  const currentLang = i18nCtx?.language || fallbackLang;
  const isNonLatin =
    currentLang === 'ar' ||
    currentLang === 'ta' ||
    currentLang === 'hi' ||
    currentLang === 'ml' ||
    currentLang === 'te' ||
    currentLang === 'kn';

  const shouldSkipTranslate =
    skipTranslate || (props as any).noTranslate || (props as any).translate === false;

  const translatedChildren = React.useMemo(() => {
    if (shouldSkipTranslate) {
      return children;
    }
    return translateChildren(children);
  }, [children, currentLang, shouldSkipTranslate]);

  const resolvedStyle = React.useMemo(() => {
    if (!adaptive || !style) return style;
    const flat = StyleSheet.flatten(style) as TextStyle;
    if (flat && typeof flat.fontSize === 'number') {
      return {
        ...flat,
        fontSize: scaleFontSize(flat.fontSize),
        lineHeight: flat.lineHeight ? scaleFontSize(flat.lineHeight) : undefined,
      };
    }
    return style;
  }, [adaptive, style]);

  return (
    <Component
      dir="ltr"
      className={cn(
        textVariants({
          variant:
            (variant ?? 'default') === 'default' &&
            EXPLICIT_TEXT_SIZE.test(`${textClass ?? ''} ${className ?? ''}`)
              ? 'unsized'
              : variant,
        }),
        isNonLatin && 'tracking-normal',
        textClass,
        className
      )}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      style={resolvedStyle}
      numberOfLines={numberOfLines}
      // A caller that sets a minimum scale expects the text to shrink before it truncates.
      adjustsFontSizeToFit={adjustsFontSizeToFit ?? (minimumFontScale !== undefined && typeof numberOfLines === 'number')}
      minimumFontScale={minimumFontScale ?? 0.85}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      {...(props as any)}
    >
      {translatedChildren}
    </Component>
  );
}

export { Text, TextClassContext };
export default Text;
