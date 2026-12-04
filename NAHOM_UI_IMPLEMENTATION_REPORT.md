# NAHOM Mobile — UI/UX Implementation Report

What was changed in the "Residence" redesign of `mobile/mobile-app`, what was tested and how, and
what is still open. The findings that led here are in `NAHOM_UI_AUDIT.md`; the rules are in
`NAHOM_DESIGN_SYSTEM.md`.

Baseline for every comparison below is commit `3fdfb719`, the last commit before the redesign.
Branch: `UI-update-Nahom-App`.

---

## 1. Summary

- The whole app now uses one design system: brand tokens, one type scale, one button, shared
  panels, states and motion.
- 578 frontend files changed, all under `mobile/mobile-app`. Outside that folder only two
  documents changed (`NAHOM_UI_AUDIT.md`, `NAHOM_DESIGN_SYSTEM.md`) and this report was added.
- **The backend was not modified.** No file under `backend/` or any other server folder is in the
  change set. No dependency was added: `package.json`, the lock file and `app.json` are unchanged.
- No service, store, slice, hook, API, validation or navigation-config file was changed.
- Type-check: 3 errors, all in one file and all present before the redesign (section 6).
- Jest: 118 suites, 1,297 tests and 45 snapshots, all passing (same counts as before the redesign).
- Verified on screen on one device only: an iPhone 17 simulator, light theme, signed in as a
  Super Admin. Everything else in section 5 is either partly tested or not tested, and is marked so.

---

## 2. What changed

### 2.1 Foundations

| Area | Change |
| --- | --- |
| Colour | `global.css` holds one light and one dark token set built on the brand palette: orange `#FF8A24` / `#FF7A3D`, navy `#101D35` / `#172B4D`, light canvas `#FFF7F4`, dark canvas `#0F172A`. Status colours (success, warning, info, danger) are tokens. |
| Tokens in code | `lib/theme/` mirrors the tokens for icon colours, SVG and native props (`useTheme`), breakpoints (`useResponsive`) and motion. |
| Type | Two defects that stopped written sizes from rendering were fixed (`components/ui/text.tsx`, `lib/utils.ts`); text below 12px was raised. |
| Button | One implementation (`components/ui/button.tsx`); `components/common/Button` re-exports it. All sizes are pills. Labels on orange are navy, for contrast. |
| Tailwind | `tailwind.config.js` gained status colours, elevation, control sizes and tablet breakpoints. |

### 2.2 Layout language

- **Inner screens** (`ScreenShell`, about 90 screens): navy header band with white title, back
  button and actions in a white capsule; content in an ivory sheet with rounded top corners.
- **Sections** are white panels (`rounded-3xl`, soft shadow) with the title inside. Bordered cards
  nested in cards were flattened.
- **Features and shortcuts** are icon circles with a label underneath, in grids of 3, 4 or 6
  columns by device, not tile cards.
- **Stats** are separate stat cards with a round tinted icon.
- **Buttons, chips, tabs and segmented controls** are pills. A selected chip is orange with navy
  text.

### 2.3 Home and app entry

- **Entry animation**: the logo mark draws stroke by stroke, the wordmark rises letter by letter,
  then an iris reveal opens to the app. Cross-fade only when Reduce Motion is on.
- **Home**: navy greeting card; banner carousel with scale, fade and parallax; stretching pager
  dots; Quick Actions as one panel of icon circles that pop in one after another. Which actions
  appear is still decided by the existing role filtering, which was not touched.
- **Navigation**: restyled header, bottom bar with a springing active capsule, and the role,
  profile, notification and global-navigation sheets.

### 2.4 Modules

| Module | Redesigned by hand | Token, panel and pill pass only |
| --- | --- | --- |
| Sign-in and onboarding | Login, OTP, invite and no-community screens | — |
| Visitors and gate | Resident and admin hubs, pass lists, gate console, walk-in console, blacklist, audit logs, pass and log cards | Wizard steps (cab, delivery, group, guest, service), pass detail modals, camera capture modal |
| Amenities | Discover, detail, booking wizard, calendar, bookings, ledgers, booking queue | Creation wizard, maintenance wizard, admin cards, small sheets |
| Billing, wallet, expenses | My dues, invoice details, payment result, wallet, personal-expense dashboard, admin billing dashboard, receipts | Assessment wizard, billing sheets and drawers, community-finance cards |
| Complaints and staff | Dashboard, ticket lists, raise ticket, assignee queue, admin board, report issue, staff directory, attendance, staff dashboard | Detail sheets and action modals, staff forms and filters |
| Community | Directory and chat, notes, notices dashboard, notice and poll detail, create notice, engagement dashboard | Poll and notice modals, engagement wizard steps |
| Admin, profile, settings, AI | Users, roles, units, invitations, integration hub, workspace settings, profile, account, settings, notifications, AI chat | Invite, role and edit modals, permission matrix |

"Pass only" means the file uses the tokens, type scale, panels and pill controls, but its internal
layout was not reworked and it has no entrance animation of its own.

### 2.5 Changed files

578 files, by area:

| Area | Files |
| --- | --- |
| `src/features/*` (26 of 27 modules) | 363 |
| `components/*` | 160 |
| `app/*` (routes) | 47 |
| `lib/theme`, `lib/utils.ts`, `global.css`, `tailwind.config.js` | 8 |
| Tests and one snapshot file (counted in the areas above) | 5 |

Full list:

```
git diff --name-only 3fdfb719 -- mobile/mobile-app
git ls-files --others --exclude-standard mobile/mobile-app
```

---

## 3. What did not change

Checked with `git diff 3fdfb719` over the whole repository:

- Nothing under the backend or any path outside `mobile/mobile-app`, apart from the documents.
- No package, lock or app-config file.
- No file under a `services`, `api`, `store`, `slices`, `hooks`, `validation` or `utils` folder.
- Labels and wording: unchanged. Where a file moved from React Native's `Text` to the app's
  `Text` (which translates its children), `skipTranslate` was added so the words stay the same.
- Role-based visibility, navigation targets, handlers, form validation and API calls: unchanged.

---

## 4. Changes that go slightly beyond restyling

These keep the same labels and handlers but are visible shifts in emphasis or behaviour. Each can
be reverted on its own.

**Shell and home**
- Inner-screen headers no longer hide on scroll; they stay fixed.
- The app-entry animation stays up for at least 1.15 seconds (it was 0.12).
- The greeting's wave emoji is now a waving-hand icon.
- Labels on orange buttons are navy instead of white.

**Button colours**
- Several green, blue, amber or red-tinted buttons are now the standard orange primary or a neutral
  secondary: "New Notice", wallet "Add Money", "Top Up Wallet", "Honor & Deactivate", "Confirm &
  Mark as Paid", "Accept Job", "Start Work", "Resume Work", report-issue submit, "Edit Unit".
- Wallet "Refund", "Download PDF" and personal-expense "Delete Record" are quieter (secondary or
  outline).
- "Approve Entry" for walk-ins is solid green.
- Debit amounts in wallet and payment history are red (they were neutral).

**Content and decoration**
- Profile header: with no uploaded banner it shows a tinted surface instead of loading a stock
  placeholder photo. An uploaded banner still shows.
- Two looping "pulse" dots (tripwire banner, facility notices) are static, because they ignored
  Reduce Motion.
- New decorative icons on issue-report cards and staff dashboard stat cards.
- My Dues: the wallet and history shortcuts sit in their own panel below the hero.

**Technical**
- Tablet lists (users, roles, units, invitations, connections) remount when the column count
  changes on rotation.
- Accessibility roles, states and larger hit areas were added to custom pressables; none removed.
- `keyboardShouldPersistTaps="handled"` was added to the directory chat list and notes composer.
- Unused imports were removed in a few files; a scripted cleanup removed blank-only lines.

---

## 5. Testing

### 5.1 Automated

| Check | Result |
| --- | --- |
| TypeScript (`tsc --noEmit`) | 3 errors, all pre-existing, in `app/(resident)/amenities/admin-master.tsx` |
| Jest, full suite | 118 suites, 1,297 tests, 45 snapshots: all pass |
| ESLint | Fails on the repository's own rule that forbids importing `lib/theme` (section 7) |

Test files changed, and why:

| File | Change |
| --- | --- |
| `components/__tests__/__snapshots__/designSystemTokens.test.tsx.snap` | Regenerated: 45 snapshots record class names, which changed by design |
| `components/__tests__/designSystemTokens.test.tsx` | Updated for the new tokens |
| `components/common/__tests__/Button.test.tsx` | Finds the loader by its progress-bar role |
| `components/navigation/__tests__/MobileHeader.test.tsx` | One assertion updated for the new header markup |
| `components/ui/__tests__/ScreenShell.test.tsx` | Subtitle class updated for the navy header |

### 5.2 iOS simulator

| Device | Status |
| --- | --- |
| iPhone 17, portrait, light theme, signed in as Super Admin | **Tested.** Home, all features, settings, profile, notifications, visitor hub and admin logs, amenities discover, my dues, wallet, complaints, staff, notices, directory, community engagement; app-entry animation reviewed frame by frame |
| Dark theme on device | **Not tested.** The app's theme switch needs a tap, and no tap automation was available |
| Small iPhone, large iPhone | **Not tested on a simulator.** Covered only by the web check below, on public screens |
| iPad, portrait and landscape | **Not tested on a simulator.** A second simulator would need a fresh sign-in, and no test credentials were available |
| Landscape on iPhone | **Not tested** |
| Other roles (resident, guard, staff, admin) | **Not tested.** Only the Super Admin session was available |
| Flows that submit data (create pass, book amenity, pay, raise ticket) | **Not exercised.** Screens were opened and inspected, not driven |

### 5.3 Web (Playwright)

Scripted Playwright against the Expo web build. Only screens reachable without signing in could be
covered: login, OTP, no-community, invitation screens and the not-found redirect.

- 9 routes × 5 viewports (340, 402, 440, 820 portrait, 1180 landscape) × light and dark = 90 runs.
- 82 rendered with no horizontal overflow, no clipped text, no error screen and no console errors
  from the app.
- 7 failed to load because a source file was being edited at that moment (a transient bundler
  error), and 1 reported an overflow on the OTP screen whose screenshot shows none. These 8 were
  not rerun.
- **Signed-in screens were not tested on web.** That needs a test account.

### 5.4 Android

**Not tested.** No Android emulator or `adb` is installed on this machine.

---

## 6. Issues found that were left alone

These are outside a UI-only change. They are reported, not fixed.

**Frontend logic, pre-existing**
- `app/(resident)/amenities/admin-master.tsx` imports `getAmenityTemplateById` and uses
  `handleSelectTemplateForCreation` and an `onSelectTemplate` prop. None of the three exists in the
  source, in this branch or before it. This is the cause of the 3 type errors; selecting a template
  on that screen would fail at run time.
- `AdminGateLogCard`: the "Inspect Trail" button has no handler.
- `MaintenanceTaskCard` passes a class name where `ListCard` expects a colour value, so the tint
  has no effect.
- `ListCard`: `variant="row"` and `isLastItem` have no effect.
- `BulkUploadVillasModal.tsx` is not valid UTF-8 in git.
- My Dues shows "Maintenance Invoices ( (0)": the translated label already ends in a bracket.

**Backend or data**
- The notices dashboard shows "Failed to fetch notice statistics" for the Super Admin session.
  Not investigated, since the backend is out of scope.
- The local backend returns 503 for sign-in SMS, which is why web sign-in could not be tested.

---

## 7. Open items

**Decisions for the owner**
- **ESLint rule against `lib/theme`.** `eslint.config.js` forbids importing `lib/theme` ("single
  source of truth is global.css"). The redesign reintroduces `lib/theme` for values that classes
  cannot carry (icon colours, SVG, charts). Either relax the rule or the lint step keeps failing.
- **Entry animation length.** 1.15 seconds minimum. Shorten if app start should feel faster.
- **Amenity detail.** The floating bottom navigation stays visible above the "Book Now" bar.
  Hiding it on that screen would be cleaner, but that is a navigation behaviour change.

**Not finished**
- The files listed as "pass only" in section 2.4 have not had their internal layout reworked.
- `guard/VisitorCameraCaptureModal.tsx` was not touched: white text on orange buttons, fixed top
  and bottom padding instead of safe-area insets, 40pt controls.
- Shared `StatusBadge`, `KPICard`, `TimelineItem` and `SearchFilterBar` still hold hard-coded
  colours; the `success`, `warning-solid` and `info-solid` button variants use raw palette classes.
- With two header actions and a long title (Notice Board dashboard), the title shrinks and wraps.
- Staff filter chips use the navy selected style; other modules use orange.
- Eight amenities test files stub the animation library in a way that breaks if a screen they
  render uses the `enter.fade` preset.

**Needed to finish testing**
- A test account per role, for signed-in web and iPad checks.
- An Android emulator or device.
- The branch is committed locally but not pushed: the stored GitHub credential has no write access
  to the remote. Run `git push -u origin UI-update-Nahom-App` with an account that does.
