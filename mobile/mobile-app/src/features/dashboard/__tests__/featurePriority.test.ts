import type { FeatureCategory, FeatureItem } from '../dashboardService';
import {
  FEATURE_PRIORITY_BY_CATEGORY,
  sortCategoryItemsByPriority,
  sortFeatureCatalogByPriority,
} from '../utils/featurePriority';

const makeItems = (ids: string[]): FeatureItem[] =>
  ids.map((id) => ({
    id,
    name: id,
    subtitle: '',
    iconName: 'Circle',
    colorBg: '',
    colorIcon: '',
    route: '',
  }));

describe('featurePriority ordering for View All (All Features)', () => {
  it('orders visitor_management sub-features in the exact requested priority', () => {
    const expected = [
      'visitor_admin_dashboard',
      'visitor_community_passes',
      'visitor_admin_logs',
      'visitor_blacklist',
      'visitor_resident_passes',
      'visitor_gate_console',
    ];
    const scrambled = makeItems([...expected].reverse());

    expect(sortCategoryItemsByPriority('visitor_management', scrambled).map((i) => i.id)).toEqual(
      expected
    );
  });

  it('orders amenities_facilities sub-features in the exact requested priority', () => {
    const expected = [
      'amenities_dashboard',
      'amenities_admin_bookings',
      'amenities_admin_calendar',
      'amenities_master',
      'amenities_maintenance',
      'amenities_ledgers',
      'amenities_discover',
      'amenities_my_booking',
      'amenities_settings',
      'amenities_scanner',
      'amenities_security_logs',
    ];
    const scrambled = makeItems([
      'amenities_security_logs',
      'amenities_my_booking',
      'amenities_scanner',
      'amenities_discover',
      'amenities_settings',
      'amenities_master',
      'amenities_ledgers',
      'amenities_maintenance',
      'amenities_admin_calendar',
      'amenities_admin_bookings',
      'amenities_dashboard',
    ]);

    expect(
      sortCategoryItemsByPriority('amenities_facilities', scrambled).map((i) => i.id)
    ).toEqual(expected);
  });

  it('orders financial_billing sub-features in the exact requested priority', () => {
    const expected = [
      'billing_dashboard',
      'community_finance',
      'billing_action_center',
      'billing_assessment_manager',
      'billing_expenses',
      'billing_my_invoices',
    ];
    const scrambled = makeItems([...expected].reverse());

    expect(sortCategoryItemsByPriority('financial_billing', scrambled).map((i) => i.id)).toEqual(
      expected
    );
  });

  it('preserves exact relative priority when only a subset of items is permitted', () => {
    const filtered = makeItems(['visitor_gate_console', 'visitor_admin_logs', 'visitor_blacklist']);

    expect(sortCategoryItemsByPriority('visitor_management', filtered).map((i) => i.id)).toEqual([
      'visitor_admin_logs',
      'visitor_blacklist',
      'visitor_gate_console',
    ]);
  });

  it('places unlisted future items at the end while preserving their relative order', () => {
    const items = makeItems([
      'visitor_future_a',
      'visitor_resident_passes',
      'visitor_future_b',
      'visitor_admin_dashboard',
    ]);

    expect(sortCategoryItemsByPriority('visitor_management', items).map((i) => i.id)).toEqual([
      'visitor_admin_dashboard',
      'visitor_resident_passes',
      'visitor_future_a',
      'visitor_future_b',
    ]);
  });

  it('sorts a full catalog immutably without reordering categories', () => {
    const catalog: FeatureCategory[] = [
      {
        categoryKey: 'financial_billing',
        categoryName: 'Financial Suite & Billing',
        items: makeItems([...FEATURE_PRIORITY_BY_CATEGORY.financial_billing].reverse()),
      },
      {
        categoryKey: 'visitor_management',
        categoryName: 'Visitor & Gate Security',
        items: makeItems([...FEATURE_PRIORITY_BY_CATEGORY.visitor_management].reverse()),
      },
    ];
    const originalFirstId = catalog[0].items[0].id;

    const sorted = sortFeatureCatalogByPriority(catalog);

    expect(sorted.map((c) => c.categoryKey)).toEqual(['financial_billing', 'visitor_management']);
    expect(sorted[0].items.map((i) => i.id)).toEqual(
      FEATURE_PRIORITY_BY_CATEGORY.financial_billing
    );
    expect(sorted[1].items.map((i) => i.id)).toEqual(
      FEATURE_PRIORITY_BY_CATEGORY.visitor_management
    );
    expect(catalog[0].items[0].id).toBe(originalFirstId);
  });
});
