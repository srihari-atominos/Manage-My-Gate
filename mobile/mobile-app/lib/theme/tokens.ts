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
  /** Near-black "ink" used for hero panels, feature tiles and selected pills. */
  ink: '#14161A',
  inkSoft: '#1E232B',
  /** Legacy aliases: navy is now the ink panel. Kept so call sites keep working. */
  navy: '#14161A',
  navySoft: '#1E232B',
  paper: '#F3F3F0',
  ivory: '#FFF7F4',
  night: '#0B0D10',
  white: '#FFFFFF',
  /** Duotone feature icon system: glyph colour and tile wash. */
  iconInk: '#C25A0E',
  iconWash: '#FCEEE1',
} as const;

export interface ThemePalette {
  background: string;
  foreground: string;
  /** Equals `background`: content groups are flat, drawn with hairlines. */
  card: string;
  /** For the few things that genuinely float: dock, sheets, menus. */
  elevated: string;
  popover: string;
  sunken: string;
  /** Near-black panel for hero cards and feature tiles. */
  cardInk: string;
  /** A raised block sitting inside an ink panel. */
  cardInkSoft: string;
  onCardInk: string;
  /** High-contrast "selected" pill (segmented tabs, active filters). */
  chip: string;
  onChip: string;
  /** The rail a chip slides along. */
  chipTrack: string;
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
  /** A heavier hairline for the outer boundary of a grouped section. */
  borderStrong: string;
  input: string;
  destructive: string;
  onDestructive: string;
  success: string;
  successForeground: string;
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
    foreground: '#171C26',
    card: '#FFFFFF',
    elevated: '#FFFFFF',
    popover: '#FFFFFF',
    sunken: '#F7F8F9',
    cardInk: '#14161A',
    cardInkSoft: '#1E232B',
    onCardInk: '#FFFFFF',
    chip: '#14161A',
    onChip: '#FFFFFF',
    chipTrack: '#FFFFFF',
    primary: '#FF8A24',
    primaryStrong: '#FF7A3D',
    primaryInk: '#9B4708',
    onPrimary: '#101D35',
    navy: '#14161A',
    navySoft: '#1E232B',
    onNavy: '#FFFFFF',
    secondary: '#F4F5F7',
    secondaryForeground: '#14161A',
    muted: '#F4F5F7',
    mutedForeground: '#59616F',
    subtle: '#5F6775',
    border: '#E1E4E9',
    borderStrong: '#CFD4DC',
    input: '#D3D8DE',
    destructive: '#B42424',
    onDestructive: '#FFFFFF',
    success: '#0C7249',
    successForeground: '#FFFFFF',
    successSoft: '#E3F5EC',
    warning: '#7E4707',
    warningSoft: '#FAEFDD',
    info: '#1C5AAF',
    infoSoft: '#E4ECF8',
    danger: '#B42424',
    dangerSoft: '#FAE8E4',
    overlay: 'rgba(16, 18, 22, 0.52)',
    shadow: '#14161A',
  },
  dark: {
    background: '#0E0F11',
    foreground: '#F3F4F6',
    card: '#0E0F11',
    elevated: '#1B1D21',
    popover: '#1B1D21',
    sunken: '#16181B',
    cardInk: '#2E3135',
    cardInkSoft: '#3C4046',
    onCardInk: '#FFFFFF',
    chip: '#F3F4F6',
    onChip: '#14161A',
    chipTrack: '#1F2124',
    primary: '#FF9533',
    primaryStrong: '#FF8547',
    primaryInk: '#FFAD5C',
    onPrimary: '#101D35',
    navy: '#2E3135',
    navySoft: '#3C4046',
    onNavy: '#FFFFFF',
    secondary: '#212427',
    secondaryForeground: '#F3F4F6',
    muted: '#1F2124',
    mutedForeground: '#A9B0BC',
    subtle: '#8B94A3',
    border: '#2C2E33',
    borderStrong: '#3C3F46',
    input: '#3C3F46',
    destructive: '#DC2626',
    onDestructive: '#FFFFFF',
    success: '#4FCB8D',
    successForeground: '#07160F',
    successSoft: '#13301F',
    warning: '#F9B43A',
    warningSoft: '#39280F',
    info: '#63A4F8',
    infoSoft: '#18283F',
    danger: '#F87777',
    dangerSoft: '#3A1717',
    overlay: 'rgba(3, 5, 8, 0.68)',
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
  screen: 20,
  /** Gap between screen sections (class: `gap-section`). */
  section: 24,
} as const;

/** Corner radii. Mirrors the Tailwind `rounded-*` scale (base `--radius` = 16). */
export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 34,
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
/**
 * The app is flat. `card` and `raised` are intentionally empty so the many
 * components that spread them stop casting a shadow without every call site
 * having to change; content is grouped with hairlines instead. `floating` and
 * `modal` remain real, for the dock, sheets and dialogs.
 */
export const elevation = {
  none: {},
  card: {},
  raised: {},
  floating: {
    shadowColor: '#14161A',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.11,
    shadowRadius: 40,
    elevation: 10,
  },
  modal: {
    shadowColor: '#14161A',
    shadowOffset: { width: 0, height: 28 },
    shadowOpacity: 0.16,
    shadowRadius: 64,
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
