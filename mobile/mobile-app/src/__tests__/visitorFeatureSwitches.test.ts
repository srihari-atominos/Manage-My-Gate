import { isFeatureAllowedForUser } from '@/src/utils/rbac';
import { ALL_AVAILABLE_FEATURES } from '@/src/features/dashboard/dashboardCatalog';

const tile = (id: string) => ALL_AVAILABLE_FEATURES.find((f) => f.id === id)!;
const allowed = (permissions: string[], id: string) =>
  isFeatureAllowedForUser(tile(id), { role: 'Custom Role', permissions } as any);

describe('visitor Role Builder switches are independent', () => {
  it('shows a tile only when its own switch is on', () => {
    const perms = ['visitor:admin', 'visitor:blocklist'];
    expect(allowed(perms, 'visitor_blacklist')).toBe(true);
    expect(allowed(perms, 'visitor_admin_dashboard')).toBe(false);
    expect(allowed(perms, 'visitor_community_passes')).toBe(false);
    expect(allowed(perms, 'visitor_admin_logs')).toBe(false);
    expect(allowed(perms, 'visitor_gate_console')).toBe(false);
  });

  it('turning Gate Security Logs on shows it and nothing else', () => {
    const perms = ['visitor:admin', 'visitor:security_logs'];
    expect(allowed(perms, 'visitor_admin_logs')).toBe(true);
    expect(allowed(perms, 'visitor_blacklist')).toBe(false);
  });

  it('gate console follows its own switch, not the admin grant', () => {
    expect(allowed(['visitor:guard', 'visitor:gate_console'], 'visitor_gate_console')).toBe(true);
    expect(allowed(['visitor:admin', 'visitor:admin_console'], 'visitor_gate_console')).toBe(false);
  });

  it('resident pass follows visitor:resident', () => {
    expect(allowed(['visitor:resident'], 'visitor_resident_passes')).toBe(true);
    expect(allowed(['visitor:admin_console', 'visitor:admin'], 'visitor_resident_passes')).toBe(false);
  });

  it('roles saved before the switches existed keep every screen their parent grant covered', () => {
    const admin = ['visitor:admin'];
    ['visitor_admin_dashboard', 'visitor_community_passes', 'visitor_blacklist', 'visitor_admin_logs'].forEach((id) =>
      expect(allowed(admin, id)).toBe(true)
    );
    // Legacy: visitor:admin has always opened the gate console too (see PERMISSION_SYNONYMS).
    expect(allowed(admin, 'visitor_gate_console')).toBe(true);
    expect(allowed(['visitor:guard'], 'visitor_gate_console')).toBe(true);
  });

  it('clearing every switch hides every admin screen', () => {
    ['visitor_admin_dashboard', 'visitor_community_passes', 'visitor_blacklist', 'visitor_admin_logs'].forEach((id) =>
      expect(allowed(['visitor:resident'], id)).toBe(false)
    );
  });
});
