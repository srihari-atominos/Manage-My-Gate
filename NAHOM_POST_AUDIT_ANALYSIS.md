# NAHOM — Post-Audit Technical Analysis

**Document type:** Validation of the five Gemini audit deliverables against the NAHOM source tree
**Audience:** NAHOM engineering leadership and the implementation team
**Repository state analysed:** branch `feature/IOS-liveproduction`, HEAD `36e49ea7`
**Date:** 2026-11-29
**Status:** Analysis only. No source code, API, schema or Gemini document was modified.

---

## 0. How to read this document

The Gemini audit is a useful inventory, but it must not be executed as written. This document records, claim by claim, what is **true**, what is **overstated**, what is **factually wrong**, what is **already fixed**, and which recommendations would **cause regressions**.

Every finding below was verified by direct inspection, grep/AST-style counting, a real `tsc --noEmit` run, and a real Jest run. Where I did not verify something, I say so. Commands and raw outputs are reproducible from the methodology in §8.

**Headline conclusion:** NAHOM's engineering substrate is considerably healthier than the audit implies in some dimensions (accessibility, dark mode, text primitives, RTL utility hygiene, virtualization), and considerably less healthy in dimensions the audit never examined at all (type safety of the shared component layer, test-suite health, dead theming infrastructure, duplicate primitives). **Phase 1 of the Gemini roadmap, as written, would change zero pixels in the running application.** That single finding is the reason this analysis exists.

---

## 1. Verification scorecard

### 1.1 Claims that are accurate

| # | Gemini claim | Verified result |
| :-- | :--- | :--- |
| A1 | 133 app route files | **Exact.** 133 files under `app/`. Composition: 119 screens + 14 `_layout` files. |
| A2 | 130 files use inline `style={{…}}` | **Exact.** 130 files across `app/`, `components/`, `src/`. |
| A3 | 214 files contain hardcoded hex literals | **Exact.** 214 files, 1,177 total hex occurrences. |
| A4 | `lib/theme.ts` holds commented-out presets and exports `THEME_2_VENTOREX_ORANGE` | **True.** Presets `THEME_1_NAHOM_NAVY`, `THEME_2_EMERALD_LUXURY`, `THEME_3_ROYAL_SAPPHIRE`, `THEME_4_SUNSET_AMBER` present; lines 295–299 show four commented exports and the active one. |
| A5 | Active primary is `hsl(18 100% 62%)` / `#FF7A3D` | **True** in both `lib/theme.ts` and `global.css`. |
| A6 | Notices and polls are `.jsx`, not `.tsx` | **True**, and broader than stated — see O4. |
| A7 | `ScreenShell` is not universally adopted | **True.** 42 of 119 screen files reference it (~35%). |
| A8 | Genuine colour drift exists | **True and worse than a single mismatch.** At least nine distinct orange literals are in use: `#ea580c` (25), `#ff7a1a` (24), `#ff5e00` (13), `#ff8c1a` (11), `#ff7a3d` (11), `#ff6a00` (7), `#ff7b3d` (5), `#ffa500` (4), `#f97316` (4). |
| A9 | Destructive confirmation is inconsistent | **True**, and this deserves more weight than the audit gives it (one table row). `Alert.alert` appears in **67 files**; `ConfirmationModal` in **43**. Two parallel confirmation idioms. |
| A10 | Touch targets are under-specified | **True.** Only 62 `hitSlop` occurrences against 916 `<Pressable>`/`<TouchableOpacity>` instances. |

### 1.2 Claims that are materially overstated

| # | Gemini claim | Verified result | Factor |
| :-- | :--- | :--- | :--- |
| O1 | "**37 routes** render unbounded `.map()` inside `<ScrollView>`" — severity High, "identified via AST search" | **9 route files** match (ScrollView + `.map(` + no `FlatList`/`PaginatedList`/`SectionList`/`FlashList`): `all-features`, `pending-invitations`, `settings/index`, `amenities/calendar`, `notices/dashboard.jsx`, `profile/index`, `visitor/index`, `visitor/gate-console`, `visitor/admin/index`. Of these, `settings/index`, `all-features` and `profile/index` map **statically bounded** menu/field arrays and are not a performance risk at all. Genuine unbounded-data candidates: ~4–6 files. | **~4× overstated** |
| O2 | "**131 accessibility labels** … ~42% interactive primitive coverage" | **694** `accessibilityLabel` occurrences and **546** `accessibilityRole` occurrences across **325 files**. Accessibility is far more mature than portrayed. | **5.3× understated** |
| O3 | "**796** UI/component files" | **762** `.tsx`/`.jsx` files across `app/` + `components/` + `src/`. Close, but not a figure to plan against. | minor |
| O4 | "Convert notices and polls `.jsx` → `.tsx`" | **37 `.jsx` files** remain repo-wide, including 10+ routes (`notices/*` ×6, `polls/*` ×2, `community-engagement/create.jsx`). Scope is wider than the two modules named. | scope understated |
| O5 | "**118** cataloged components" (`COMPONENTS_CATALOG.md`) | ~**170** exported components exist under `components/`. The catalog — which the audit treats as authoritative — is stale. | catalog drift |
| O6 | "**204** files bypass `Button` via raw `TouchableOpacity`" | **214 files / 542 occurrences.** The count is roughly right but the *framing* is wrong — see R11. | framing |

### 1.3 Claims that are factually wrong or describe features that do not exist

These are the most damaging entries, because an engineer following the roadmap would spend real effort hunting non-existent code.

| # | Gemini claim | Verified reality |
| :-- | :--- | :--- |
| **W1** | **Module 19 "SOS & Emergency Broadcast"** — "prominent full-width red emergency action row"; **UX-01 rated Critical**: "Emergency SOS triggers on immediate tap"; Roadmap Phase 3 task 4: "replace with 2-second press-and-hold" | **The feature does not exist.** A word-boundary search for `\bSOS\b` across `app/`, `components/`, `src/` returns **zero** matches. No `SosButton`, `PanicButton` or equivalent component exists. (A case-insensitive substring search returns false positives only because `toISOString()` contains the letters "sos".) The highest-severity item in the entire audit is unimplementable. |
| **W2** | **Module 10 "Vehicles & Parking Management"** — "vehicle registration lists, slot allocations, EV charging requests"; "vehicle type icons (Sedan, SUV, Two-Wheeler) vary in stroke weight between 1.0 and 2.5" | **The module does not exist.** No route or screen for vehicles or parking. The file the audit names, `app/(resident)/admin/villas.tsx`, is **villa/property** management — and it is already well built (uses `ScreenShell`, `SearchFilterBar`, `EmptyState`, `FlatList`, `VillaCard`, `DraggableSpeedDial`). The described icon inconsistency is invented. |
| **W3** | **Module 5 Dashboard** — "hero greeting card, quick action grid, **recent activity cards**, and **emergency SOS bar**"; **UX-02 rated High**: "Dashboard renders full activity list instead of 3-item preview"; fix: "enforce `.slice(0, 3)`" | **Neither the activity feed nor the SOS bar exists.** `app/(resident)/dashboard.tsx` (208 lines) composes exactly: `DashboardBackground`, `MobileHeader`, `RoleBasedGreeting`, `HeroBanner`, `QuickActionsGrid`, `BottomNavigationBar`, `CustomiseSheetModal`. There is **no `.slice(` call anywhere in the file** because there is no list to slice. |
| **W4** | **Module 7 Deliveries** — "company logos/chips have uneven aspect ratios and inconsistent padding"; fix: "replace image chips with standardized `<Chip>` with brand iconography and 44pt targets" | **Already the implementation.** `src/features/visitor/components/delivery/DeliveryPartnerStep.tsx` renders uniform Lucide `Package` icons inside uniform `w-12 h-12 rounded-full bg-primary/10` containers. There are no brand image logos. The "fix" describes what the code already does. |
| **W5** | **VIS-05** — `amenities/booking/[id].tsx` "booking CTA uses legacy `#FF7A3D`" | **False.** That file (170 lines) contains **zero** hex literals. |
| **W6** | **UX-06** — "OTP boxes shrink below 44pt on compact screens (iPhone SE)"; fix: "set minimum to 48×54pt" | **Mechanism is wrong and the fix is harmful.** `components/auth/OtpInputField.tsx:32-33` sets **fixed** `cellWidth = 46`, `cellHeight = 52` for 6-digit codes. The cells do not shrink — they cannot. The real risk is the opposite: 6 × 46 = 276px plus gaps will **overflow horizontally** on a 320pt-wide device. Raising cells to 48×54 (288px + gaps) makes overflow **worse**. |
| **W7** | Paths prefixed `features/…` (Modules 4, 6, 17; VIS-04) | **No top-level `features/` directory exists.** The correct prefix is **`src/features/`** (27 feature folders). Every such path in the audit is wrong. |
| **W8** | "Expo Router **v4**" | Actual: **`expo-router ~58.0.28`** (aligned to Expo 58). Other stack facts check out: `expo ~58.0.21`, `nativewind ^4.2.6`, `react 19.3.0`, `react-native 0.88.1`, `typescript ~6.0.3`, `react-native-reanimated 4.7.1`, `@reduxjs/toolkit ^2.12.0`. |
| **W9** | Design System §2: "Font Family: **Plus Jakarta Sans (Primary)** + Hanken Grotesk (Display Headers)" | **Plus Jakarta Sans is never loaded.** `app/_layout.tsx:368-373` loads only `HankenGrotesk_400/500/600/700/800`, and `tailwind.config.js` maps **every** family token (`sans`, `medium`, `semibold`, `bold`, `extrabold`) to HankenGrotesk. `@expo-google-fonts/plus-jakarta-sans` is an **unused dependency**. The typography spec is unimplementable as written. |
| **W10** | `components/forms/OTPInput.tsx` (Module 3) | Does not exist. Actual: `components/auth/OtpInputField.tsx`. |
| **W11** | `components/settings/LanguagePicker.tsx` (Module 23) | Does not exist. |

### 1.4 Issues the audit reports that are already fixed

The audit is stale against the current branch. Five registered defects are resolved — in four cases *exactly* as the audit recommends, and in two cases implemented better than recommended.

| # | Defect | Current state |
| :-- | :--- | :--- |
| **F1** | **VIS-01** (High) — "FAB overlaps bottom card"; fix: "add `paddingBottom: 110`" | **Already fixed, and better.** `app/(resident)/dashboard.tsx:176`: `contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 110 }}` — safe-area aware, which the recommended flat `110` is not. |
| **F2** | **UX-05** (Medium) — "missing Mark All as Read in header slot"; "uses non-virtualized scroll view for large logs" | **Both halves already fixed.** `app/(resident)/notifications.tsx` imports `PaginatedList` (line 5), wires `markAllAsRead` (lines 61, 69, 616), and supplies `headerRight` (line 449). |
| **F3** | **UX-03** (Medium) — "plate input does not enforce uppercase or monospace" | **Already fixed.** `src/features/visitor/components/cab/CabUnifiedPassStep.tsx:215-217`: `autoCapitalize="characters"` + `inputClassName="font-mono text-sm"`. The audit pointed at `app/(resident)/visitor/cab-pass.tsx`, which is a **35-line wrapper** around `VisitorPassWizard` and contains no inputs. The same already-correct pattern also appears in `AdminWalkInRegistrationCard.tsx:171-172`. |
| **F4** | **UX-04** (High) — "deleting lacks destructive confirmation modal" | **Already fixed at the named path.** `app/(resident)/account/index.tsx` uses `ConfirmationModal` for **both** sign-out (line 408) and account deletion (line 421), with an explicit App Store Guideline 5.1.1(v) comment and an `accessibilityLabel`. Note the audit conflated *account deletion* with *family/tenant removal*; see §2.4 for the residual real gap. |
| **F5** | **RTL-01** (Low) — "hardcoded `text-left`/`text-right`" | **Largely already done.** Logical spacing utilities (`ms-`/`me-`/`ps-`/`pe-`) outnumber physical (`ml-`/`mr-`/`pl-`/`pr-`) **655 to 42** (94% logical). `text-start`/`text-end` outnumber `text-left`/`text-right` **125 to 36**. See R8 for why the remaining RTL work is moot anyway. |

---

## 2. The central finding: Gemini Phase 1 is a no-op

This is the most important result in this analysis and it invalidates the roadmap's foundation phase.

### 2.1 The audit edits dead files

Gemini Phase 1 prescribes exactly two code targets:

1. Update `mobile/mobile-app/lib/theme.ts`
2. Update `mobile/mobile-app/src/design-system/tokens/colors.ts`

Import-graph reality:

```
lib/theme.ts
   └── imported by exactly ONE file: src/design-system/tokens/colors.ts
                                          └── imported by ZERO files
```

Verified: `lib/theme.ts` has **1** importer; `src/design-system/tokens/*` (7 files) has **0** importers. `NAV_THEME`, also exported from `lib/theme.ts`, has no consumers either.

**Therefore: completing Gemini Phase 1 in full would change zero rendered pixels.** It would also leave the team believing the brand had been unified when it had not — strictly worse than doing nothing.

### 2.2 Where theming actually lives

The audit never mentions `global.css`, which is the real source of truth.

| Source | Live? | Mechanism | Consumers |
| :--- | :--- | :--- | :--- |
| **`global.css`** | **YES — primary** | CSS custom properties compiled by NativeWind: `metro.config.js:188` → `withNativeWind(config, { input: './global.css', inlineRem: 16 })`; imported at `app/_layout.tsx:4` | Every `bg-primary`, `text-foreground`, `border-border`, `bg-card`, `bg-muted` class in the app |
| **`tailwind.config.js`** | **YES — secondary** | Maps semantic names to `hsl(var(--token))`; additionally **hardcodes** `brand.*` and `status.*` hex | `status.*`: **145** `bg-/text-/border-status-*` usages. `brand.*`: **0** usages (dead) |
| `lib/theme.ts` | **NO** | TS object; 1 importer, itself dead | effectively none |
| `src/design-system/tokens/*` | **NO** | 7 token files | **0** |

Dark mode is driven by a `dark` class toggled on a root `View` (`app/_layout.tsx:446`) plus NativeWind's `useColorScheme`, resolving `.dark:root` variables in `global.css`.

### 2.3 Gemini read the dead file and mistook it for the system

The Design System document's status-colour table is:

> Success `#16A34A` · Warning `#D97706` · Danger `#DC2626` · Information `#2563EB`

That is a **character-for-character match** for the dead `src/design-system/tokens/colors.ts` (`success #16a34a`, `warning #d97706`, `danger #dc2626`, `info #2563eb`).

The **live** palette in `tailwind.config.js` — the one behind 145 class usages — is entirely different:

> `success #10b981` (Emerald) · `warning #f59e0b` (Amber) · `danger #f43f5e` (**Rose**) · `info #245fa8` (Royal) · `critical #51418f` (Indigo) · `neutral #71717a` · `gold #c5a059`

This is strong evidence that the audit's design-system spec was derived from an abandoned token file rather than from the running theme. **Adopting the Gemini status table would silently restyle 145 call sites** — including changing the danger colour family from Rose to Red — with no visual-regression net in place (see N2).

### 2.4 Residual real gap behind F4

The audit's UX-04 named the wrong screen, but a genuine gap sits nearby. `src/features/userManagement/` contains **no** `ConfirmationModal` usage. The deletion path is a prop chain:

`UserCard.tsx:240` → `UserOverflowMenu.tsx:217` `onDeleteUser(user)` → `app/(resident)/admin/users.tsx:261` `setUserToDelete(u)`

The confirmation therefore lives in the consuming route, not the feature. That is defensible, but it should be verified (and is backlogged as **P1-11**) rather than assumed. Separately, the audit's premise that a **swipe-to-remove** interaction exists is false — see N5.

---

## 3. Recommendations that would cause regressions

Ranked by blast radius. These are the entries the implementation team must **not** execute as written.

### R1 — Phase 1 is a no-op *(see §2; highest priority correction)*

### R2 — The audit names the wrong canonical Button

All three prescriptive documents (`NAHOM_UI_AUDIT.md` §4, `NAHOM_DESIGN_SYSTEM.md` §5.1, `NAHOM_CLAUDE_IMPLEMENTATION_PROMPT.md` directive 1) declare `@/components/common/Button` canonical and demand migrating 204+ files onto it.

Actual adoption:

| Component | Size | Importers | Capability |
| :--- | :--- | :--- | :--- |
| **`components/ui/button.tsx`** (lowercase) | 14,157 B | **181** | cva variant system, `TextClassContext` propagation, `leftIcon`/`rightIcon`, `size: default\|sm\|lg\|icon`, web focus-visible states |
| `components/common/Button.tsx` | 9,398 B | **40** | `Pressable`-based, `accessibilityRole="button"` built in |

Executing the directive would **migrate 181 files off the better-adopted, more capable component onto the less-adopted one** — maximal churn in the wrong direction, on a codebase with a broken test suite.

**Correct direction:** standardize on `components/ui/button.tsx`; migrate the 40 → 181, not the reverse. Neither component's size API matches the spec's `sm 36 / md 46 / lg 52`, so the token contract must be reconciled against `ui/button`'s cva scale.

The same duplication exists for inputs, where the audit happens to be right: `components/forms/TextInput.tsx` (**91** importers) vs `components/ui/input.tsx` (**19**) → consolidate on `forms/TextInput`.

Text is already healthy and needs no action: `components/ui/text.tsx` has **420** importers vs **56** files importing RN `Text`.

### R3 — The radii table does not match the implementation

`global.css` sets `--radius: 1.125rem` (18px) and `tailwind.config.js` derives the scale by `calc()`:

| Class | Spec claims | **Actually compiles to** |
| :--- | :--- | :--- |
| `rounded-sm` | 6px | **10px** |
| `rounded-md` | 10px | **12px** |
| `rounded-lg` | 14px | **14px** ✓ |
| `rounded-xl` | 16px | **18px** |
| `rounded-2xl` | 20px | **22px** |
| `rounded-3xl` | 28px | **26px** |

Only `rounded-lg` matches. The instruction "standardize on 16px radius" via `rounded-xl` silently yields **18px**. Any radius work must either change `--radius` (global blast radius) or restate the spec in terms of real computed values.

### R4 — The typography table reverses a deliberate readability decision

`tailwind.config.js` carries an intentionally enlarged mobile scale, with the rationale in a code comment:

> "Readable mobile scale: standard text is intentionally 8-12% larger than the browser defaults while retaining space for touch controls."

Live: `xs 13.5px`, `sm 15.5px`, `base 17px`, `lg 19px`, `xl 21.5px`, plus custom `micro 10px` and `caption 11.5px`.

The Gemini table specifies Body Regular **14pt**, Body Large 16pt, Headline 17pt. Applying it literally would **shrink text roughly 8–12% app-wide**, directly reverting a documented decision, with accessibility consequences for older residents — a core NAHOM demographic. The spec's names can be adopted; its sizes must be re-derived from the live scale.

### R5 — The brand change is a product decision disguised as a cleanup

`#FF8A24` and `#101D35` appear **zero times** in the entire codebase. The audit justifies them with "the prompt mandates NAHOM's primary identity" — i.e. an instruction given to the auditor, not a fact about NAHOM.

So Phase 1 is not "unify drifted tokens to the brand"; it is **"re-brand the application to a colour it has never used."** That requires explicit business/design sign-off and a full visual-regression pass, and it is emphatically not the roadmap's "2 Days / Low risk."

Two legitimate options, both needing a decision from you before any token work starts:
- **(a) Consolidate** the nine in-use oranges onto the current live `#FF7A3D`. Pure cleanup, no brand change, low risk.
- **(b) Re-brand** to `#FF8A24` + `#101D35`. Real design change; needs sign-off, contrast re-validation, and screenshot diffing.

This is the single biggest open question in the whole plan, and the roadmap does not even surface it as a question.

### R6 — Adopting the Gemini status palette silently restyles 145 call sites *(see §2.3)*

### R7 — Mandating `ScreenShell` on "all 133 routes" is wrong twice

133 includes **14 `_layout` files**, which are not screens. The real denominator is **119**. Moreover several screens are intentionally full-bleed and must not be forced into a chrome shell: `app/(visitor)/scanner.tsx` (camera), QR pass presentation, splash, and `PublicVisitorPassScreen` (unauthenticated public view). Target adoption where the shell is appropriate, with a documented exemption list — not "all".

### R8 — The RTL recommendations are moot, and acting on them is risky

RTL is **deliberately and defensively disabled** across four places:

- `app/_layout.tsx:29-30` — `I18nManager.allowRTL(false)`; `I18nManager.forceRTL(false)`
- `src/utils/i18n/index.ts:15-16, 128-129, 158-159` — the same pair, repeated three more times
- `global.css` — a universal lock: `*, *::before, *::after { direction: ltr !important; }`, plus `[dir="auto"], [dir="rtl"], [dir="ltr"] { direction: ltr !important; }`

Arabic ships as a **language** with LTR layout, by design. The repetition of `forceRTL(false)` at six call sites is the signature of a bug that was fought and pinned down.

The audit's Module 23 ("verify RTL mirrored navigation stack transitions") and RTL-01 therefore range from already-done (F5: 94% logical utilities) to actively dangerous: anyone who "enables RTL to verify mirroring" risks reopening whatever drove those locks. **Treat LTR-lock as an intentional product constraint.** If true RTL is wanted, that is a scoped product initiative with its own risk assessment — not a Phase 5 polish checkbox.

### R9 — Haptics is not a JS-only change

The roadmap rates Phase 5 **"2 Days / Low risk"** and prescribes "integrate `expo-haptics` on all primary button presses."

`expo-haptics` is **not installed** (absent from `package.json`; **0** usages). Because the project ships three custom config plugins (`withHardwareFeatures`, `withNahomUpi`, `withNahomAudioStream`, registered at `app.json:188-191`) and a materialized native `ios/` directory, adding it requires a native dependency install → prebuild/EAS rebuild → **new binary → App Store/Play resubmission**. Given recent history (HEAD is "update app to build 28"; prior commits juggle build numbers against App Store Connect), this is a release-cycle cost, not a two-day polish item.

### R10 — "Verify bundling with `npm start`" is an invalid quality gate

The implementation prompt's only verification step is "test and verify bundling after each phase using `npm start`." The `start` script is:

```
expo start --go -c
```

`--go` runs **Expo Go**, which **cannot load custom native modules**. With three custom config plugins and native `ios/`, a green Expo Go bundle proves nothing about the shipping artifact. The real gates are `tsc`, Jest, and a dev-client/EAS build — see `NAHOM_PHASED_EXECUTION_PLAN.md`.

### R11 — "Migrate all `TouchableOpacity` to `<Button>`" is self-contradictory

Three problems:

1. **The design system itself uses `TouchableOpacity`** — 9 files including `ScreenShell.tsx`, `BottomSheet.tsx`, `input.tsx`, `DateRangePicker.tsx`, `DraggableSpeedDial.tsx`, `SheetGrabHandle.tsx`, `RowsPerPageDropdown.tsx`, `GlobalFilterPanel.tsx`, `TimePicker.tsx`. Primitives must be built from primitives; a blanket ban is incoherent.
2. **Most of the 542 occurrences are not buttons.** They are pressable cards, list rows, chips, tabs and sheet backdrops. Forcing them into `<Button>` would wreck layout and semantics (a pressable card should be `accessibilityRole="button"` with a proper label, not a styled CTA).
3. **Distribution contradicts the framing.** Only **19 of 119 screens** use `TouchableOpacity`; the mass (**165 files**) is in `src/features/` components, i.e. the feature-component layer, not the route layer.

The defensible goal is **semantic**, not mechanical: every interactive element must expose a role, a label, and a ≥44pt target. That is achievable with a lint rule plus a `Pressable`-based `Touchable` primitive, without a 214-file rewrite.

---

## 4. Issues the audit missed entirely

These are the findings that change the plan. Ordered by severity.

### N1 — 68 TypeScript errors, and 60% of them are inside the shared design system  ⚠️ **P0**

`npx tsc --noEmit` on `strict: true` → **exit 2, 68 errors across 40 files**. Note `tsconfig.json` **excludes** `**/__tests__/**` and `*.test.ts(x)`, so the true figure is higher.

**24 of the 40 failing files are the shared component layer**, including precisely the components the roadmap wants 200+ files migrated onto:

`common/Button.tsx` · `ui/ListCard.tsx` · `ui/StatusBadge.tsx` · `ui/KPICard.tsx` · `ui/KPIRow.tsx` · `ui/ActionBar.tsx` · `ui/ConfirmationModal.tsx` · `ui/PaginatedList.tsx` · `ui/TabBar.tsx` · `ui/SearchFilterBar.tsx` · `ui/TimelineItem.tsx` · `ui/DetailRow.tsx` · `ui/DetailSection.tsx` · `ui/AttachmentPicker.tsx` · `ui/DateRangePicker.tsx` · `ui/Skeleton.tsx` · `ui/input.tsx` · `forms/TextInput.tsx` · `forms/PinCodeInput.tsx` · `auth/OtpInputField.tsx` · `layout/KeyboardAwareScrollView.tsx` · `dashboard/HeroBanner.tsx` · `feedback/AnimatedSplash.tsx` · `common/SwipeableRow.tsx`

**There is a single systemic root cause: the React 19 / RN 0.88 ref-typing migration was never completed.** The dominant signature (42 × `TS2322`) is:

```
Type 'ForwardedRef<(props: Omit<ViewProps,"ref"> & { ref?: Ref<ReactNativeElement> }) => ReactNode>'
  is not assignable to type 'Ref<ReactNativeElement> | undefined'
```

i.e. the code writes `forwardRef<typeof View, Props>` — passing the **component type** where the **instance type** belongs. Correct forms are `forwardRef<ReactNativeElement, Props>` or `React.ComponentRef<typeof View>`. The `TS2339` cluster (12 ×) is the same mistake on refs: `Property 'scrollTo' does not exist…` (`HeroBanner`, `KeyboardAwareScrollView`) and `Property 'focus' does not exist on type 'TextInputType'` (`OtpInputField`, `PinCodeInput`).

**This is one mechanical pattern across ~24 files — high leverage, low risk — and it is a hard prerequisite for any mass migration onto these components.** The audit does not mention type safety at all.

### N2 — The test harness is broken: 49 of 117 suites fail  ⚠️ **P0**

A real `jest` run (27 minutes wall clock):

```
Test Suites: 49 failed, 68 passed, 117 total
Tests:       18 failed, 727 passed, 745 total
Time:        1612.149 s
```

**All 49 suite failures trace to one root cause.** `jest.setup.js:56` calls `require('react-native-reanimated/mock')`, which is incompatible with Reanimated **4.7.1**:

```
[Reanimated] `setCSSEventHandler` is not available in JSReanimated.   (90 occurrences)
TypeError: (0, _reactNativeWorklets.runOnUISync) is not a function     (10 occurrences)
```

`jest.setup.js:50-55` already contains a `try { … } catch (e) {}` attempt to monkey-patch `JSReanimated.prototype.setCSSEventHandler` — it fails silently. Because `components/ui/button.tsx` imports Reanimated and nearly everything imports that button, the failure cascades across the component tree.

**Consequence: NAHOM has no working regression net, and the plan is to refactor 200+ files.** Fixing this is the cheapest risk reduction available in the entire programme and must precede Phase 2. The 27-minute runtime is a second, separate problem for CI.

*Verified not an issue:* `babel.config.js` uses `react-native-reanimated/plugin`, which in 4.7.1 is a thin re-export of `react-native-worklets/plugin`. No change needed — I checked, because it looked like a defect.

### N3 — No ESLint at all  ⚠️ **P0 for the quality gates**

`eslint` is **not** in `package.json` and **no** config file exists (`.eslintrc*`, `eslint.config.*`). Only `.prettierrc` is present. There is also **no `lint` and no `typecheck` npm script**.

The requested quality gate "ESLint checks" **cannot run today**. This matters beyond compliance: the only scalable way to hold the design-system rules (no raw hex, no physical spacing utilities, required `accessibilityRole`/`accessibilityLabel`, no deep imports) is lint enforcement. Without it, every rule in the Gemini design system decays the moment the refactor ends — which is exactly how the current drift accumulated.

### N4 — Three dead subsystems, one of which the roadmap tells us to edit

| Dead code | Size | Importers | Note |
| :--- | :--- | :--- | :--- |
| `src/modules/` | 21 files | **19 of 21 dead** *(corrected)* | See the correction below. |
| `src/design-system/tokens/` | 7 files | **0** | **Gemini Phase 1 task 2 edits this file.** Also the apparent source of the wrong status palette (§2.3). |
| `lib/theme.ts` + `NAV_THEME` | 338 lines, 5 presets | 1 (itself dead) | **Gemini Phase 1 task 1 edits this file.** |
| `brand.*` in `tailwind.config.js` | `navy #172B70`, `royal`, `indigo`, `magenta`, `orange`, `orangeBright` | **0** `bg-/text-/border-brand-*` usages | Hardcodes the stale Theme-1 navy the audit flags as "leaking" — but nothing consumes it. |

Deleting these removes ~370 lines of actively misleading infrastructure and is the honest version of "Phase 1: unify tokens."

> **Correction (2026-11-30, during Phase 1).** I originally wrote that `src/modules/` had **0 importers** and was entirely dead. **That was wrong, and it would have broken the Redux store.** My grep searched for `src/modules` and `@/src/modules` and so missed **relative** imports — `src/store/store.ts` imports `'../modules/visitor-management/visitorSlice'` (registered as `visitor`) and `'../modules/automation-engine/automationSlice'` (registered as `automation`). This is exactly the grep limitation flagged in §8 assumption 2, and it caught me.
>
> The accurate map, verified by tracing the dependency closure (both live slices import only `@reduxjs/toolkit`, so nothing else in the directory is reachable from them):
>
> - **Live (2 files, kept):** `visitor-management/visitorSlice.ts`, `automation-engine/automationSlice.ts`
> - **Dead (19 files, deleted in Phase 1):** the whole `amenities_booking/` subtree (11 files, including `mockAmenitiesData.ts`); `visitor-management/{WalkInApprovalCard,useGateSocket,visitorApi}` — the card being a dead duplicate of the live `src/features/visitor/components/walkin/WalkInApprovalCard`; `automation-engine/{TriggerNodeBuilder,orchestratorApi}`; and all of `staff-operations/` (3 files), which was reachable only from `src/store/rootReducer.ts` — itself a dead duplicate of the `rootReducer` defined inline in `store.ts`, and also deleted.
>
> The substance of the finding survives (19 of 21 files were dead weight duplicating `src/features/*`), but the headline claim was overstated and the proposed fix — "delete `src/modules/`" — would have removed two live reducers.

### N5 — `SwipeableRow.tsx` is hard-broken, and the audit recommends using it

`components/common/SwipeableRow.tsx:3`:

```ts
import Swipeable from 'react-native-gesture-handler/Swipeable';
```

That entry point **does not exist** in `react-native-gesture-handler@3.3.0` — only `ReanimatedSwipeable` ships. This is a module-resolution failure (`TS2307`), not a type nit: any file importing `SwipeableRow` fails to bundle.

Currently harmless — **0 importers** — but it is a catalogued, apparently-available component. Audit Module 17 recommends swipe-to-remove UX for family/tenant management, which would walk straight into it. (It also means the audit's premise that a swipe-to-remove interaction *exists today* is false.) Either port to `ReanimatedSwipeable` or delete it; do not leave it catalogued.

### N6 — Duplicate primitives, inverted canonicality, unused barrels

Covered in R2 for Button/Input. Additionally: barrel files **do exist** (`components/index.ts`, `components/ui/index.ts`, `components/common/index.ts`, `components/forms/index.ts`), but **zero files import from `@/components`**. Everything deep-imports. So the catalog's mandated import style — restated as directive 1 in the implementation prompt — is used by nothing. Either adopt barrels (and enforce by lint) or drop the mandate; the current state is a documented rule with 0% compliance.

### N7 — No image performance strategy

`expo-image` is **not installed** (0 imports; only `expo-image-manipulator` and `expo-image-picker` are present). There are **69 raw `<Image>` usages across 55 files**, with **zero** `defaultSource`, placeholder or blurhash props.

React Native's `Image` offers no disk caching, no progressive/placeholder rendering and no priority control. For an app whose content is resident avatars, notice attachments, amenity photos and staff photos, this is a real and user-visible performance gap — the "Image loading" dimension the audit was asked to assess and did not.

### N8 — Dark mode: healthier than claimed, but with two concrete holes

Dark mode adoption is **good**: **742** `dark:` utility occurrences across **170 files**, with only **24 files** branching on `useColorScheme` in JS. The audit's implication of broad dark-mode fragility is not supported.

Two real defects:

1. **Auth routes are hard-forced to light.** `app/_layout.tsx:307`: `const visibleColorScheme = isAuthRoute ? 'light' : colorScheme;`. A resident with dark mode on gets a white flash through the entire login/OTP flow. This is a genuine, unreported UX defect.
2. **The 214 hardcoded-hex files are the actual dark-mode bug vector** — a literal cannot respond to scheme. This reframes the hex cleanup: its primary justification is **dark-mode correctness**, not brand purity. The root layout is itself an offender: `app/_layout.tsx:437` hardcodes `#131316` / `#FFF8EF` for the loading state.

### N9 — Repo hygiene: the generated native iOS project is untracked *(corrected — see note)*

> **Correction (2026-11-29, after implementation began).** An earlier revision of this document claimed a single `git add -A` would commit **1.1 GB across 9,873 files**. **That was wrong.** The 1.1 GB is the on-disk size of `mobile/mobile-app/ios/`, but the generated Expo project ships its **own** `mobile/mobile-app/ios/.gitignore` which correctly excludes `/Pods/`, `build/`, `DerivedData`, `xcuserdata` and `*.jsbundle`. Verified: `git check-ignore -v mobile/mobile-app/ios/Pods` → ignored by `mobile/mobile-app/ios/.gitignore:30`. A `git add -An mobile/mobile-app/ios` dry run stages **21 files** — the legitimate native sources (`AppDelegate.swift`, `Info.plist`, `Nahom.xcodeproj/project.pbxproj`, app icons, splash assets). **There is no commit-bloat risk.** My original check tested the `ios/` directory itself rather than its contents, and I did not look for a nested ignore file.

What remains true, and is a much smaller point: `mobile/mobile-app/ios/` is untracked, so the 21 generated native source files are not in version control. That matters only as a deliberate choice — tracking them pins the native project (relevant here because three custom config plugins, `withHardwareFeatures`, `withNahomUpi` and `withNahomAudioStream`, mutate it), whereas leaving them untracked means the project is regenerated by `expo prebuild` and the plugins are the single source of truth.

**Reclassified from P0 to P3.** This is a hygiene decision for the team, not a release blocker.

### N10 — Thin safety nets beyond unit tests

- **`ErrorBoundary`: 6 files.** Thin for 119 screens; a render error in most feature trees will white-screen.
- **Maestro: exactly 1 flow** (`.maestro/smoke-test.yaml`). "Maestro mobile automation" as a release gate is nominal today.
- **E2E:** two Jest-based configs (`e2e/jest.e2e.config.js`, `e2e/jest.amenity.config.js`) plus device checklists for visitor, amenity and contact-picker. Real, but narrow.

### N11 — The module inventory is wrong in both directions

The audit enumerates 24 "modules" while **inventing two** (W1 SOS, W2 Vehicles/Parking) and **omitting several real ones**. `app/(resident)/` actually contains 15 module folders: `account`, `admin`, `amenities`, `billing`, `community-engagement`, `complaints`, **`directory`**, **`expense-manager`**, **`notes`**, `notices`, `polls`, `profile`, `settings`, `staff`, `visitor` — plus route groups `(auth)`, `(visitor)` and `invite`. `directory`, `expense-manager` and `notes` receive no audit coverage at all. The screen-by-screen strategy in `NAHOM_NEXT_GENERATION_STRATEGY.md` covers the real inventory.

---

## 5. What the audit got right that should be preserved

To be fair to the source document, and to avoid over-correcting:

- The **core diagnosis is sound**: design-system drift from rapid feature addition is real, measurable, and worth a dedicated cycle.
- **Three hard counts are exact** (133 routes, 130 inline-style files, 214 hex files) — credible quantitative work.
- The **theme-preset mess in `lib/theme.ts` is real**, even though the file is dead; it should be deleted rather than edited.
- **`VillaSwitchModal` as the "gold standard" for modal design** (Module 24) is a genuinely useful qualitative call and a good reference for the modal pass.
- **Priority/status colour collision in complaints** (Module 12 — "Pending" warning-yellow vs "Medium" priority-yellow) is a real information-design defect, correctly identified, and not something a grep would surface.
- **The press-and-hold *pattern* for destructive/emergency actions** (UX-01) is good design thinking. The feature it targets does not exist, but the pattern should be kept on the shelf for if/when an SOS feature is built.
- **Screen-brightness boost for QR presentation** (Module 18) is a thoughtful, correct mobile-specific improvement.
- `.slice(0, 3)` **dashboard preview discipline** is the right principle for any future activity feed, even though no such feed exists today.

---

## 6. Revised dimension assessment

Scores are my assessment against a commercial-product bar, not against the audit.

| Dimension | Audit's implied view | Verified view | Evidence |
| :--- | :--- | :--- | :--- |
| Premium UI/UX quality | Fragmented | **Mixed — stronger than claimed.** Wizard/modal/shell patterns are genuinely good; drift is in colour literals and bespoke one-offs. | `VisitorPassWizard`, `VillaSwitchModal`, `admin/villas.tsx` are well-composed |
| Design-system **tokens** | Drifted, fixable in 2 days | **Worse — architecturally confused.** 4 token sources, 3 dead; live source unmentioned by the audit. | §2 |
| Design-system **components** | 118 components, under-used | **Duplicated with inverted canonicality**, and **60% of the shared layer fails typecheck**. | R2, N1 |
| Light/dark theming | Fragile | **Good (742 `dark:` across 170 files)**, with two specific holes. | N8 |
| Accessibility | ~42% coverage | **Substantially better** (694 labels / 546 roles / 325 files); real gap is touch targets (62 `hitSlop` vs 916 pressables) and enforcement. | O2, A10 |
| RTL / i18n | Needs RTL verification | **Deliberately LTR-locked**; utility hygiene already 94%. Recommendation is moot and risky. | R8, F5 |
| List performance | 37 unbounded lists, High | **~4–6 genuine cases.** `PaginatedList` (31 files) + `FlatList` (19) already in use. | O1 |
| Image performance | Not assessed | **Real gap.** No `expo-image`, 69 raw `<Image>`, 0 placeholders. | N7 |
| Type safety | Not assessed | **68 errors, 60% in the shared component layer.** | N1 |
| Test health | Not assessed | **49/117 suites failing from one root cause; 27-min runtime.** | N2 |
| Tooling / CI | Not assessed | **No ESLint, no lint/typecheck scripts, tests excluded from tsc.** | N3 |
| Dead code | Not assessed | **3 dead subsystems (~370 lines), 2 of which the roadmap edits.** | N4 |
| Repo hygiene | Not assessed | Generated `ios/` untracked (21 source files). **No bloat risk — earlier 1.1 GB claim was wrong and is corrected.** | N9 |

---

## 7. Consequences for the roadmap

| Gemini phase | Verdict | Correction |
| :--- | :--- | :--- |
| **Phase 1** — Brand token unification (2d, Low) | **Invalid.** Both targets are dead files; brand colours never existed; status palette sourced from dead code. | Replace with: decide brand question (R5) → consolidate on `global.css` + `tailwind.config.js` → delete dead token systems → **fix the 68 TS errors and the Jest harness first**. |
| **Phase 2** — Migrate 204 `TouchableOpacity` → `Button` (4d, Medium) | **Dangerous as written.** Wrong canonical component (R2); self-contradictory (R11); no regression net (N2). | Re-point to `ui/button.tsx`; convert goal from mechanical to semantic; gate behind N1/N2/N3. |
| **Phase 3** — Critical screen redesigns (4d, Medium) | **Partly fictional.** SOS does not exist (W1); dashboard activity feed does not exist (W3); FAB padding already fixed (F1). | Keep: `.jsx` → `.tsx` (37 files, not 2), billing `my-dues` refactor, complaints priority/status collision. Drop SOS and `.slice(0,3)`. |
| **Phase 4** — Performance & accessibility (3d, Low) | **Overstated but directionally right.** 9 not 37 list sites; a11y already far better than claimed. | Re-scope to the ~4–6 real list sites; add **image strategy (N7)**; make a11y an enforced lint rule, not a sweep. |
| **Phase 5** — Polish, haptics, RTL (2d, Low) | **Mis-rated.** Haptics needs a native dependency + store cycle (R9); RTL work is moot and risky (R8). | Split: JS-only micro-interactions can ship anytime; haptics rides a planned binary release; drop RTL. |

**Sequencing correction.** The roadmap's implicit assumption is that tokens are the foundation. They are not — the foundation is **the ability to verify a change**. Correct order:

> **Typecheck green → Jest green → ESLint in place → *then* token consolidation → *then* component migration.**

Attempting a 200-file migration with 49 failing suites, 68 type errors in the target components, and no linter is the highest-risk path available.

---

## 8. Methodology and reproducibility

**Verified by execution:**
- `npx tsc --noEmit -p tsconfig.json` → exit 2; 68 × `error TS`; distribution computed by file and TS code.
- `node --max-old-space-size=4096 node_modules/jest/bin/jest.js --silent --ci` → 49 failed / 68 passed suites; 18 failed / 727 passed tests; 1612.1 s. Failure causes grouped by signature.
- `git status --short`, `git check-ignore -v`, `git add -An`, `du -sh ios` → `ios/` is 1.1 GB on disk but `ios/Pods` **is** ignored by the nested `ios/.gitignore`; only **21** files would actually be staged. (This corrected an earlier error in N9.)

**Verified by direct file reading:** `lib/theme.ts`, `global.css`, `tailwind.config.js`, `tsconfig.json`, `babel.config.js`, `metro.config.js`, `package.json`, `jest.setup.js`, `app/_layout.tsx`, `app/(resident)/dashboard.tsx`, `app/(resident)/account/index.tsx`, `app/(resident)/notifications.tsx`, `app/(resident)/visitor/cab-pass.tsx`, `app/(resident)/visitor/delivery-pass.tsx`, `app/(resident)/admin/villas.tsx`, `components/common/Button.tsx`, `components/auth/OtpInputField.tsx`, `components/common/SwipeableRow.tsx`, `src/features/visitor/components/delivery/DeliveryPartnerStep.tsx`, `src/features/visitor/components/cab/CabUnifiedPassStep.tsx`, `src/design-system/tokens/colors.ts`, `COMPONENTS_CATALOG.md`, and all five Gemini documents in full.

**Verified by counting:** importer counts per component and token module; `TouchableOpacity`/`Pressable` occurrences; hex-literal frequency; `accessibilityLabel`/`accessibilityRole`/`hitSlop` counts; logical vs physical spacing utilities; `dark:` occurrences; ScrollView/FlatList/PaginatedList distribution; `.jsx` inventory; `src/modules` and `src/design-system` importer counts.

### Stated assumptions and limits

1. **No device or simulator run.** Everything visual — spacing, alignment, perceived premium quality, animation smoothness, actual frame rates — is **unverified**. Claims in this document are confined to what static analysis and test execution support. The audit's visual observations are neither confirmed nor denied except where code contradicts them outright (W4, W5, W6).
2. **Importer counts are grep-based** over `app/`, `components/`, `src/`. Dynamic `require`, re-export chains or string-built paths could undercount. For the load-bearing claims (dead token systems, Button adoption) I checked both the direct-path and barrel forms.
3. **No performance profiling.** I make no frame-rate or memory claims. O1 reframes the list-virtualization issue by *count and boundedness*, not by measured jank.
4. **Jest results are from one run** on this machine. The 49 failures share a single deterministic root cause, so I treat them as stable; the 18 individual test failures were not each triaged and may include flakes.
5. **tsc excludes test files** per the project's own `tsconfig.json`. The 68-error figure is therefore a **floor**, not a total.
6. **The brand question (R5) is unresolved and blocking.** Nothing in the repository establishes `#FF8A24`/`#101D35` as NAHOM's identity. I have not assumed either way; §3 R5 presents both options for your decision.
7. **Backend, `frontend/`, `tailwind-frontend/` and `adapters/` were not analysed.** Scope was the mobile application, per the brief.

---

## 9. Bottom line

The Gemini audit is a reasonable first inventory with three exact counts, a sound core diagnosis, and several genuinely useful qualitative calls. It is **not** a safe execution plan:

- **2 modules it audits in detail do not exist** (SOS — its single Critical item; Vehicles & Parking).
- **5 registered defects are already fixed**, four of them exactly as recommended.
- **Phase 1 edits two dead files** and would change nothing.
- **It names the wrong canonical Button**, pointing a 181-file migration backwards.
- **Its design-system spec was apparently derived from abandoned token files**, so its status colours, radii and type scale all conflict with the live implementation.
- **It never examined** type safety, test health, linting, dead code, image performance or repo hygiene — where the most valuable, highest-leverage work actually sits.

Use the Gemini documents as a **symptom inventory**. Use `NAHOM_IMPLEMENTATION_BACKLOG.md` and `NAHOM_PHASED_EXECUTION_PLAN.md` as the execution plan.

**Two decisions are needed from you before Phase 1 can start:**

1. **Brand (R5):** consolidate on the live `#FF7A3D`, or re-brand to `#FF8A24` + `#101D35`?
2. **Canonical Button (R2):** confirm standardizing on `components/ui/button.tsx` (181 importers) and deprecating `components/common/Button.tsx` (40).

---

**Companion documents**
- `NAHOM_NEXT_GENERATION_STRATEGY.md` — product, UX and architecture direction; screen-by-screen strategy
- `NAHOM_COMPONENT_REFACTORING_PLAN.md` — component inventory, canonical set, token architecture
- `NAHOM_IMPLEMENTATION_BACKLOG.md` — prioritised P0–P4 backlog with acceptance criteria
- `NAHOM_PHASED_EXECUTION_PLAN.md` — phases, quality gates, release readiness

*The five Gemini documents are unmodified.*
