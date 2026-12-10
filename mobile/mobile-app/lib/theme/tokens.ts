/**
 * NAHOM design tokens (JS side).
 *
 * Styling is class-first: screens use NativeWind classes backed by the CSS
 * variables in `global.css`. This file exists for the places a class cannot
 * reach — icon `color` props, SVG fills, StatusBar, animated styles — and for
 * non-colour tokens (spacing, radius, sizes, motion, breakpoints).
 *
 * `palette.light` / `palette.dark` MIRROR the variables in `global.css`.
 * When a colour changes there, change it here too (and vice versa).
 * See NAHOM_DESIGN_SYSTEM.md → "Changing the theme".
 */

export type ColorSchemeName = 'light' | 'dark';

/** Brand constants. These never change with the colour scheme. */
export const brand = {
  orange: '#FF8A24',
  orangeStrong: '#FF7A3D',
  navy: '#101D35',
  navySoft: '#172B4D',
  ivory: '#FFF7F4',
  night: '#0F172A',
  white: '#FFFFFF',
  /** Duotone feature icon system: glyph colour and tile wash. */
  iconInk: '#E87522',
  iconWash: '#FFF1E6',
} as const;

export interface ThemePalette {
  background: string;
  foreground: string;
  card: string;
  popover: string;
  sunken: string;
  primary: string;
  primaryStrong: string;
  /** Orange that is readable as text on the current surface. */
  primaryInk: string;
  /** Text/icon colour on a `primary` fill. */
  onPrimary: string;
  navy: string;
  navySoft: string;
  onNavy: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  /** Placeholder text and decorative icons. */
  subtle: string;
  border: string;
  input: string;
  destructive: string;
  onDestructive: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  danger: string;
  dangerSoft: string;
  /** Scrim behind modals and sheets. */
  overlay: string;
  /** Tint used for shadows. */
  shadow: string;
}

export const palette: Record<ColorSchemeName, ThemePalette> = {
  light: {
    background: '#FFFFFF',
    foreground: '#172033',
    card: '#FFFFFF',
    popover: '#FFFFFF',
    sunken: '#FFF7F4',
    primary: '#FF8A24',
    primaryStrong: '#FF7A3D',
    primaryInk: '#B0510A',
    onPrimary: '#101D35',
    navy: '#101D35',
    navySoft: '#172B4D',
    onNavy: '#FFFFFF',
    secondary: '#FFF7F4',
    secondaryForeground: '#172B4D',
    muted: '#F5F7FA',
    mutedForeground: '#606B7B',
    subtle: '#667085',
    border: '#ECEFF3',
    input: '#DDE2EA',
    destructive: '#C62A2A',
    onDestructive: '#FFFFFF',
    success: '#0E7C50',
    successSoft: '#E6F9F2',
    warning: '#965508',
    warningSoft: '#FFF5E0',
    info: '#1E5FB8',
    infoSoft: '#E2EEFE',
    danger: '#C62A2A',
    dangerSoft: '#FDECEA',
    overlay: 'rgba(16, 29, 53, 0.48)',
    shadow: '#101D35',
  },
  dark: {
    background: '#0F172A',
    foreground: '#F1F5F9',
    card: '#182135',
    popover: '#1D273E',
    sunken: '#0D1321',
    primary: '#FF9533',
    primaryStrong: '#FF8547',
    primaryInk: '#FFAD5C',
    onPrimary: '#101D35',
    navy: '#19233E',
    navySoft: '#232E4D',
    onNavy: '#FFFFFF',
    secondary: '#212C45',
    secondaryForeground: '#E2E8F0',
    muted: '#212C45',
    mutedForeground: '#A0ABBC',
    subtle: '#8A97AF',
    border: '#2A3651',
    input: '#374462',
    destructive: '#D22222',
    onDestructive: '#FFFFFF',
    success: '#4FCB8D',
    successSoft: '#163B2A',
    warning: '#F9B43A',
    warningSoft: '#412C10',
    info: '#63A4F8',
    infoSoft: '#1A2D4D',
    danger: '#F87777',
    dangerSoft: '#431A1A',
    overlay: 'rgba(3, 7, 18, 0.64)',
    shadow: '#000000',
  },
};

/** 4pt spacing grid. Matches Tailwind's default scale (p-4 = 16). */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  /** Horizontal screen gutter (class: `px-screen`). */
  screen: 16,
  /** Gap between screen sections (class: `gap-section`). */
  section: 24,
} as const;

/** Corner radii. Mirrors the Tailwind `rounded-*` scale (base `--radius` = 16). */
export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
} as const;

/** Font families loaded in app/_layout.tsx. */
export const fontFamily = {
  regular: 'HankenGrotesk_400Regular',
  medium: 'HankenGrotesk_500Medium',
  semibold: 'HankenGrotesk_600SemiBold',
  bold: 'HankenGrotesk_700Bold',
  extrabold: 'HankenGrotesk_800ExtraBold',
} as const;

/** Type scale. Mirrors `fontSize` in tailwind.config.js. */
export const fontSize = {
  micro: 10,
  caption: 11.5,
  '2xs': 12,
  xs: 13.5,
  sm: 15.5,
  base: 17,
  lg: 19,
  xl: 21.5,
  '2xl': 25,
  '3xl': 29,
  '4xl': 34,
} as const;

/** Named text roles: use these instead of ad-hoc size/weight pairs. */
export const typography = {
  display: 'text-3xl font-extrabold tracking-tight text-foreground',
  title: 'text-2xl font-bold tracking-tight text-foreground',
  heading: 'text-lg font-bold tracking-tight text-foreground',
  subheading: 'text-base font-semibold text-foreground',
  body: 'text-sm font-medium text-foreground',
  bodyMuted: 'text-sm font-medium text-muted-foreground',
  label: 'text-xs font-semibold text-foreground',
  caption: 'text-2xs font-medium text-muted-foreground',
  overline: 'text-micro font-bold uppercase tracking-widest text-muted-foreground',
} as const;

/** Control and icon sizes (pt). */
export const sizes = {
  /** Minimum touch target on every platform. */
  touch: 44,
  buttonSm: 40,
  button: 48,
  buttonLg: 54,
  input: 52,
  iconXs: 14,
  iconSm: 16,
  icon: 20,
  iconLg: 24,
  iconXl: 28,
  avatarSm: 32,
  avatar: 44,
  avatarLg: 64,
  /** Bottom scroll inset that clears the floating navigation bar. */
  bottomNavClearance: 110,
} as const;

/** Elevation presets for `style` props (class equivalents: shadow-xs … shadow-2xl). */
export const elevation = {
  none: {},
  card: {
    shadowColor: '#101D35',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  raised: {
    shadowColor: '#101D35',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  floating: {
    shadowColor: '#101D35',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 10,
  },
  modal: {
    shadowColor: '#101D35',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.16,
    shadowRadius: 48,
    elevation: 24,
  },
} as const;

/** Animation timing (ms) and spring presets. */
export const motion = {
  duration: {
    instant: 80,
    fast: 120,
    base: 170,
    slow: 220,
    /** Per-item delay for staggered list/section entrances (kept tiny so pages feel instant). */
    stagger: 16,
  },
  spring: {
    /** Press feedback and small controls. */
    snappy: { damping: 18, stiffness: 320, mass: 0.6 },
    /** Sheets, cards, tab indicators. */
    gentle: { damping: 22, stiffness: 180, mass: 0.9 },
  },
  /** Scale applied while a pressable is held. */
  pressScale: 0.97,
} as const;

/** Layout breakpoints (window width, pt). Mirrors `screens` in tailwind.config.js. */
export const breakpoints = {
  phoneXs: 340,
  phoneSm: 360,
  phoneMd: 390,
  phoneLg: 414,
  tablet: 600,
  tabletLg: 900,
  desktop: 1200,
} as const;

/** Max widths for centred content on large screens. */
export const contentWidth = {
  form: 520,
  reading: 720,
  dialog: 480,
  sheet: 640,
} as const;

export const tokens = {
  brand,
  palette,
  spacing,
  radius,
  fontFamily,
  fontSize,
  typography,
  sizes,
  elevation,
  motion,
  breakpoints,
  contentWidth,
} as const;

export default tokens;
