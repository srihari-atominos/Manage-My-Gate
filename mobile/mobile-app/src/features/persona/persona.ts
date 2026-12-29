import { checkIsAdmin, getUserRoleName, isFeatureAllowedForUser, type UserLike } from '@/src/utils/rbac';

/**
 * Which layout a user gets: their Home and their bottom tabs.
 *
 * Layout only. It never grants access: every screen keeps its own permission
 * check, and the backend authorises every request whatever is on screen.
 */
export type UiPersona = 'guard' | 'default';

const GUARD_ROLE_WORDS = ['guard', 'security', 'gatekeeper'];

export const canUseGateConsole = (user: UserLike | null | undefined): boolean =>
  Boolean(user) &&
  isFeatureAllowedForUser({ id: 'visitor_gate_console', permission: 'visitor:gate_console' }, user);

/**
 * Reads the active role, so switching role switches the layout.
 *
 * `checkIsSecurityRole` is not used here: it is also true for anyone holding
 * `visitor:admin`, which would hand community managers the guard's layout.
 */
export function getUiPersona(user: UserLike | null | undefined): UiPersona {
  if (!user || checkIsAdmin(user)) return 'default';
  const role = getUserRoleName(user).toLowerCase();
  if (!GUARD_ROLE_WORDS.some((word) => role.includes(word))) return 'default';
  return canUseGateConsole(user) ? 'guard' : 'default';
}
