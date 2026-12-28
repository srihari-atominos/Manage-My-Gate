/**
 * Permission Name Compatibility Mapper
 *
 * Normalises legacy permission strings so that existing role documents
 * (which may use either format) continue to work without a database migration.
 *
 * The backend uses the format `feature:action` internally (e.g. `amenities:read`).
 * If any role documents were created with the dot-format (amenities.read) this
 * mapper converts them before the permission check runs.
 */

const legacyMap = {
  // Dot-format → colon-format (canonical internal format)
  'amenities.read': 'amenities:read',
  // Older role documents used "view" for the resident booking screen.  It is
  // normalized to the narrowly scoped self-service booking permission, never
  // to an administrative amenity permission.
  'amenities:view': 'amenities:my_booking',
  'amenities.view': 'amenities:my_booking',
  'amenity:book': 'amenities:my_booking',
  'amenities.book': 'amenities:book',
  'amenities.cancel_booking': 'amenities:cancel_booking',
  'amenities.create': 'amenities:create',
  'amenities.update': 'amenities:update',
  'amenities.delete': 'amenities:delete',
  'amenities.manage_bookings': 'amenities:manage_bookings',
  'amenities:admin_calendar': 'amenities:admin_calander',
  'amenities.admin_calendar': 'amenities:admin_calander',
  'amenities.admin_calander': 'amenities:admin_calander',
  'amenities.booking_queue': 'amenities:booking_queue',
  // Complaints Backward Compatibility
  'complaints:resident': 'complaints:raise_ticket',
  'complaints.resident': 'complaints:raise_ticket',
  'complaint:resident': 'complaints:raise_ticket',
  // Notices Backward Compatibility (Legacy to New RBAC)
  'notices.read': 'notices:active_board',
  'notices:read': 'notices:active_board',
  'notices.create': 'notices:manage_notices',
  'notices:create': 'notices:manage_notices',
  'notices.update': 'notices:manage_notices',
  'notices:update': 'notices:manage_notices',
  'notices.delete': 'notices:manage_notices',
  'notices:delete': 'notices:manage_notices',
  'notices.active_board': 'notices:active_board',
  'notices.dashboard': 'notices:dashboard',
  // Polls Backward Compatibility & Normalization
  'polls.read': 'polls:read',
  'polls.create': 'polls:create',
  'polls.update': 'polls:update',
  'polls.delete': 'polls:delete',
  'polls.publish': 'polls:publish',
  'polls.vote': 'polls:vote',
  'polls.view_voters': 'polls:view_voters',
  'polls.close': 'polls:close',
  'polls.export': 'polls:export',
  'polls:manage': 'notices:manage_notices',
  'notices:manage_polls': 'notices:manage_notices',
  'notices:view_polls': 'polls:read',
  'notices:vote_polls': 'polls:vote',
  // Invoices & Billing Backward Compatibility
  'invoices:read': 'billing:my_invoices',
  'invoices.read': 'billing:my_invoices',
  'amenity:read': 'amenities:read',
  'wallet:read': 'billing:action_center',
  'wallet.read': 'billing:action_center',
  'wallet:view': 'billing:action_center',
};

/**
 * Returns the canonical permission string, resolving any legacy alias.
 * @param {string} permission - Raw permission string from DB or middleware call
 * @returns {string} Canonical permission string
 */
export const mapPermission = (permission) => legacyMap[permission] || permission;

/**
 * Expands a user's permissions set based on role hierarchies and coarse-grained permissions.
 * E.g., 'notices:manage_notices' automatically grants granular notice and poll management rights.
 * 'notices:polls' grants 'polls:read' and 'polls:vote'.
 * 'notices:active_board' grants 'notices:read'.
 *
 * @param {string[]} permissions - Canonical or mapped permission strings
 * @returns {string[]} Expanded list of granted permissions
 */
export const expandUserPermissions = (permissions) => {
  const permSet = new Set(permissions);

  if (permSet.has('notices:manage_notices')) {
    permSet.add('notices:create');
    permSet.add('notices:update');
    permSet.add('notices:delete');
    permSet.add('notices:publish');
    permSet.add('notices:pin');
    permSet.add('notices:read');
    permSet.add('notices:active_board');
    permSet.add('notices:dashboard');
    permSet.add('notices:acknowledge');
    permSet.add('notices:polls');
    permSet.add('polls:create');
    permSet.add('polls:update');
    permSet.add('polls:delete');
    permSet.add('polls:publish');
    permSet.add('polls:close');
    permSet.add('polls:view_voters');
    permSet.add('polls:export');
    permSet.add('polls:read');
    permSet.add('polls:vote');
  }

  if (permSet.has('notices:active_board')) {
    permSet.add('notices:read');
  }

  if (permSet.has('notices:polls')) {
    permSet.add('polls:read');
    permSet.add('polls:vote');
  }

  if (permSet.has('staff:manage')) {
    permSet.add('staff:view');
    permSet.add('staff:attendance');
    permSet.add('staff:assign_unit');
  }

  if (permSet.has('amenities:admin_calander') || permSet.has('amenities:admin_calendar') || permSet.has('amenities:booking_queue')) {
    permSet.add('amenities:admin_calander');
    permSet.add('amenities:admin_calendar');
    permSet.add('amenities:booking_queue');
  }

  // Role Builder's "Amenity Master" is stored as `amenities:master`; the amenity routes still
  // check its older name, `amenities:amenities`.
  if (permSet.has('amenities:master')) {
    permSet.add('amenities:amenities');
  }

  return Array.from(permSet);
};

export default mapPermission;

