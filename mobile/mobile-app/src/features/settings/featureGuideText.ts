/**
 * Two-to-three line, plain-language explanation of every feature, shown on the Guide page.
 * Keyed by the feature id in dashboardCatalog. Features without an entry fall back to their subtitle.
 */
export const FEATURE_GUIDE_TEXT: Record<string, string> = {
  // Visitors
  visitor_resident_passes:
    'Create a digital pass for a guest, delivery, cab or service worker. They show the QR code or their face at the gate, and you are told the moment they arrive.',
  visitor_admin_dashboard:
    'Everything about visitors in one place for admins: create a pass, see who is inside now, and open passes, walk-ins, logs and the blacklist.',
  visitor_community_passes:
    'The full list of visitor passes issued across the community. Search, check the status of any pass, or cancel one that should no longer work.',
  visitor_blacklist:
    'People who must not be let in. Guards are warned automatically when someone on this list tries to enter, even with a valid pass.',
  visitor_admin_logs:
    'The record of every entry and exit at the gates, with time, gate and guard, so you can look back at who came and went.',
  visitor_gate_console:
    'The guard’s main screen. Scan a visitor’s QR code or face, admit walk-ins after the resident approves, and check people out when they leave.',

  // SOS
  sos_emergency:
    'Press and hold to raise an emergency alarm. Security and the management are alerted immediately with your home and location.',
  sos_guard_console:
    'Where guards see live SOS alarms, accept them, and mark each one resolved once help has reached the resident.',

  // Amenities
  amenities_discover:
    'Browse the clubhouse, gym, courts and other facilities, see which time slots are free, and book one in a few taps.',
  amenities_my_booking:
    'Your upcoming and past facility bookings. Show the entry pass at the facility, pay any balance, or cancel a booking you no longer need.',
  amenities_master:
    'For admins: add facilities and set their opening hours, slot length, capacity, prices and booking rules.',
  amenities_admin_bookings:
    'Booking requests that need a decision. Approve or decline them and the resident is notified straight away.',
  amenities_settings:
    'Community-wide booking rules, such as how many bookings a home may hold, how far ahead people can book and gate check-in rules.',
  amenities_admin_calendar:
    'A calendar of every booking and closure across all facilities, so you can spot clashes and busy days at a glance.',
  amenities_maintenance:
    'Close a facility for cleaning or repairs. Affected time slots are blocked and bookings in that window can be cancelled automatically.',
  amenities_dashboard:
    'Charts showing how often each facility is used, peak times and the income it brings in.',
  amenities_ledgers:
    'Every payment, deposit and refund for facility bookings in one list, with totals for reconciling the accounts.',
  amenities_scanner:
    'Used at a facility entrance to scan a resident’s booking pass and confirm they have a valid slot.',
  amenities_security_logs:
    'The record of every facility entry that was scanned, with time and result, for later checks.',

  // Complaints
  complaints_dashboard:
    'An overview of open, in-progress and closed tickets and how many are running past their promised fix time.',
  complaints_raise_ticket:
    'Report a problem in your home or a common area. Add a photo and a short description, and the right team is assigned.',
  complaints_track_requests:
    'Follow each ticket you raised, see who is working on it and its latest update, and confirm when the work is done.',
  complaints_complaint_management:
    'For admins: every ticket in the community. Assign staff, change priority and close tickets once they are resolved.',
  complaints_staff:
    'The team and outside vendors who fix problems, with their trade and contact details, ready to be assigned to tickets.',
  complaints_assignee:
    'For staff: the tickets assigned to you. Start the work, add notes and photos, and mark it complete.',
  complaints_issue_reports:
    'For admins: read-only inbox of app bugs, feature requests, and support inquiries residents submitted from Contact Support.',

  // Community engagement
  community_engagement:
    'One place for community announcements, polls and events. See what is new and take part.',
  notices_active_board:
    'Official notices from the management and live polls. Read updates and cast your vote.',
  community_engagement_manage:
    'For admins: write notices, polls and events, schedule them, choose who sees them and track responses.',

  // Billing & finance
  billing_wallet:
    'Add money to your community wallet and use it for quick payments. Every top-up and payment appears in one statement.',
  financial_history:
    'All your receipts and payments in one list, ready to view or download whenever you need proof of payment.',
  billing_dashboard:
    'For admins: income, invoices, payments received and community expenses together, with totals for the period.',
  billing_my_dues:
    'Bills you still need to pay. Pay online or upload a receipt if you paid another way.',
  billing_my_invoices:
    'Every invoice raised for your home, paid and unpaid, with its full breakdown.',
  billing_assessment_manager:
    'For admins: set up maintenance charges and levies, how they are calculated and how often bills are raised.',
  billing_action_center:
    'For admins: the billing ledger of every invoice and collection, including amenity charges, to follow up on what is due.',
  billing_expenses:
    'Record what the community spends and who it paid, and pay vendors online, so the accounts stay complete.',
  community_finance:
    'The community’s money at a glance: collections, spending and reserve funds, with a monthly summary.',

  // Staff
  admin_staff_directory:
    'Everyone who works in the community or in homes: their details, photo, department and current status.',
  admin_staff_attendance:
    'When each staff member came in and left, recorded at the gate, so you can check duty hours.',
  admin_staff_allocations:
    'Assign household staff such as maids, cooks and drivers to the homes they work in.',
  admin_staff_portal:
    'For staff: your own digital pass for the gate and your work schedule.',

  // Administration
  admin_users:
    'For admins: invite residents and staff, update their profiles and decide which units and permissions they have.',
  admin_villas:
    'For admins: the blocks and homes in the community, who lives in each one and whether it is occupied.',
  admin_role_builder:
    'For admins: create roles and choose exactly what each role can see and do in the app.',
  admin_workspace_settings:
    'For admins: switch whole modules on or off and edit the community’s name, contact details, country and language.',
  admin_integrations:
    'For admins: connect outside services such as payment gateways, bank accounts, email and SMS providers.',
  admin_organizations:
    'For platform admins: create and manage the communities that use NAHOM.',
  admin_audit_logs:
    'For platform admins: a security record of important changes, showing who did what and when.',

  // Community
  community_directory:
    'Find neighbours who chose to share their details and contact them by call or message.',
  community_notes:
    'Post a short note to the community, such as looking for a carpool or a sports partner. Notes disappear after 24 hours.',
};
