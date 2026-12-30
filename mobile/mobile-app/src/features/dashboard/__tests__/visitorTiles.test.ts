import { ALL_AVAILABLE_FEATURES } from '../dashboardCatalog';
import { foldVisitorTiles, managesVisitors, VISITOR_HUB_ID } from '../utils/visitorTiles';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

const HUB = ALL_AVAILABLE_FEATURES.find((f) => f.id === VISITOR_HUB_ID);
const shown = (role: string, permissions: string[]) => {
  const user = { role, permissions };
  const items = ALL_AVAILABLE_FEATURES.filter(
    (f) => f.categoryKey === 'visitor_management' && f.dashboardVisible !== false && isFeatureAllowedForUser(f, user)
  );
  return foldVisitorTiles(items, user, HUB).map((f) => f.id);
};

describe('one visitor icon for admins', () => {
  it('puts every admin screen behind Visitor Management', () => {
    expect(
      shown('Community Admin', [
        'visitor:admin', 'visitor:admin_console', 'visitor:community_passes', 'visitor:blocklist', 'visitor:security_logs',
        'visitor:guard', 'visitor:gate_console', 'visitor:resident',
      ])
    ).toEqual([VISITOR_HUB_ID]);
    expect(HUB?.name).toBe('Visitor Management');
  });

  it('folds a role with two screens even without the Admin Console', () => {
    expect(shown('Desk', ['visitor:admin', 'visitor:blocklist', 'visitor:security_logs'])).toEqual([VISITOR_HUB_ID]);
  });

  it('opens the only screen of a role directly', () => {
    expect(shown('Desk', ['visitor:admin', 'visitor:security_logs'])).toEqual(['visitor_admin_logs']);
  });

  it('leaves residents and gate staff alone', () => {
    expect(shown('Resident Owner', ['visitor:resident'])).toEqual(['visitor_resident_passes']);
    expect(shown('Helper', ['visitor:resident', 'visitor:guard', 'visitor:gate_console'])).toEqual(['visitor_resident_passes', 'visitor_gate_console']);
    expect(managesVisitors({ role: 'Resident Owner', permissions: ['visitor:resident'] })).toBe(false);
  });
});
