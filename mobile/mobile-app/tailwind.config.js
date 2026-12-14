const { hairlineWidth } = require('nativewind/theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  // .js/.jsx are included: several routes (notices, polls, community-engagement) are
  // plain JSX and their classes were previously never generated.
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      // Breakpoints (window width). Mirrors lib/theme/tokens.ts `breakpoints`.
      screens: {
        'phone-xs': '340px',
        'phone-sm': '360px',
        'phone-md': '390px',
        'phone-lg': '414px',
        tablet: '600px',
        'tablet-lg': '900px',
        desktop: '1200px',
      },
      fontSize: {
        // Micro scale tokens for compact badges, timestamps, and secondary tags
        micro: ['0.625rem', { lineHeight: '0.875rem' }],
        caption: ['0.71875rem', { lineHeight: '0.9375rem' }],
        // Sizes are in rem (16 = 1rem) so iPad can scale them: see src/utils/uiScale.ts.
        // Readable mobile scale: standard text is intentionally 8-12% larger
        // than the browser defaults while retaining space for touch controls.
        '2xs': ['0.75rem', { lineHeight: '1rem' }],
        xs: ['0.84375rem', { lineHeight: '1.125rem' }],
        sm: ['0.96875rem', { lineHeight: '1.3125rem' }],
        base: ['1.0625rem', { lineHeight: '1.4375rem' }],
        lg: ['1.1875rem', { lineHeight: '1.5625rem' }],
        xl: ['1.34375rem', { lineHeight: '1.6875rem' }],
        '2xl': ['1.5625rem', { lineHeight: '1.875rem' }],
        '3xl': ['1.8125rem', { lineHeight: '2.1875rem' }],
        '4xl': ['2.125rem', { lineHeight: '2.5rem' }],
      },
      fontFamily: {
        sans: ['HankenGrotesk_400Regular', 'sans-serif'],
        medium: ['HankenGrotesk_500Medium', 'sans-serif'],
        semibold: ['HankenGrotesk_600SemiBold', 'sans-serif'],
        bold: ['HankenGrotesk_700Bold', 'sans-serif'],
        extrabold: ['HankenGrotesk_800ExtraBold', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          // Gradient partner / pressed tone for the brand orange.
          strong: 'hsl(var(--primary-strong))',
          // Orange that meets text contrast on the current surface. Use for
          // orange *text* and links; keep `primary` for fills, icons and tints.
          ink: 'hsl(var(--primary-ink))',
        },
        navy: {
          DEFAULT: 'hsl(var(--navy))',
          soft: 'hsl(var(--navy-soft))',
          foreground: 'hsl(var(--navy-foreground))',
        },
        sunken: 'hsl(var(--surface-sunken))',
        // Theme-aware semantic colours. Prefer these over raw palette classes
        // (emerald/amber/rose/blue): they flip correctly in dark mode.
        success: { DEFAULT: 'hsl(var(--success))', soft: 'hsl(var(--success-soft))' },
        warning: { DEFAULT: 'hsl(var(--warning))', soft: 'hsl(var(--warning-soft))' },
        info: { DEFAULT: 'hsl(var(--info))', soft: 'hsl(var(--info-soft))' },
        danger: { DEFAULT: 'hsl(var(--danger))', soft: 'hsl(var(--danger-soft))' },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // NOTE: the former `brand.*` palette was removed in Phase 1. It had zero
        // `*-brand-*` class usages and hardcoded the stale Theme-1 navy (#172B70),
        // which made it look like a live brand source when nothing consumed it.
        // Brand colour lives in global.css (`--primary`) and is reached via
        // `bg-primary` / `text-primary` / `border-primary`.
        status: {
          success: { DEFAULT: '#10b981', light: '#dcfce7', foreground: '#059669', dark: '#34d399' }, /* Emerald */
          warning: { DEFAULT: '#f59e0b', light: '#fef3c7', foreground: '#d97706', dark: '#fbbf24' }, /* Amber */
          danger:  { DEFAULT: '#f43f5e', light: '#ffe4e6', foreground: '#e11d48', dark: '#fb7185' }, /* Rose */
          info:    { DEFAULT: '#245fa8', light: '#dbeafe', foreground: '#172b70', dark: '#60a5fa' }, /* Royal / Navy */
          neutral: { DEFAULT: '#71717a', light: '#f4f4f5', foreground: '#52525b', dark: '#a1a1aa' }, /* Zinc */
          critical:{ DEFAULT: '#51418f', light: '#f5f3ff', foreground: '#51418f', dark: '#a78bfa' }, /* NAHOM Indigo */
          gold:    { DEFAULT: '#c5a059', light: '#fbf7ee', foreground: '#997328', dark: '#d4af37' }, /* Champagne */
        },
      },
      // Text-only overrides: fills keep the brighter tone, labels get the shade
      // that meets 4.5:1.
      textColor: {
        warning: { DEFAULT: 'hsl(var(--warning-ink))', soft: 'hsl(var(--warning-soft))' },
        destructive: {
          DEFAULT: 'hsl(var(--danger))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
      },
      borderRadius: {
        '3xl': 'calc(var(--radius) + 8px)',
        '2xl': 'calc(var(--radius) + 4px)',
        xl: 'var(--radius)',
        lg: 'calc(var(--radius) - 4px)',
        md: 'calc(var(--radius) - 6px)',
        sm: 'calc(var(--radius) - 8px)',
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
      // Elevation scale. Shadows are tinted with the brand navy rather than
      // black so depth reads as soft and warm on the ivory canvas.
      // 2xs/xs: resting cards · sm/md: raised cards, sticky bars ·
      // lg/xl: floating controls (FAB, nav bar) · 2xl: modals and sheets.
      boxShadow: {
        '2xs': '0 1px 2px rgba(16, 29, 53, 0.04)',
        xs: '0 1px 3px rgba(16, 29, 53, 0.06)',
        sm: '0 2px 8px rgba(16, 29, 53, 0.06)',
        md: '0 4px 14px rgba(16, 29, 53, 0.08)',
        lg: '0 8px 24px rgba(16, 29, 53, 0.10)',
        xl: '0 12px 32px rgba(16, 29, 53, 0.12)',
        '2xl': '0 20px 48px rgba(16, 29, 53, 0.16)',
        // Brand glow reserved for the primary call to action.
        cta: '0 8px 20px rgba(255, 138, 36, 0.28)',
      },
      // Layout rhythm tokens: px-screen, gap-section, min-h-touch, h-control…
      spacing: {
        screen: '1rem',
        section: '1.5rem',
        touch: '2.75rem',
        'control-sm': '2.5rem',
        control: '3rem',
        'control-lg': '3.375rem',
        '0.2': '0.05rem',
        '4.5': '1.125rem',
        '7.5': '1.875rem',
        '9.5': '2.375rem',
        '18': '4.5rem',
      },
      transitionDuration: {
        instant: '90ms',
        fast: '160ms',
        base: '240ms',
        slow: '360ms',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  future: {
    hoverOnlyWhenSupported: true,
  },
  plugins: [require('tailwindcss-animate')],
};
