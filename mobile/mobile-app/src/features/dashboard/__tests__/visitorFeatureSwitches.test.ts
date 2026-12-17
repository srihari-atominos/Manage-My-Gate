import { ALL_AVAILABLE_FEATURES } from '../dashboardCatalog';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

const SWITCHED_TILES = [
  'visitor_admin_dashboard',
  'visitor_community_passes',
  'visitor_blacklist',
  'visitor_admin_logs',
  'visitor_gate_console',
];

const visibleTiles = (role: string, permissions: string[]) =>
  ALL_AVAILABLE_FEATURES.filter(
    (f) => SWITCHED_TILES.includes(f.id) && isFeatureAllowedForUser(f, { role, permissions })
  ).map((f) => f.id);

describe('Role Builder visitor switches', () => {
  it.each([
    ['visitor:admin_console', 'visitor_admin_dashboard'],
    ['visitor:community_passes', 'visitor_community_passes'],
    ['visitor:blocklist', 'visitor_blacklist'],
    ['visitor:security_logs', 'visitor_admin_logs'],
  ])('%s shows only its own tile', (permission, tile) => {
    expect(visibleTiles('Desk Manager', ['visitor:admin', permission])).toEqual([tile]);
  });

  it('gate console alone shows only the gate console', () => {
    expect(visibleTiles('Security Guard', ['visitor:guard', 'visitor:gate_console'])).toEqual([
      'visitor_gate_console',
    ]);
  });

  it('roles saved before the switches existed keep everything their parent grant covered', () => {
    expect(visibleTiles('Desk Manager', ['visitor:admin'])).toEqual(expect.arrayContaining(SWITCHED_TILES));
  });
});
