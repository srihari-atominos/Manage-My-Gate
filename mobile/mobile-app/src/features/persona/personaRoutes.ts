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

let activePersona: UiPersona = 'default';

/** Set by MainTabs, which owns the tabs these pages live in. */
export const setRoutePersona = (persona: UiPersona) => {
  activePersona = persona;
};

export function resolvePersonaHref<T>(href: T, persona: UiPersona = activePersona): T {
  if (persona !== 'guard') return href;
  const rewrite = (path: string) =>
    path.replace(SHARED_PAGE, (_match, page: 'settings' | 'directory') => GUARD_COPY[page]);
  if (typeof href === 'string') return rewrite(href) as T;
  const pathname = (href as { pathname?: unknown } | null)?.pathname;
  return typeof pathname === 'string' ? { ...href, pathname: rewrite(pathname) } : href;
}
