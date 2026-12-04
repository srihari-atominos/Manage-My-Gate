import { Platform, useWindowDimensions } from 'react-native';
import { breakpoints, contentWidth, spacing } from './tokens';

export type SizeClass = 'compact' | 'regular' | 'large' | 'tablet' | 'tabletLarge';

export interface ResponsiveInfo {
  width: number;
  height: number;
  sizeClass: SizeClass;
  /** Small phones (< 360pt wide): tighten padding, avoid side-by-side controls. */
  isCompact: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  /** Horizontal screen gutter for this size class. */
  gutter: number;
  /** Gap between grid cells / cards. */
  gridGap: number;
  /** Max width for centred forms, undefined on phones (full width). */
  formMaxWidth: number | undefined;
  /** Max width for dialogs. */
  dialogMaxWidth: number;
  /** Max width for bottom sheets (sheets are centred on tablets). */
  sheetMaxWidth: number | undefined;
  /**
   * Pick a column count for a grid.
   * `columns({ phone: 1, tablet: 2, tabletLandscape: 3 })`
   */
  columns: (spec: ColumnSpec) => number;
  /** Pick a value by size class, falling back to the nearest smaller one. */
  select: <T>(spec: ResponsiveSpec<T>) => T;
}

export interface ColumnSpec {
  compact?: number;
  phone: number;
  /** Phone in landscape. Defaults to `phone`. */
  phoneLandscape?: number;
  tablet?: number;
  tabletLandscape?: number;
}

export interface ResponsiveSpec<T> {
  base: T;
  regular?: T;
  large?: T;
  tablet?: T;
  tabletLarge?: T;
}

export function getSizeClass(width: number): SizeClass {
  if (width >= breakpoints.tabletLg) return 'tabletLarge';
  if (width >= breakpoints.tablet) return 'tablet';
  if (width >= breakpoints.phoneLg) return 'large';
  if (width >= breakpoints.phoneSm) return 'regular';
  return 'compact';
}

/**
 * Pure layout resolver (unit-testable without a renderer).
 *
 * A device counts as a tablet when its SHORT side is >= 600pt, so a phone in
 * landscape is still treated as a phone. On web the window width decides.
 */
export function getResponsiveInfo(
  width: number,
  height: number,
  platformOS: string = Platform.OS,
): ResponsiveInfo {
  const isLandscape = width > height;
  const shortSide = Math.min(width, height);
  const isTablet =
    platformOS === 'web' ? width >= breakpoints.tablet : shortSide >= breakpoints.tablet;
  const sizeClass = getSizeClass(width);
  const isCompact = sizeClass === 'compact';

  const gutter = isTablet ? spacing['2xl'] : isCompact ? spacing.md : spacing.screen;
  const gridGap = isTablet ? spacing.lg : spacing.md;

  const select = <T,>(spec: ResponsiveSpec<T>): T => {
    const order: SizeClass[] = ['compact', 'regular', 'large', 'tablet', 'tabletLarge'];
    const values: Record<SizeClass, T | undefined> = {
      compact: spec.base,
      regular: spec.regular,
      large: spec.large,
      tablet: spec.tablet,
      tabletLarge: spec.tabletLarge,
    };
    for (let i = order.indexOf(sizeClass); i >= 0; i -= 1) {
      const value = values[order[i]];
      if (value !== undefined) return value;
    }
    return spec.base;
  };

  const columns = (spec: ColumnSpec): number => {
    if (isTablet) {
      if (isLandscape) return spec.tabletLandscape ?? spec.tablet ?? spec.phone;
      return spec.tablet ?? spec.phone;
    }
    if (isLandscape) return spec.phoneLandscape ?? spec.phone;
    if (isCompact) return spec.compact ?? spec.phone;
    return spec.phone;
  };

  return {
    width,
    height,
    sizeClass,
    isCompact,
    isPhone: !isTablet,
    isTablet,
    isLandscape,
    gutter,
    gridGap,
    formMaxWidth: isTablet ? contentWidth.form : undefined,
    dialogMaxWidth: Math.min(contentWidth.dialog, width - gutter * 2),
    sheetMaxWidth: isTablet ? contentWidth.sheet : undefined,
    columns,
    select,
  };
}

/**
 * Responsive layout info for the current window. Re-renders on rotation and
 * on iPad split-view resizes.
 */
export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();
  return getResponsiveInfo(width, height);
}

export default useResponsive;
