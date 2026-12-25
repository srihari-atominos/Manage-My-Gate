import { Platform } from 'react-native';

/**
 * The four main tabs, shared by the native iOS 26 bar and the floating
 * fallback bar so the two can never disagree about order, label or route.
 *
 * `group` is the route group that owns the tab's stack and `anchor` is the
 * page that stack starts on. Neither appears in a URL.
 */
export type MainTabKey = 'dashboard' | 'view_all' | 'directory' | 'settings';
export type MainTabGroup = '(home)' | '(menu)' | '(people)' | '(preferences)';

export interface MainTab {
  key: MainTabKey;
  labelKey: string;
  label: string;
  route: string;
  group: MainTabGroup;
  anchor: string;
  /** Filled SF Symbol for the native bar. */
  sf: 'house.fill' | 'square.grid.2x2.fill' | 'person.2.fill' | 'gearshape.fill';
}

export const MAIN_TABS: MainTab[] = [
  { key: 'dashboard', labelKey: 'home', label: 'Home', route: '/(resident)/dashboard', group: '(home)', anchor: 'dashboard', sf: 'house.fill' },
  { key: 'view_all', labelKey: 'view_all', label: 'View All', route: '/(resident)/all-features', group: '(menu)', anchor: 'all-features', sf: 'square.grid.2x2.fill' },
  { key: 'directory', labelKey: 'directory', label: 'Directory', route: '/(resident)/directory', group: '(people)', anchor: 'directory/index', sf: 'person.2.fill' },
  { key: 'settings', labelKey: 'settings', label: 'Settings', route: '/(resident)/settings', group: '(preferences)', anchor: 'settings/index', sf: 'gearshape.fill' },
];

/**
 * Liquid Glass needs iOS 26. iPad is left on the floating bar because iPadOS
 * draws a native tab bar at the top of the screen, over the page header.
 */
export const usesNativeTabBar =
  Platform.OS === 'ios' && !Platform.isPad && parseInt(String(Platform.Version), 10) >= 26;

type RouteLike = { key: string; name: string; state?: any };

/**
 * Tapping a tab opens that tab's own page, never a detail page left open there
 * earlier. Returns the reset that gets there, or null when nothing has to change.
 */
export function resetToTabRoot(tabRoute: RouteLike | undefined) {
  const tab = MAIN_TABS.find((t) => t.group === tabRoute?.name);
  const state = tabRoute?.state;
  if (!tab || !state?.key || !Array.isArray(state.routes)) return null;
  if (state.routes.length === 1 && state.routes[0].name === tab.anchor) return null;
  // Keep the page that is already there, so its scroll position and data survive.
  const existing = state.routes.find((r: RouteLike) => r.name === tab.anchor);
  return {
    type: 'RESET' as const,
    target: state.key as string,
    payload: { ...state, index: 0, routes: [existing ?? { name: tab.anchor }] },
  };
}
