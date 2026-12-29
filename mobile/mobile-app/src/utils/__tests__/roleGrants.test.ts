import { ALL_AVAILABLE_FEATURES } from '@/src/features/dashboard/dashboardCatalog';
import { isFeatureAllowedForUser } from '@/src/utils/rbac';

const GATE = ['visitor:guard', 'visitor:gate_console'];
/** These two follow a role's name, not a checkbox, and are not in the menu. */
const NOT_A_CHECKBOX = ['complaints_issue_reports', 'admin_audit_logs'];
const TILES = ALL_AVAILABLE_FEATURES.filter((f) => !NOT_A_CHECKBOX.includes(f.id));
/** Ticked as one pair on the server too. */
const PAIR = ['amenities_admin_bookings', 'amenities_admin_calendar'];

const shown = (role: string, permissions?: string[]) =>
  TILES.filter((f) => isFeatureAllowedForUser(f as any, { role, permissions } as any)).map((f) => f.id);

describe('what the community admin ticks is what a role sees', () => {
  it.each(TILES.map((f) => [f.id, f.permission as string]))('Security sees %s once %s is ticked', (id, permission) => {
    expect(shown('Security Guard', [...GATE, permission])).toContain(id);
  });

  it.each(['Security Guard', 'Household Staff', 'Facility Manager', 'Resident Owner'])(
    '%s sees nothing beyond the ticked feature',
    (role) => {
      for (const { permission } of TILES) {
        if (permission === 'visitor:guard') continue; // Older roles hold this instead of the gate checkbox.
        const same = TILES.filter((f) => f.permission === permission).map((f) => f.id);
        const allowed = new Set([
          ...same,
          ...(same.some((id) => PAIR.includes(id)) ? PAIR : []),
          ...(['billing:my_invoices', 'billing:my_dues', 'billing:action_center'].includes(permission as string) ? ['billing_my_dues', 'billing_my_invoices'] : []),
        ]);
        expect({ permission, extra: shown(role, [permission as string]).filter((id) => !allowed.has(id)) }).toEqual({ permission, extra: [] });
      }
    }
  );

  it.each(['Security Guard', 'Household Staff', 'Facility Manager', 'Resident Owner'])('%s with nothing ticked sees nothing', (role) => {
    expect(shown(role, [])).toEqual([]);
  });

  it('keeps the role defaults while permissions are still unknown', () => {
    expect(shown('Security Guard')).toContain('visitor_gate_console');
    expect(shown('Resident Owner')).toContain('visitor_resident_passes');
  });

  it('never locks a community admin out', () => {
    expect(shown('Community Admin', [])).toContain('admin_role_builder');
  });
});
