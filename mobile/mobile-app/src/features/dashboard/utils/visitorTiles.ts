import { isFeatureAllowedForUser, type UserLike } from '@/src/utils/rbac';

/** Screens an admin runs. Holding any of them puts all visitor screens behind one icon. */
const MANAGED = [
  { id: 'visitor_admin_dashboard', permission: 'visitor:admin_console' },
  { id: 'visitor_community_passes', permission: 'visitor:community_passes' },
  { id: 'visitor_blacklist', permission: 'visitor:blocklist' },
  { id: 'visitor_admin_logs', permission: 'visitor:security_logs' },
];
const OWN = { id: 'visitor_resident_passes', permission: 'visitor:resident' };
const GATE = { id: 'visitor_gate_console', permission: 'visitor:gate_console' };
const INSIDE = new Set([...MANAGED, OWN, GATE].map((item) => item.id));

/** The icon that opens the visitor hub. */
export const VISITOR_HUB_ID = 'visitor_admin_dashboard';

export const managesVisitors = (user: UserLike | null | undefined): boolean =>
  MANAGED.some((item) => isFeatureAllowedForUser(item, user));

/**
 * One icon for an admin's visitor screens. A role with a single visitor screen keeps that screen's own
 * icon, which opens it directly. Residents and guards see what they always did.
 */
export function foldVisitorTiles<T extends { id: string }>(items: T[], user: UserLike | null | undefined, hub: T | undefined): T[] {
  const inside = items.filter((item) => INSIDE.has(item.id));
  if (!hub || inside.length < 2 || !managesVisitors(user)) return items;
  return [hub, ...items.filter((item) => !INSIDE.has(item.id))];
}
