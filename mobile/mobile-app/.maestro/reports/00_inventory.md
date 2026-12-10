# Inventory: bottom-bar tabs, sign-in, Customise, Settings theme (rounds 1 and 2)

Bundle ID: `com.atominosconsulting.nahom` · Device used for design: iPhone 16 (iOS 26.3)
Status: flows written, **not yet run** (Maestro 2.13.0 cannot start on iOS 26.3 / Xcode 26.3.1).
Rows marked Jest are covered by automated tests that do run today.

| Screen | Route | Element | Type | Expected behavior | Test |
|---|---|---|---|---|---|
| Sign-in | `/(auth)/login` | Continue with Email | button | opens email form; listed above Mobile | `flows/01_signin.yaml` |
| Sign-in | `/(auth)/login` | Continue with Mobile | button | opens mobile form | `flows/01_signin.yaml` |
| Sign-in | `/(auth)/login` | Continue with Google / Apple | buttons | start social sign-in | visibility only (needs real accounts) |
| Sign-in | `/(auth)/login` | Send OTP | button | empty input shows validation | `flows/01_signin.yaml` |
| Home | `/(resident)/dashboard` | Quick Actions tiles | grid, 4 across | each opens its feature | `flows/02_tabs.yaml` (visibility) |
| Home | `/(resident)/dashboard` | Customise | button | opens Customise sheet; Reset, Save, Close work | `flows/05_customise.yaml` |
| Customise | sheet over dashboard | feature grid (4 across), pin/unpin tile, pinned slots (x/7) | grid, tiles | tap pins or unpins; pinned shows a star; saving updates Quick Actions | `flows/05_customise.yaml`, Jest (`CustomiseZones`) |
| All Features | `/(resident)/all-features` | Search, category chips, tiles | input, chips, grid | filter and open features | `flows/02_tabs.yaml`, `03_nav_speed_and_back.yaml` |
| All Features | `/(resident)/all-features` | Vertical scroll | scroll view | bar hides on long scroll, returns on scroll up | `flows/04_scroll_nav_hide.yaml`, Jest |
| Directory | `/(resident)/directory` | Search, category chips, Call | input, chips, button | search and call a resident | `flows/02_tabs.yaml` (visibility) |
| Settings | `/(resident)/settings` | Theme Mode Light/Auto/Dark | segmented control | changes theme without error; choice survives restart | `flows/06_settings_theme.yaml`, Jest (`ThemeToggleSwitch`, `useSettings.theme`) |
| Settings | all tabs | saved theme restore | behavior | restored once per session, not on every tab switch | Jest (`useSettings.theme`) |
| AI | modal over any tab | Chat, Live Voice, input, send, close | modal | opens full height, accepts text | `flows/02_tabs.yaml` (opens/closes) |
| Bottom bar | all tabs | Home, View All, Directory, AI, Settings | 5 buttons | switch once on touch-down; AI opens assistant | `flows/02_tabs.yaml`, Jest |
| Bottom bar | all tabs | hide/show on scroll | behavior | hides after long scroll down, returns on small scroll up | Jest (`bottomNavScroll.behavior`) |
| Buttons | app-wide | pressed state | behavior | every variant changes on press | Jest (`buttonPressedStates`) |

## Feature screens (opened from All Features)

| Group | Route | Feature | Type | Expected | Test |
|---|---|---|---|---|---|
| visitor_management | `/(resident)/visitor` | Resident Passes | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| visitor_management | `/(resident)/visitor/admin` | Admin Console | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| visitor_management | `/(resident)/visitor/admin/community-passes` | Community Passes | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| visitor_management | `/(resident)/visitor/admin/blacklist` | Visitor Blacklist | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| visitor_management | `/(resident)/visitor/admin-logs` | Admin Gate Logs | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| visitor_management | `/(resident)/visitor/gate-console` | Gate Console | feature tile | opens without error screen; back returns to All Features | `flows/07_visitor_management.yaml` |
| amenities_facilities | `/(resident)/amenities/discover` | Discover Amenities | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/my-bookings` | My Bookings | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/admin-master` | Amenity Master | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/admin-bookings` | Booking Queue | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/settings` | Amenity Settings | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/admin-calendar` | Admin Calendar | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/maintenance` | Maintenance | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/dashboard` | Amenity Dashboard | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/ledgers` | Ledgers | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/scanner` | Security Scanner | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| amenities_facilities | `/(resident)/amenities/security-logs` | Security Logs | feature tile | opens without error screen; back returns to All Features | `flows/08_amenities_facilities.yaml` |
| complaints_helpdesk | `/(resident)/complaints/dashboard` | Complaints Stats | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| complaints_helpdesk | `/(resident)/complaints/raise-ticket` | Raise Ticket | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| complaints_helpdesk | `/(resident)/complaints/my-tickets` | Track Tickets | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| complaints_helpdesk | `/(resident)/complaints/manage` | Complaint Queue | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| complaints_helpdesk | `/(resident)/complaints/staff` | Staff & Vendors | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| complaints_helpdesk | `/(resident)/complaints/assignee` | Assignee Console | feature tile | opens without error screen; back returns to All Features | `flows/09_complaints_helpdesk.yaml` |
| notice_board_polls | `/(resident)/community-engagement` | Community Engagement | feature tile | opens without error screen; back returns to All Features | `flows/10_notice_board_polls.yaml` |
| notice_board_polls | `/(resident)/notices/active-board` | Resident Feed | feature tile | opens without error screen; back returns to All Features | `flows/10_notice_board_polls.yaml` |
| notice_board_polls | `/(resident)/community-engagement/ledger` | Manage Engagement | feature tile | opens without error screen; back returns to All Features | `flows/10_notice_board_polls.yaml` |
| digital_wallet | `/(resident)/billing/wallet` | Digital Wallet | feature tile | opens without error screen; back returns to All Features | `flows/11_digital_wallet.yaml` |
| digital_wallet | `/(resident)/billing/history` | Financial History | feature tile | opens without error screen; back returns to All Features | `flows/11_digital_wallet.yaml` |
| financial_billing | `/(resident)/billing` | Billing & Invoice Dashboard | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/billing/my-dues` | My Dues | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/billing/my-dues` | My Invoice | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/admin/billing/assessments` | Assessments | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/admin/billing/ledger` | Billing Ledger | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/admin/billing/expenses` | Community Expenses | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| financial_billing | `/(resident)/admin/billing/community-finance` | Community Finance | feature tile | opens without error screen; back returns to All Features | `flows/12_financial_billing.yaml` |
| staff_management | `/(resident)/admin/staff/directory` | Staff Directory | feature tile | opens without error screen; back returns to All Features | `flows/13_staff_management.yaml` |
| staff_management | `/(resident)/admin/staff/attendance` | Staff Attendance | feature tile | opens without error screen; back returns to All Features | `flows/13_staff_management.yaml` |
| staff_management | `/(resident)/staff/my-staff` | Unit Allocations | feature tile | opens without error screen; back returns to All Features | `flows/13_staff_management.yaml` |
| staff_management | `/(resident)/staff/dashboard` | Staff Portal & Pass | feature tile | opens without error screen; back returns to All Features | `flows/13_staff_management.yaml` |
| administration_security | `/(resident)/admin/users` | User Management | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/villas` | Unit Management | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/role-builder` | Role Builder | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/workspace-settings` | Workspace Settings | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/integrations` | Integration Hub | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/organizations` | Org Manager | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| administration_security | `/(resident)/admin/audit-logs` | Audit Logs | feature tile | opens without error screen; back returns to All Features | `flows/14_administration_security.yaml` |
| community_directory | `/(resident)/directory` | Directory | feature tile | opens without error screen; back returns to All Features | `flows/15_community_directory.yaml` |
| community_directory | `/(resident)/notes` | Community Notes | feature tile | opens without error screen; back returns to All Features | `flows/15_community_directory.yaml` |

Not tested yet: deep interactions inside these screens (forms, filters, approvals), Auth sub-screens, Profile, Notes, Invite. Flows are written but not yet run: Maestro 2.13.0 hangs on this Mac (iOS 26.3).

## Interaction flows (written, not yet run)

| Screen | Element | Expected | Test |
|---|---|---|---|
| Raise Ticket | Continue with empty title | alert "Please enter an Issue Title / Subject." | `flows/16_raise_ticket.yaml` |
| Raise Ticket | Continue / Back across 3 steps | steps advance and return, title kept; flow stops before Submit | `flows/16_raise_ticket.yaml` |
| Visitor Passes | New Invite sheet, empty Generate, name input | sheet stays open on empty submit; accepts text | `flows/17_visitor_pass.yaml` |
| Discover Amenities | Search no-match then clear | no error screen | `flows/18_amenity_discover.yaml` |
