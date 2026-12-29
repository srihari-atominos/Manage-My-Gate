import type { UiPersona } from './persona';

/**
 * Settings and Directory have their own tabs for most people. Guards have no such
 * tabs, and iOS cannot open a hidden one, so theirs are copies: Settings opens from
 * the header and stays in the Gate tab, Directory opens inside More. The
 * copies have their own URLs: `/settings` always means the Settings tab.
 */
const GUARD_COPY = {
  settings: '/(resident)/more-settings',
  directory: '/(resident)/more-directory',
};

const SHARED_PAGE = /^(?:\/\(resident\))?\/(settings|directory)(?:\/index)?\/?(?=$|[?#])/;

/**
 * Guards have a Walk-ins tab in place of the old Gate Security Console and of the resident's
 * approval page. Notifications and other saved links still point at those, so send them to the tab.
 */
const OLD_GATE_PAGE = /^(?:\/\(resident\))?\/visitor\/(?:gate-console|walk-ins)\/?(?=$|[?#])/;

const guardWalkIns = (tab: unknown) => ({
  pathname: '/(resident)/gate-walk-ins',
  // `at` lets the same link reopen its list when the guard is already on this tab.
  params: { tab: String(tab ?? '').toUpperCase() === 'INSIDE' ? 'INSIDE' : 'REQUESTS', at: String(Date.now()) },
});

let activePersona: UiPersona = 'default';

/** Set by MainTabs, which owns the tabs these pages live in. */
export const setRoutePersona = (persona: UiPersona) => {
  activePersona = persona;
};

export function resolvePersonaHref<T>(href: T, persona: UiPersona = activePersona): T {
  if (persona !== 'guard') return href;
  const rewrite = (path: string) =>
    path.replace(SHARED_PAGE, (_match, page: 'settings' | 'directory') => GUARD_COPY[page]);
  if (typeof href === 'string') {
    if (OLD_GATE_PAGE.test(href)) return guardWalkIns(/[?&]tab=([^&#]+)/.exec(href)?.[1]) as T;
    return rewrite(href) as T;
  }
  const { pathname, params } = (href ?? {}) as { pathname?: unknown; params?: { tab?: unknown } };
  if (typeof pathname === 'string' && OLD_GATE_PAGE.test(pathname)) return guardWalkIns(params?.tab) as T;
  return typeof pathname === 'string' ? { ...href, pathname: rewrite(pathname) } : href;
}
