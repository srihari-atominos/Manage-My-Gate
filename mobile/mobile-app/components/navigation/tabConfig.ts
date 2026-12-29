import { Platform, type ImageSourcePropType } from 'react-native';
import type { UiPersona } from '@/src/features/persona/persona';

/**
 * The main tabs of each persona, shared by the native iOS 26 bar and the floating
 * fallback bar so the two can never disagree about order, label or route.
 *
 * `group` is the route group that owns the tab's stack and `anchor` is the
 * page that stack starts on. Neither appears in a URL.
 */
export type MainTabKey = 'dashboard' | 'view_all' | 'directory' | 'settings' | 'gate_walkins' | 'gate_logs';
export type MainTabGroup = '(home)' | '(menu)' | '(people)' | '(preferences)' | '(walkins)' | '(logs)';
/** Drawing used by the floating bar: normally the tab's own, but a guard's Home is a gate. */
export type TabGlyphName = MainTabKey | 'gate';

export interface MainTab {
  key: MainTabKey;
  labelKey: string;
  label: string;
  route: string;
  group: MainTabGroup;
  anchor: string;
  /** Filled SF Symbol for the native bar. */
  sf:
    | 'house.fill'
    | 'square.grid.2x2.fill'
    | 'person.2.fill'
    | 'gearshape.fill'
    | 'checkmark.shield.fill'
    | 'figure.walk'
    | 'doc.text.fill';
  glyph?: TabGlyphName;
  /** White-on-clear icon for Android's native bar, which tints it. */
  androidIcon?: ImageSourcePropType;
  /** Hides the tab from users without this feature. */
  feature?: { id: string; permission: string };
}

export const MAIN_TABS: MainTab[] = [
  { key: 'dashboard', labelKey: 'home', label: 'Home', route: '/(resident)/dashboard', group: '(home)', anchor: 'dashboard', sf: 'house.fill' },
  { key: 'view_all', labelKey: 'view_all', label: 'View All', route: '/(resident)/all-features', group: '(menu)', anchor: 'all-features', sf: 'square.grid.2x2.fill' },
  { key: 'directory', labelKey: 'directory', label: 'Directory', route: '/(resident)/directory', group: '(people)', anchor: 'directory/index', sf: 'person.2.fill', feature: { id: 'community_directory', permission: 'directory:read' } },
  { key: 'settings', labelKey: 'settings', label: 'Settings', route: '/(resident)/settings', group: '(preferences)', anchor: 'settings/index', sf: 'gearshape.fill' },
];

const [HOME_TAB, MENU_TAB] = MAIN_TABS;

/** A guard's bar. Directory opens inside More and Settings from the header, so neither has a tab. */
export const GUARD_TABS: MainTab[] = [
  { ...HOME_TAB, labelKey: 'tab_gate', label: 'Gate', sf: 'checkmark.shield.fill', glyph: 'gate', androidIcon: require('../../assets/images/tabs/gate.png') },
  { key: 'gate_walkins', labelKey: 'tab_walk_ins', label: 'Walk-ins', route: '/(resident)/gate-walk-ins', group: '(walkins)', anchor: 'gate-walk-ins', sf: 'figure.walk', androidIcon: require('../../assets/images/tabs/gate_walkins.png'), feature: { id: 'visitor_gate_console', permission: 'visitor:gate_console' } },
  { key: 'gate_logs', labelKey: 'tab_logs', label: 'Logs', route: '/(resident)/gate-logs', group: '(logs)', anchor: 'gate-logs', sf: 'doc.text.fill', androidIcon: require('../../assets/images/tabs/gate_logs.png'), feature: { id: 'visitor_admin_logs', permission: 'visitor:security_logs' } },
  { ...MENU_TAB, labelKey: 'tab_more', label: 'More', androidIcon: require('../../assets/images/tabs/view_all.png') },
];

export const TABS_BY_PERSONA: Record<UiPersona, MainTab[]> = { default: MAIN_TABS, guard: GUARD_TABS };

/** Every tab stack in the app, once. The navigators register all of them and show some. */
export const ALL_TABS: MainTab[] = [
  ...MAIN_TABS,
  ...GUARD_TABS.filter((tab) => !MAIN_TABS.some((main) => main.group === tab.group)),
];

/**
 * Liquid Glass needs iOS 26. iPad is left on the floating bar because iPadOS
 * draws a native tab bar at the top of the screen, over the page header.
 */
export const usesNativeTabBar =
  Platform.OS === 'ios' && !Platform.isPad && parseInt(String(Platform.Version), 10) >= 26;

/**
 * Who gets the system's own tab bar. Guards on Android have the Material one;
 * everyone else on Android keeps the floating bar.
 */
export const hasNativeTabBar = (persona: UiPersona): boolean =>
  usesNativeTabBar || (Platform.OS === 'android' && persona === 'guard');

type RouteLike = { key: string; name: string; state?: any };

/**
 * Tapping a tab opens that tab's own page, never a detail page left open there
 * earlier. Returns the reset that gets there, or null when nothing has to change.
 */
export function resetToTabRoot(tabRoute: RouteLike | undefined) {
  const tab = ALL_TABS.find((t) => t.group === tabRoute?.name);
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
