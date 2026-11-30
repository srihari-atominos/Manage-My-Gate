# NAHOM — Next-Generation Product, UX & Architecture Strategy

**Document type:** Engineering and product strategy for the next development cycle
**Audience:** NAHOM engineering leadership, product, and the implementation team
**Companion:** read `NAHOM_POST_AUDIT_ANALYSIS.md` first — it establishes which audit findings survived verification
**Date:** 2026-11-29
**Status:** Strategy and planning only. No source code was modified.

---

## 1. Strategic position

### 1.1 What NAHOM actually is

NAHOM is a **multi-role residential-community operations platform**, not a consumer app with a single happy path. The route tree makes this explicit: `(auth)`, `(resident)`, `(visitor)`, `invite` — and within `(resident)`, 15 modules spanning resident self-service (`visitor`, `amenities`, `complaints`, `billing`, `notices`, `polls`) and operator tooling (`admin`, `staff`, `visitor/gate-console`, `visitor/admin-logs`, `expense-manager`).

This matters strategically because **the operator screens and the resident screens have different quality bars**, and treating them identically is the main reason the design system drifted. A gate guard scanning 200 passes per shift needs density, speed and glanceability. A resident booking a clubhouse twice a month needs clarity and reassurance. The current codebase applies one visual language to both and then patches around the mismatch with bespoke one-offs — which is exactly the drift the audit measured.

### 1.2 Honest assessment

NAHOM is **not** a poorly built application. Verified strengths:

- **Composition discipline exists where it was applied.** `app/(resident)/visitor/cab-pass.tsx` and `delivery-pass.tsx` are 35-line wrappers delegating to a shared `VisitorPassWizard`. That is good architecture. `admin/villas.tsx` composes `ScreenShell` + `SearchFilterBar` + `EmptyState` + `FlatList` + `VillaCard` + modals — textbook.
- **The text primitive won.** `components/ui/text.tsx` has 420 importers vs 56 files using RN `Text`. A shared primitive genuinely took hold.
- **Dark mode is broadly real** — 742 `dark:` utilities across 170 files, only 24 files branching in JS.
- **Accessibility is further along than the audit claims** — 694 labels, 546 roles, across 325 files.
- **RTL utility hygiene is 94%** — 655 logical vs 42 physical spacing utilities.
- **Virtualization primitives exist and are used** — `PaginatedList` in 31 files, `FlatList` in 19.
- **Real test investment** — 146 test files, 745 tests, plus two E2E Jest configs and device checklists.
- **Feature depth is substantial** — the visitor domain alone has 13 component families (`cab`, `delivery`, `guest`, `group`, `guard`, `service`, `walkin`, `tripwire`, `admin`, `history`, `shared`, `wizard`).

The problems are **structural, not cosmetic**, and they cluster in four places:

1. **No enforcement layer.** No ESLint at all. Every design rule in the repo is documentation, and documentation decays. This is the root cause of drift, and the audit does not mention it.
2. **A type-broken shared component layer.** 24 of the ~40 files failing `tsc` are the shared components. The layer everything is supposed to depend on is the least sound part of the tree.
3. **No working regression net.** 49 of 117 Jest suites fail from one Reanimated-4 setup incompatibility.
4. **Four token sources, three dead.** Theming truth lives in `global.css`; `lib/theme.ts`, `src/design-system/tokens/` and the `brand.*` palette are dead weight that actively misleads.

**Strategic conclusion:** NAHOM does not need a redesign. It needs **enforcement, type-soundness, and consolidation** — after which visual polish becomes cheap and durable. Doing polish first, as the Gemini roadmap proposes, buys appearance that will drift again within two feature cycles.

### 1.3 Two decisions block the cycle

Both are business/design calls, not engineering ones. Phase 1 cannot responsibly start without them.

**Decision 1 — Brand.** `#FF8A24` and `#101D35` appear **zero times** in the codebase. The live primary is `#FF7A3D`, and nine distinct orange literals are in circulation.

| Option | What it is | Cost | Risk |
| :--- | :--- | :--- | :--- |
| **1a — Consolidate (recommended)** | Collapse the nine oranges onto the current live `#FF7A3D` | Low | Low — no perceived change, pure cleanup |
| **1b — Re-brand** | Move to `#FF8A24` + `#101D35` as the audit assumes | Medium–High | Needs design sign-off, WCAG re-validation, full screenshot diff |

I recommend **1a for this cycle**. It delivers the real benefit (one orange, dark-mode-correct, enforceable) without coupling an engineering cleanup to an unapproved brand change. If the business does want 1b, do it as a deliberate, separately-approved step **after** Phase 1 lands — at that point it is a one-line change to `global.css` plus a screenshot review, because consolidation will have removed every literal.

**Decision 2 — Canonical Button.** `components/ui/button.tsx` has **181** importers and a richer API (cva variants, `TextClassContext`, `leftIcon`/`rightIcon`). `components/common/Button.tsx` has **40**. The audit mandates migrating *to* the 40. Recommendation: **standardize on `ui/button.tsx`**, migrate the 40, deprecate `common/Button.tsx`.

---

## 2. Product-experience strategy

Scoped to improving existing features. Genuinely new product ideas are quarantined in §2.4 and are **not** part of the recommended cycle.

### 2.1 The resident's real journey

Thinking as a gated-community resident rather than a developer, the high-frequency paths are narrow:

1. **Let someone in** — a guest, a cab, a delivery, a domestic helper. By far the most frequent action.
2. **Find out what's happening** — notices, poll, complaint status.
3. **Pay something** — dues, invoice.
4. **Book something** — an amenity, occasionally.

Everything else is long-tail. The strategic implication: **the visitor-pass flow and the dashboard's first screenful carry almost all of NAHOM's perceived quality.** Investment should be weighted accordingly, rather than spread evenly across 119 screens as a "migrate every file" roadmap implies.

### 2.2 Highest-leverage experience improvements

| # | Improvement | Why it matters | Verified basis |
| :-- | :--- | :--- | :--- |
| **E1** | **Make the dashboard answer "what needs me?"** Today it is `RoleBasedGreeting` + `HeroBanner` + `QuickActionsGrid` — navigation, not status. A resident cannot see an unpaid due, an arriving visitor or an unread notice without navigating. | Converts the most-visited screen from a menu into a daily-value surface; reduces taps on the top-4 journeys | `dashboard.tsx` composition verified; no activity/status surface exists |
| **E2** | **Unify confirmation UX.** `Alert.alert` in 67 files vs `ConfirmationModal` in 43. Two different idioms for "are you sure", one of them OS-native and un-themeable. | Consistency on exactly the moments where users are most anxious (delete, cancel, pay) | counted |
| **E3** | **Fix dark mode in auth.** `_layout.tsx:307` forces light for all `(auth)` routes — a white flash through login/OTP for dark-mode users. | First impression of the app, every cold start | code-verified |
| **E4** | **Resolve the complaints priority/status colour collision.** "Pending" (warning yellow) vs "Medium" priority (also yellow) are visually indistinguishable. | Residents misread ticket state; this is an information-design defect, not a palette nit | audit Module 12, accepted as a genuine qualitative finding |
| **E5** | **Image loading strategy.** 69 raw `<Image>` usages, zero placeholders, no `expo-image`, no disk cache. Avatars, notice attachments, amenity photos all re-fetch and pop in. | Most visible "cheap app" signal on mid-range Android | counted; `expo-image` absent from `package.json` |
| **E6** | **QR pass presentation.** Adopt the audit's brightness-boost idea; this is the moment a resident is standing at a gate with a guard waiting. | High-stakes, high-visibility, low effort | audit Module 18, endorsed |
| **E7** | **Touch-target floor.** 62 `hitSlop` against 916 pressables. Close buttons and filter chips are the usual offenders. | Direct usability, especially for older residents | counted |
| **E8** | **Empty/loading/error state coverage.** `EmptyState` 48 files, `ErrorBanner` 50, `Skeleton` 24, `ActivityIndicator` 44 — a four-way split in how absence is communicated. | Perceived polish and reduced confusion on slow networks | counted |

### 2.3 Operator-experience improvements

Operator screens (`gate-console`, `admin-logs`, `walk-ins`, `admin/*`) are where density matters and where generic resident styling fits worst.

- **Introduce an explicit density mode** rather than letting operator screens drift into bespoke styling. A `compact` variant on `ListCard`/`ListItem` is the structural fix for a problem currently solved by one-off inline styles.
- **`gate-console` and `visitor/admin/index` are among the ~4–6 genuine unbounded-list cases.** These are exactly the screens that handle the largest datasets, so virtualization work should start here rather than on the statically-bounded `settings/index`.

### 2.4 Optional future product ideas — explicitly out of scope

Recorded for completeness, deliberately **not** recommended for this cycle. Each is a product initiative needing its own discovery.

- **SOS / emergency broadcast.** Does not exist today (verified: zero `\bSOS\b` matches). The audit's press-and-hold design thinking is sound and should be reused *if* this is ever built. Building it because an audit described it as already-broken would be the wrong reason.
- **Vehicles & parking management.** Also does not exist (no routes; `admin/villas.tsx` is property management). A plausible roadmap item for a gated community, but greenfield.
- **True RTL layout mirroring.** Currently locked off by deliberate design at six call sites plus a global CSS lock. A real initiative with real risk, not a polish task.
- Resurrecting `src/modules/` (`automation-engine`, `staff-operations`) — currently dead code with 0 importers. Delete now; rebuild deliberately if ever wanted.

---

## 3. Architecture strategy

### 3.1 No rewrite

There is no technical evidence for a rewrite. The stack is current (Expo 58, React 19.3, RN 0.88, Reanimated 4.7, RTK 2.12, TS 6.0), the feature-folder structure under `src/features/` is coherent across 27 domains, and route-level composition is already good where it was applied. The problems are enforcement, type-soundness and duplication — all addressable in place.

### 3.2 Token architecture: collapse four sources to two

**Target state:**

```
global.css              ← SINGLE source of truth for semantic colour
  :root { --primary, --background, --card, --border, --muted, ... }
  .dark:root { ...overrides... }
        │
        ▼
tailwind.config.js      ← maps semantics to classes; owns scale tokens
  colors:      hsl(var(--token))        (semantic → CSS vars)
  status.*:    domain state palette     (the ONE legitimate hex block)
  fontSize:    the deliberate enlarged mobile scale  (do not shrink)
  borderRadius: calc() from --radius
        │
        ▼
NativeWind classes in components   ← the only way components consume colour
```

**Deletions** (all verified 0-importer or 1-dead-importer):
- `lib/theme.ts` (338 lines, 5 presets) — and `NAV_THEME` with it
- `src/design-system/tokens/` (7 files)
- `brand.*` in `tailwind.config.js` (0 `*-brand-*` usages; hardcodes the stale `#172B70` navy)

**Retentions:**
- `status.*` in `tailwind.config.js` — **145** live `*-status-*` usages. Keep the **live** values (`success #10b981`, `warning #f59e0b`, `danger #f43f5e`, `info #245fa8`, `critical #51418f`, `neutral`, `gold`). Do **not** substitute the audit's table, which came from the dead token file and would restyle 145 call sites.
- The **enlarged `fontSize` scale**. Its code comment documents the intent ("intentionally 8-12% larger"). Adopt the audit's *names* (Display/Title/Headline/Body/Callout/Footnote/Caption) as a mapping onto these live sizes; do not adopt its *numbers*.
- `--radius: 1.125rem` and the `calc()` chain. Restate the spec's radius table in real computed values (`sm 10 / md 12 / lg 14 / xl 18 / 2xl 22 / 3xl 26`) rather than "standardizing on 16px", which no class produces.

**Rule, enforced by lint:** no hex literal in `app/`, `components/`, `src/`. Colour enters only through `global.css` and `tailwind.config.js`. This is the single rule that prevents the drift from recurring, and it is also the real fix for dark mode — a literal cannot respond to colour scheme.

### 3.3 Theme handling: light/dark

Keep the current mechanism (NativeWind `dark` class on a root `View` + `useColorScheme`); it works and is well adopted.

Two changes:
1. **Remove the auth-route light lock** (`_layout.tsx:307`) or make it a deliberate, documented product choice rather than an inline ternary. If auth genuinely must be light, it should be a themed "always-light surface" token set, not a scheme override that fights the system.
2. **Replace JS colour-scheme branching with `dark:` utilities** where feasible (24 files branch in JS). JS branching cannot be statically verified and is where dark-mode bugs hide. Treat the 24 as a bounded cleanup list, not a sweep.

### 3.4 Animation organisation

Reanimated 4.7.1 is already used in 44 files. The strategy is **centralise the vocabulary, not the usage**:

- A single `lib/motion.ts` exporting named durations and easings (e.g. `motion.fast`, `motion.standard`, `motion.emphasis`, `spring.gentle`) so timings stop being per-file magic numbers.
- Standard entrance/exit presets for sheets, modals and list items, so screen transitions feel like one app.
- **Respect `useReducedMotion`.** It is already mocked in `jest.setup.js`, implying awareness; it should be honoured in the shared presets so accessibility comes for free.
- **Blocked until N2 is fixed:** every Reanimated-touching test suite currently fails to run. Writing new animation code before the harness is repaired means writing it untested.

### 3.5 Platform differences

- **Confirmations:** the `Alert.alert` (67) vs `ConfirmationModal` (43) split is partly a platform artifact. Standardize on `ConfirmationModal` for anything destructive or branded; reserve `Alert.alert` for genuinely OS-level interrupts. This also fixes theming, since `Alert.alert` cannot be themed.
- **Keyboard:** `KeyboardAvoidingShell` and `KeyboardAwareScrollView` both exist, and the latter is among the type-broken files. Pick one, fix its types, and document which to use — keyboard handling is the classic iOS/Android divergence and currently has two competing answers.
- **Haptics:** not installed. Because of three custom config plugins and a native `ios/` tree, adding it is a **native dependency change requiring a rebuild and store resubmission** — it must ride a planned binary release, not a polish sprint.
- **Expo Go is not a valid verification path.** `npm start` uses `--go`, which cannot load the custom native modules. Use a dev client or EAS build for any verification that claims to represent the shipping artifact.

### 3.6 Preventing duplicated styles

Four mechanisms, in order of leverage:

1. **ESLint with `no-restricted-syntax`** — ban hex literals, ban physical spacing utilities (`ml-`/`mr-`/`pl-`/`pr-`), require `accessibilityRole` + `accessibilityLabel` on bare `Pressable`/`TouchableOpacity`. Documentation has already failed; only CI enforcement will hold.
2. **One canonical component per concern**, with duplicates deleted rather than deprecated-in-place (§3.2 of the refactoring plan).
3. **Variant props instead of new components.** The drift pattern is: shared component doesn't fit → engineer writes a bespoke one. Density and tone variants on `ListCard`/`ListItem`/`Badge` remove the motive.
4. **Decide on barrels.** `components/index.ts` and the three category barrels exist, but **zero** files import from `@/components` — a mandated rule with 0% compliance. Either enforce barrel imports by lint or formally drop the rule and standardize on deep imports. The current state is the worst of both.

### 3.7 Navigation consistency

- Target `ScreenShell` adoption across the **119** screens (not "133 routes" — 14 are `_layout` files), with a **documented exemption list** for intentionally full-bleed screens: `(visitor)/scanner.tsx`, QR pass presentation, splash, `PublicVisitorPassScreen`.
- Current adoption is 42/119. The gap is real; the mandate needs to be accurate.
- Keep `expo-router` file-based routing as-is. Note `app/(resident)/amenities/[id].tsx:9` produces a typed-route error (`TS2322`) — typed routes are partly fighting the current link construction and should be fixed, not disabled.

---

## 4. Screen-by-screen strategy

Priorities follow the backlog's P0–P4 scheme. "Current assessment" reflects verified code state, not the audit's description. **No visual/device verification was performed** — layout and spacing judgements are deliberately withheld.

### 4.1 Authentication — `(auth)`: login, otp, no-community, pending-invitations

- **Current:** `OtpInputField` uses fixed 46×52 cells for 6-digit codes. Auth routes are force-lit. `otp.tsx` has a `TS2322` handler-type error. `pending-invitations.tsx` is an unvirtualized `.map()` screen.
- **Problems:** (1) dark-mode users get a white auth flow (E3); (2) fixed 46px cells × 6 risk horizontal **overflow** on ≤320pt devices — note the audit's diagnosis (shrinking below 44pt) is wrong and its fix (48×54) makes overflow worse; (3) type error in the submit path.
- **Direction:** make OTP cells **responsive with a 44pt floor** (flex-basis with `minWidth: 44`, wrapping allowed) rather than a larger fixed size. Resolve the light-lock as a deliberate token choice. Fix the handler typing.
- **Interaction:** keep SMS autofill; add a clear aggregated `accessibilityLabel` for the 6-digit group (a correct audit point).
- **Testing:** 320pt / 375pt / 430pt width snapshots; dark-mode auth pass; VoiceOver/TalkBack read-through of the OTP group.
- **Priority:** **P1** (E3, overflow), P2 (polish).

### 4.2 Dashboard — `(resident)/dashboard.tsx`

- **Current:** 208 lines; `DashboardBackground` + `MobileHeader` + `RoleBasedGreeting` + `HeroBanner` + `QuickActionsGrid` + `BottomNavigationBar` + `CustomiseSheetModal`. FAB inset is **already correct and safe-area aware** (`Math.max(insets.bottom, 24) + 110`). **No activity feed and no SOS bar exist.** `HeroBanner` has four `TS2339`/`TS2322` ref errors (`scrollTo` on a `ScrollView` ref).
- **Problems:** it is a navigation menu, not a status surface (E1). `HeroBanner`'s carousel ref typing is broken. Quick-action tiles are the most likely icon-consistency offender, though this needs visual confirmation.
- **Direction:** add a **"needs attention" band** above quick actions — unpaid dues, today's expected visitors, unread notices — with a strict 3-item cap and a "View all" link. This is where the audit's `.slice(0, 3)` discipline genuinely belongs: as a constraint on something new, not a fix to something existing.
- **Performance:** fix the `HeroBanner` ref types (N1); memoize quick-action tiles; keep the existing inset.
- **Testing:** per-role rendering (resident vs admin vs guard); the attention band with 0/1/3/10 items.
- **Priority:** **P1** (type fixes), **P2** (attention band — the single highest-value UX change in the cycle).

### 4.3 Visitors — `(resident)/visitor/*` (12 routes)

- **Current:** the **strongest module**. `cab-pass.tsx` and `delivery-pass.tsx` are 35-line wrappers over a shared `VisitorPassWizard`; 13 component families under `src/features/visitor/`. Plate input **already** has `autoCapitalize="characters"` + `font-mono` (audit UX-03 is stale). Delivery partner chips **already** use uniform Lucide icons in uniform containers (audit Module 7 is fabricated). `CreateVisitorPassSheet.tsx` has a type error. `visitor/index.tsx`, `gate-console.tsx` and `visitor/admin/index.tsx` are genuine unvirtualized-list cases.
- **Problems:** the three unvirtualized lists are the real ones — and `gate-console` is the highest-volume screen in the app. Modal-backdrop dismissal handling on iOS is worth checking (audit Module 6), though unverified statically.
- **Direction:** preserve the wizard architecture as the model for the rest of the app. Virtualize the three list screens with `PaginatedList`. Add a `compact` density for `gate-console`.
- **Testing:** the existing `e2e/visitor` suite plus `VISITOR_DEVICE_CHECKLIST.md` — once N2 unblocks the harness.
- **Priority:** **P1** (virtualize `gate-console`, `visitor/admin`), P3 (density).

### 4.4 Deliveries — `(resident)/visitor/delivery-pass.tsx` + `delivery/*`

- **Current:** five wizard steps (`DeliveryPartnerStep`, `DeliveryDetailsStep`, `DeliveryValidityStep`, `DeliveryPassReviewStep`, `DeliveryUnifiedPassStep`). Already uses uniform iconography and `Input`.
- **Problems:** none verified. The audit's claim here does not survive inspection.
- **Direction:** no structural work. Include in the token/a11y sweep only.
- **Priority:** **P3**.

### 4.5 Staff — `(resident)/staff/{dashboard,my-staff}` + `src/features/staff/`

- **Current:** two routes; `StaffDirectoryScreen.tsx` has a type error; `StaffAvatar` exists.
- **Problems:** the audit's specific claim (raw `#16a34a` check-in badge) is plausible given 214 hex files but was not individually confirmed; treat as part of the hex sweep rather than a standalone defect.
- **Direction:** migrate status indicators to `StatusBadge` with live `status.*` tokens.
- **Priority:** **P2**.

### 4.6 Vehicles & parking — **does not exist**

- No routes, no feature folder. The audit's Module 10 describes `admin/villas.tsx`, which is **villa/property** management and is already well-composed (`ScreenShell` + `SearchFilterBar` + `EmptyState` + `FlatList`).
- **Direction:** remove from the engineering roadmap. If wanted as a product, it is greenfield (§2.4).
- **Priority:** **P4 / out of scope**.

### 4.7 Amenities — `(resident)/amenities/*`

- **Current:** `dashboard`, `detail/[id]`, `booking/[id]` (170 lines, **zero hex** — audit VIS-05 is false), `calendar`, `ledgers`. `useAmenityBookingWizard.ts` has 3 type errors; `MaintenanceModal` and `ManualBookingModal` each have one. `amenities/calendar.tsx` is an unvirtualized-list case. `amenities/[id].tsx:9` has a typed-route error. A dead duplicate exists at `src/modules/amenities_booking/` (0 importers, ships mock data).
- **Problems:** slot-grid memoization (audit PRF-02) is credible and worth doing; the type errors sit in the booking wizard hook, i.e. the money path. The dead duplicate module is an active trap for anyone searching "amenity booking".
- **Direction:** fix wizard-hook types; memoize slot items; delete `src/modules/amenities_booking/`; standardize the sticky footer on `ActionBar`.
- **Testing:** `e2e/amenity` + `amenityBookingWizard.test.tsx` + `AMENITY_DEVICE_CHECKLIST.md` — gated on N2.
- **Priority:** **P1** (types, dead-module deletion), **P2** (memoization, `ActionBar`).

### 4.8 Complaints — `(resident)/complaints/*`

- **Current:** `ResidentRaiseTicketScreen`, `RaiseTicketForm` (type error), `ComplaintTypeSheet`, `AssignTechnicianSheet`.
- **Problems:** **the priority/status colour collision is a genuine information-design defect** — "Pending" warning-yellow is indistinguishable from "Medium" priority-yellow. This is the audit's best qualitative catch.
- **Direction:** separate the two axes by **form, not just colour** — outline badges with distinct icons for priority (`AlertCircle`) vs status (`Clock`), so they remain distinguishable for colour-blind users and in greyscale.
- **Testing:** greyscale render check; colour-blindness simulation.
- **Priority:** **P2** (E4).

### 4.9 Billing — `(resident)/billing/*` + `src/features/billing/`

- **Current:** `index`, `my-dues`, `invoice/[id]`. `RecordExpenseScreen.tsx` has **4** type errors (the worst single feature file); `AssessmentManagementScreen` and `AssessmentWizardModal` one each.
- **Problems:** the audit's `my-dues` finding (8 raw `TouchableOpacity` with custom shadows and hardcoded sizes) is consistent with the measured drift and is a reasonable refactor target. More importantly, **the payment path carries 6 type errors** — highest-consequence area in the app for silent breakage.
- **Direction:** fix types first; then refactor `my-dues` onto `KPICard` + `ListCard`; centralise currency formatting.
- **Testing:** currency formatting unit tests across locales; invoice snapshot tests.
- **Priority:** **P0** (types in the payment path), **P2** (refactor).

### 4.10 Notices & polls — `(resident)/notices/*`, `(resident)/polls/*`

- **Current:** **all `.jsx`** — `notices/{index,dashboard,manage,polls,[id],active-board,create}.jsx`, `polls/{index,[id]}.jsx`. `notices/dashboard.jsx` is an unvirtualized-list case. `src/features/noticeBoard/` has `MemoizedCategoryChip` — someone already did optimization work here.
- **Problems:** no type coverage at all on a high-traffic resident module (37 `.jsx` files repo-wide, not the 2 the audit names). Poll progress bars lack animation (a fair audit point).
- **Direction:** TypeScript conversion is the main win, and it should be **incremental and mechanical** — one file per PR, no behaviour change — because these are untested resident-facing screens. Animate poll bars with Reanimated once N2 is fixed.
- **Testing:** conversion requires per-file snapshot coverage *before* conversion, since there is currently no net.
- **Priority:** **P2** (conversion), P3 (animation).

### 4.11 Family & tenant management — `src/features/userManagement/`

- **Current:** deletion flows via prop chain `UserCard` → `UserOverflowMenu` → `admin/users.tsx:261` (`setUserToDelete`). **No `ConfirmationModal` inside the feature**; `Alert.alert` used for errors in `EditUserModal` and `BulkInviteModal`. `RoleFormSheetModal` has a type error.
- **Problems:** the confirmation lives in the consuming route — defensible, but **unverified**, and the audit's premise of an existing swipe-to-remove is false (`SwipeableRow` has 0 importers and is hard-broken). The account-deletion path the audit flagged is already correct (`ConfirmationModal`, App Store Guideline 5.1.1(v)).
- **Direction:** verify every destructive path terminates in `ConfirmationModal`; migrate error `Alert.alert` calls to themed feedback.
- **Priority:** **P1** (verify destructive paths).

### 4.12 QR passes — `(visitor)/*`, `components/ui/QRCodeView.tsx`

- **Current:** `QRCodeView` exists; `PublicVisitorPassScreen` renders mono/tracked pass codes; `(visitor)/scanner.tsx` is camera-based.
- **Problems:** no brightness boost at presentation time.
- **Direction:** adopt the audit's `expo-brightness` idea — boost on mount, restore on unmount. **Caveat:** this is another native dependency, so it carries the same rebuild/resubmission cost as haptics (R9) and must ride a planned binary release.
- **Exempt** `scanner.tsx` and public pass screens from the `ScreenShell` mandate (full-bleed by design).
- **Priority:** **P2**, bundled with the next native release.

### 4.13 SOS — **does not exist**

- Verified: zero `\bSOS\b` matches. The audit's single **Critical** item targets absent code.
- **Direction:** remove from the roadmap. Retain the press-and-hold design pattern for if the feature is ever commissioned (§2.4).
- **Priority:** **out of scope**.

### 4.14 Notifications — `(resident)/notifications.tsx`

- **Current:** 660 lines; **already** uses `PaginatedList`, `markAllAsRead` and `headerRight`. Both halves of audit UX-05 are stale.
- **Problems:** none verified beyond the global token/a11y sweep.
- **Direction:** no structural work. Treat as a **reference implementation** for other list screens.
- **Priority:** **P3**.

### 4.15 Profile & settings — `(resident)/profile/*`, `(resident)/settings/*`

- **Current:** both are `.map()`-in-`ScrollView` screens, but over **statically bounded** menus/fields — so they are *not* the performance risk the audit's count implies. `useSettings.ts` owns `setColorScheme`.
- **Problems:** divider/row styling consistency (plausible, unverified visually); `ListItem` exists in `components/common/` and should be the standard row.
- **Direction:** standardize rows on `ListItem`; treat these as the pilot screens for the hex→token sweep since they are low-risk and highly visible.
- **Priority:** **P3**.

### 4.16 Directory, expense-manager, notes — **unaudited by Gemini**

- Three real `(resident)` modules with **zero** audit coverage.
- **Direction:** include in the token/a11y/type sweeps. Assess properly before committing UX work — no findings should be invented for them, which is precisely the error this analysis is correcting.
- **Priority:** **P3** (sweep), assessment first.

---

## 5. Recommended execution order

Detail lives in `NAHOM_PHASED_EXECUTION_PLAN.md`. The strategic logic:

1. **Make change verifiable first.** Fix the Jest harness (one root cause, ~49 suites), fix the 68 type errors (one mechanical pattern, 24 of them in the shared layer), install ESLint with the design rules. Nothing else is safe until this exists, and none of it was in the audit.
2. **Then consolidate the foundation.** Delete the three dead token systems, settle the brand question, enforce "no hex".
3. **Then consolidate components.** One Button (the 181-importer one), one input, one keyboard wrapper; delete `SwipeableRow` or port it; density variants to remove the motive for bespoke styling.
4. **Then the feature-module work** — weighted to visitor and billing, where volume and money are.
5. **Then premium polish** — motion vocabulary, skeletons, micro-interactions. Haptics and brightness ride a planned native release.
6. **Then release readiness** — real device verification on both platforms, which is the one thing static analysis cannot substitute for.

**Why this inverts the Gemini order:** that roadmap puts tokens first and testing nowhere. Its Phase 1 edits dead files; its Phase 2 does a 200-file migration with 49 failing test suites and 68 type errors in the destination components. Reordering costs nothing and removes essentially all of the programme's regression risk.

---

## 6. Biggest technical risks

| # | Risk | Likelihood | Impact | Mitigation |
| :-- | :--- | :--- | :--- | :--- |
| **K1** | **Refactoring without a regression net.** 49/117 suites fail; 200+ files slated for change. | High if unaddressed | Severe — silent breakage in payments and gate access | Fix `jest.setup.js` Reanimated-4 mock **before** any migration. Cheapest risk reduction available. |
| **K2** | **Mass migration onto type-broken components.** 24 shared components fail `tsc`; the roadmap wants 200+ files to depend on them harder. | High | Severe — errors multiply across every call site | Complete the React 19 / RN 0.88 ref-typing fix first. |
| **K3** | **Migrating onto the wrong Button.** The audit would move 181 files onto the 40-importer component. | Certain if followed literally | High — large churn, no benefit, new regressions | Confirm Decision 2; standardize on `ui/button.tsx`. |
| **K4** | **Silent restyling from the audit's design spec.** Its status palette (145 call sites), radii and type scale all conflict with the live implementation. | High | Medium–High — unreviewed visual change, no screenshot net | Keep live values; adopt names only. Establish visual-regression before any token change. |
| **K5** | **Brand change executed as a cleanup.** `#FF8A24` has never existed in NAHOM. | Medium | High — unapproved product change shipped under an engineering ticket | Resolve Decision 1 explicitly before Phase 1. |
| **K6** | **Native-dependency work mis-scoped as polish.** Haptics and `expo-brightness` need prebuild + EAS + store resubmission. | Medium | Medium — missed release window | Batch all native additions into one planned binary release. |
| **K7** | **Verification theatre via Expo Go.** `npm start --go` cannot load the three custom config plugins. | High | Medium — false green signal | Mandate dev-client/EAS build for any shipping-artifact claim. |
| ~~**K8**~~ | ~~Accidental 1.1 GB commit.~~ **Withdrawn — this risk does not exist.** The generated `ios/.gitignore` already covers `Pods/`/`build/`; `git add -An` stages only 21 legitimate native source files. | — | — | None. Residual tracking decision → P3-11. |
| **K9** | **`.jsx` → `.tsx` conversion of untested resident screens.** 37 files, no current coverage. | Medium | Medium — behaviour drift in notices/polls | Snapshot-test each file before converting; one file per PR. |
| **K10** | **27-minute test suite.** Discourages running tests, which is how N2 persisted. | Already occurring | Medium | Parallelise/shard; treat runtime as a tracked metric. |
| **K11** | **Enforcement never lands**, so drift resumes after the cycle. | Medium | High — repeats the current situation | ESLint rules are a Phase-1 deliverable, not a nice-to-have. |

---

## 7. Recommended component architecture

Full detail in `NAHOM_COMPONENT_REFACTORING_PLAN.md`. The shape:

```
global.css + tailwind.config.js        ← tokens (ONE source of colour)
        │
components/ui/            primitives  — button(cva), text, input, Skeleton,
        │                               StatusBadge, ListCard, KPICard,
        │                               PaginatedList, ActionBar,
        │                               ConfirmationModal, ScreenShell, TabBar
        │
components/{common,forms,layout,feedback,navigation,hardware,data}
        │                             composites — TextInput, ListItem, Avatar,
        │                             Chip, SectionHeader, EmptyState,
        │                             ErrorBanner, KeyboardAware* (one, not two)
        │
src/features/<domain>/    domain components, hooks, store, services
        │                             (27 domains; the wizard pattern is the model)
        │
app/<group>/<route>.tsx   thin route shells — compose, don't implement
                                      (cab-pass.tsx at 35 lines is the target)
```

Four principles:

1. **Routes stay thin.** The visitor module already proves this works; the dashboard (208 lines of composition) is an acceptable ceiling.
2. **One canonical component per concern**, duplicates **deleted** not deprecated. Deprecation-in-place is how two Buttons happened.
3. **Variants over new components.** Density and tone props on `ListCard`/`ListItem`/`StatusBadge` remove the incentive that produced 542 bespoke touchables.
4. **Lint is the design system.** The catalog's rules currently have 0% compliance on barrel imports. A rule that isn't enforced isn't a rule.

---

## 8. Summary

**Overall assessment.** NAHOM is a substantial, feature-deep application with genuinely good architectural patterns in its strongest modules and a solid current stack. Its weaknesses are not visual — they are the absence of an enforcement layer, a type-broken shared component layer, a non-functioning test harness, and four competing token sources of which three are dead. The Gemini audit correctly sensed design drift but mis-diagnosed its cause, mis-located several defects, invented two modules, and prescribed a foundation phase that edits dead files. Corrected and resequenced, this is a very achievable cycle: most of the highest-value work is mechanical, low-risk, and high-leverage.

**The ten most important improvements**

1. Repair the Jest harness — one root cause in `jest.setup.js`, unblocks ~49 suites *(P0)*
2. Fix the 68 TypeScript errors, starting with the 24 shared components — one mechanical ref-typing pattern *(P0)*
3. Install and wire ESLint with the design-system rules, plus `lint`/`typecheck` scripts *(P0)*
4. Collapse four token sources to `global.css` + `tailwind.config.js`; delete the three dead systems *(P1)*
5. Settle the brand question, then enforce "no hex literals" — the real fix for dark mode *(P1)*
6. Standardize on `components/ui/button.tsx`; retire the duplicate Button and input *(P1)*
7. Virtualize the ~4–6 genuinely unbounded lists, starting with `gate-console` *(P1)*
8. Turn the dashboard into a status surface with a capped "needs attention" band *(P2)*
9. Unify confirmation UX on `ConfirmationModal`; fix the auth dark-mode lock *(P1–P2)*
10. Add an image strategy (`expo-image`, placeholders, caching) for avatars and attachments *(P2)*

**Recommended first phase.** Phase 0+1 combined: test harness, type errors, ESLint, dead-code deletion, and token consolidation behind the brand decision. All of it is verifiable without a device, none of it changes behaviour, and it converts every later phase from risky to routine.

**Biggest technical risks.** K1 (no regression net) and K2 (type-broken migration targets) dominate — both are prerequisites the audit omitted. K3 (wrong canonical Button) and K4 (silent restyling from a spec derived from dead code) are the costliest ways to follow the audit literally.

**Best execution order.** Verifiability → foundation → components → features → polish → release. Not the audit's tokens-first, testing-never sequence.

---

*Awaiting your approval before any implementation begins. The two blocking decisions are in §1.3.*
