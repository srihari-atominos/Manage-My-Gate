import type { FeatureCategory, FeatureItem } from '../dashboardService';

/**
 * Canonical sub-feature display priority order for each category.
 * Applied deterministically on the mobile client so backend featureCatalog order
 * cannot scramble the View All (All Features) or Customise Quick Actions lists.
 * Any unlisted item keeps its original relative order after the prioritized items.
 */
export const FEATURE_PRIORITY_BY_CATEGORY: Record<string, readonly string[]> = {
  visitor_management: [
    'visitor_admin_dashboard',
    'visitor_community_passes',
    'visitor_admin_logs',
    'visitor_blacklist',
    'visitor_resident_passes',
    'visitor_gate_console',
  ],
  amenities_facilities: [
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
  ],
  financial_billing: [
    'billing_dashboard',
    'community_finance',
    'billing_action_center',
    'billing_assessment_manager',
    'billing_expenses',
    'billing_my_invoices',
    'billing_my_dues',
  ],
  complaints_helpdesk: [
    'complaints_dashboard',
    'complaints_complaint_management',
    'complaints_staff',
    'complaints_assignee',
    'complaints_track_requests',
    'complaints_raise_ticket',
  ],
  notice_board_polls: [
    'community_engagement',
    'community_engagement_manage',
    'notices_active_board',
  ],
  digital_wallet: [
    'billing_wallet',
    'financial_history',
  ],
  staff_management: [
    'admin_staff_directory',
    'admin_staff_attendance',
    'admin_staff_allocations',
    'admin_staff_portal',
  ],
  administration_security: [
    'admin_users',
    'admin_villas',
    'admin_role_builder',
    'admin_workspace_settings',
    'admin_integrations',
    'admin_audit_logs',
  ],
  community_directory: [
    'community_directory',
    'community_notes',
  ],
};

/**
 * Stably sorts items within a single category by FEATURE_PRIORITY_BY_CATEGORY.
 * Does not mutate the input array.
 */
export const sortCategoryItemsByPriority = (
  categoryKey: string,
  items: FeatureItem[]
): FeatureItem[] => {
  const priorityList = FEATURE_PRIORITY_BY_CATEGORY[categoryKey];
  if (!priorityList || priorityList.length === 0 || items.length <= 1) {
    return [...items];
  }

  const rankMap = new Map<string, number>();
  priorityList.forEach((id, idx) => rankMap.set(id, idx));

  return items
    .map((item, originalIndex) => ({
      item,
      originalIndex,
      rank: rankMap.has(item.id) ? rankMap.get(item.id)! : Number.POSITIVE_INFINITY,
    }))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.item);
};

/**
 * Returns a new catalog with every category's items sorted deterministically by priority.
 * Preserves category order and does not mutate the input catalog.
 */
export const sortFeatureCatalogByPriority = (
  catalog: FeatureCategory[]
): FeatureCategory[] => {
  return catalog.map((category) => ({
    ...category,
    items: sortCategoryItemsByPriority(category.categoryKey, category.items || []),
  }));
};
