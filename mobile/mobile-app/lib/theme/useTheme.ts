import { useColorScheme } from 'nativewind';
import { palette, type ColorSchemeName, type ThemePalette } from './tokens';

export interface AppTheme {
  scheme: ColorSchemeName;
  isDark: boolean;
  /** Resolved colours for the active scheme. Use for icon `color`, SVG fills, etc. */
  colors: ThemePalette;
}

/**
 * Resolved theme for the active colour scheme.
 *
 * Prefer NativeWind classes (`bg-card`, `text-foreground`) wherever a class
 * works. Reach for this hook only for props that need a concrete colour value:
 *
 *   const { colors } = useTheme();
 *   <Bell size={20} color={colors.mutedForeground} />
 */
export function useTheme(): AppTheme {
  const { colorScheme } = useColorScheme();
  const scheme: ColorSchemeName = colorScheme === 'dark' ? 'dark' : 'light';
  return { scheme, isDark: scheme === 'dark', colors: palette[scheme] };
}

export default useTheme;
