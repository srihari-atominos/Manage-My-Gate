import { Platform, useWindowDimensions } from 'react-native';

/**
 * Tablet (iPad / large Android) layout metrics.
 *
 * Reference patterns from top apps (Instagram, Facebook): feed-style content lives in a centred
 * readable column rather than stretching edge-to-edge, and the column is wider in landscape;
 * auth screens keep a full-bleed background and centre only the form.
 */
export const TABLET_MIN_SHORT_SIDE = 600;
export const TABLET_FORM_MAX_WIDTH = 520;
export const TABLET_SHEET_MAX_WIDTH = 640;

export interface TabletLayout {
  isTablet: boolean;
  isLandscape: boolean;
  /**
   * Max width for app content. Always undefined: tablets use the full screen width (like Agoda and
   * other top apps) because capping it left visible side bands and mismatched headers. Screens adapt
   * by adding grid columns instead (see getTileGrid).
   */
  contentMaxWidth: number | undefined;
  /** Style that lifts a screen's own web-oriented max-w-* class on tablets so the body fills the screen. */
  fullWidthStyle: { maxWidth: '100%' } | undefined;
  /** Max width for centred forms (login, wizards). */
  formMaxWidth: number | undefined;
}

export function getTabletLayout(width: number, height: number, platformOS: string = Platform.OS): TabletLayout {
  const isTablet = platformOS !== 'web' && Math.min(width, height) >= TABLET_MIN_SHORT_SIDE;
  const isLandscape = width > height;
  return {
    isTablet,
    isLandscape,
    contentMaxWidth: undefined,
    fullWidthStyle: isTablet ? { maxWidth: '100%' } : undefined,
    formMaxWidth: isTablet ? TABLET_FORM_MAX_WIDTH : undefined,
  };
}

export function useTabletLayout(): TabletLayout {
  const { width, height } = useWindowDimensions();
  return getTabletLayout(width, height);
}

export interface TileGrid {
  columns: 3 | 4 | 5;
  /** Static Tailwind classes (must stay literal strings so NativeWind can see them). */
  tileClassName: string;
  gridGapClassName: string;
}

/**
 * Feature-tile grid density for a given content width: phones keep 3 columns, tablets get 4-5 so tiles
 * don't float in a narrow box with empty sides. Percentages sum to 100% (n*tile + (n-1)*gap).
 */
export function getTileGrid(contentWidth: number): TileGrid {
  if (contentWidth >= 760) {
    return { columns: 5, tileClassName: 'w-[18.3%]', gridGapClassName: 'gap-x-[2%] gap-y-3' };
  }
  if (contentWidth >= 520) {
    return { columns: 4, tileClassName: 'w-[23.1%]', gridGapClassName: 'gap-x-[2.4%] gap-y-3' };
  }
  return { columns: 3, tileClassName: 'w-[31.4%]', gridGapClassName: 'gap-x-[2.6%] gap-y-3' };
}
