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
        // The surface for things that genuinely float above the page.
        elevated: 'hsl(var(--elevated))',
        'border-strong': 'hsl(var(--border-strong))',
        // Theme-aware semantic colours. Prefer these over raw palette classes
        // (emerald/amber/rose/blue): they flip correctly in dark mode.
        success: { DEFAULT: 'hsl(var(--success))', foreground: 'hsl(var(--success-foreground))', soft: 'hsl(var(--success-soft))' },
        warning: { DEFAULT: 'hsl(var(--warning))', soft: 'hsl(var(--warning-soft))' },
        info: { DEFAULT: 'hsl(var(--info))', foreground: 'hsl(var(--info-foreground))', soft: 'hsl(var(--info-soft))' },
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
          // Near-black panel for hero cards and feature tiles. Reads as the
          // strongest surface in light mode and as a lifted one in dark.
          ink: 'hsl(var(--card-ink))',
          'ink-soft': 'hsl(var(--card-ink-soft))',
          'ink-foreground': 'hsl(var(--card-ink-foreground))',
        },
        // High-contrast "selected" pill: dark on light, light on dark.
        chip: {
          DEFAULT: 'hsl(var(--chip))',
          foreground: 'hsl(var(--chip-foreground))',
          track: 'hsl(var(--chip-track))',
        },
        // NOTE: the former `brand.*` palette was removed in Phase 1. It had zero
        // `*-brand-*` class usages and hardcoded the stale Theme-1 navy (#172B70),
        // which made it look like a live brand source when nothing consumed it.
        // Brand colour lives in global.css (`--primary`) and is reached via
        // `bg-primary` / `text-primary` / `border-primary`.
        // `status.*` used to be a second, hardcoded palette (emerald / amber /
        // rose / royal) that sat beside the theme and drifted from it, and did
        // not follow light and dark. It now resolves to the same semantic
        // tokens as `bg-success`, `bg-warning` and friends, so a `status-*`
        // class and its token twin can never disagree again. The `critical`
        // and `gold` accents were unused and are gone.
        status: {
          success: {
            DEFAULT: 'hsl(var(--success))',
            light: 'hsl(var(--success-soft))',
            foreground: 'hsl(var(--success))',
            dark: 'hsl(var(--success))',
          },
          warning: {
            DEFAULT: 'hsl(var(--warning))',
            light: 'hsl(var(--warning-soft))',
            foreground: 'hsl(var(--warning-ink))',
            dark: 'hsl(var(--warning))',
          },
          danger: {
            DEFAULT: 'hsl(var(--danger))',
            light: 'hsl(var(--danger-soft))',
            foreground: 'hsl(var(--danger))',
            dark: 'hsl(var(--danger))',
          },
          info: {
            DEFAULT: 'hsl(var(--info))',
            light: 'hsl(var(--info-soft))',
            foreground: 'hsl(var(--info))',
            dark: 'hsl(var(--info))',
          },
          neutral: {
            DEFAULT: 'hsl(var(--muted-foreground))',
            light: 'hsl(var(--muted))',
            foreground: 'hsl(var(--muted-foreground))',
            dark: 'hsl(var(--muted-foreground))',
          },
        },
      },
      // Text-only overrides: fills keep the brighter tone, labels get the shade
      // that meets 4.5:1.
      textColor: {
        // `text-primary` is the readable orange, `bg-primary` the bright one.
        // The bright fill is 2.4:1 as text or an icon on white, so the text
        // utility resolves to the ink shade and cannot be got wrong.
        primary: {
          DEFAULT: 'hsl(var(--primary-ink))',
          foreground: 'hsl(var(--primary-foreground))',
          strong: 'hsl(var(--primary-strong))',
          ink: 'hsl(var(--primary-ink))',
        },
        warning: { DEFAULT: 'hsl(var(--warning-ink))', soft: 'hsl(var(--warning-soft))' },
        destructive: {
          DEFAULT: 'hsl(var(--danger))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
      },
      borderRadius: {
        '4xl': 'calc(var(--radius) + 14px)',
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
      // Elevation scale. Every shadow carries a downward offset and a wide,
      // soft blur, tinted with the ink so a card looks lifted off the paper
      // canvas rather than outlined on it.
      // 2xs/xs: resting cards · sm/md: raised cards, sticky bars ·
      // lg/xl: floating controls (FAB, nav bar) · 2xl: modals and sheets.
      // The app is flat: content groups are drawn with hairlines, not lifted
      // off the page. The small steps are deliberately `none` so the hundreds
      // of existing `shadow-sm` / `shadow-xs` call sites simply stop casting
      // instead of needing to be hunted down. Keep lg and up for the things
      // that genuinely float: the dock, sheets, dialogs, menus.
      boxShadow: {
        '2xs': 'none',
        xs: 'none',
        sm: 'none',
        md: '0 4px 16px rgba(20, 22, 26, 0.06)',
        lg: '0 10px 30px rgba(20, 22, 26, 0.09)',
        xl: '0 16px 40px rgba(20, 22, 26, 0.11)',
        '2xl': '0 28px 64px rgba(20, 22, 26, 0.16)',
        // Brand glow reserved for the primary call to action.
        // Coloured glows. A solid button carries the glow of its own colour,
        // so the surface it sits on picks up a trace of it instead of a grey
        // drop shadow that reads as dirt on a white canvas.
        cta: '0 10px 24px rgba(255, 138, 36, 0.32)',
        'glow-ink': '0 10px 24px rgba(20, 22, 26, 0.26)',
        'glow-danger': '0 10px 24px rgba(180, 36, 36, 0.28)',
        'glow-success': '0 10px 24px rgba(21, 128, 61, 0.24)',
        'glow-warning': '0 10px 24px rgba(217, 119, 6, 0.26)',
        'glow-info': '0 10px 24px rgba(37, 99, 235, 0.24)',
        // An ink panel casts a deeper, cooler shadow than a white card.
        ink: '0 14px 36px rgba(20, 22, 26, 0.22)',
      },
      // Layout rhythm tokens: px-screen, gap-section, min-h-touch, h-control…
      spacing: {
        // 1rem, because that is the gutter the screens themselves use (px-4,
        // and ScreenShell's own body). At 1.25rem the chrome — headers, sheets,
        // nav — sat 4px wider than the content under it on every screen.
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
