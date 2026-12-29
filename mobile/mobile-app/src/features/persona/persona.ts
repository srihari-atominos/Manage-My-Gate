import { checkIsAdmin, getUserRoleName, isFeatureAllowedForUser, type UserLike } from '@/src/utils/rbac';

/**
 * Which layout a user gets: their Home and their bottom tabs.
 *
 * Layout only. It never grants access: every screen keeps its own permission
 * check, and the backend authorises every request whatever is on screen.
 */
export type UiPersona = 'guard' | 'default';

const GUARD_ROLE_WORDS = ['guard', 'security', 'gatekeeper'];
const GATE_PERMISSIONS = ['visitor:guard', 'visitor:gate_console'];
/** Someone who also manages visitors, or lives here, is not only at the gate. */
const NOT_GATE_ONLY = ['visitor:admin', 'visitor:admin_console', 'visitor:community_passes', 'visitor:resident'];

/** A security role under any name ("Watchman", "Gate Officer"): it works the gate and nothing above it. */
const isGateOnlyRole = (user: UserLike, role: string): boolean => {
  const held = (user.permissions ?? []).map((p) => String(p).toLowerCase());
  return (
    !role.includes('manager') &&
    GATE_PERMISSIONS.some((p) => held.includes(p)) &&
    !NOT_GATE_ONLY.some((p) => held.includes(p))
  );
};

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
  if (!GUARD_ROLE_WORDS.some((word) => role.includes(word)) && !isGateOnlyRole(user, role)) return 'default';
  return canUseGateConsole(user) ? 'guard' : 'default';
}
