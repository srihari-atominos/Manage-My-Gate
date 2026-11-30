# NAHOM — Prioritised Implementation Backlog

**Document type:** Engineering backlog with dependencies, acceptance criteria and regression risk
**Audience:** NAHOM engineering team and whoever sequences the next cycle
**Companions:** `NAHOM_POST_AUDIT_ANALYSIS.md` (evidence) · `NAHOM_PHASED_EXECUTION_PLAN.md` (gates)
**Date:** 2026-11-29
**Status:** Backlog only. No source code was modified.

---

## How to read this

**Priority scheme**

| Tier | Meaning |
| :--- | :--- |
| **P0** | Release blockers and foundation repairs. Nothing else is safely verifiable until these land. |
| **P1** | Major stability, correctness and UX problems. |
| **P2** | Premium visual and interaction improvements. |
| **P3** | Performance optimisation and engineering quality. |
| **P4** | Optional future product enhancements — **not recommended for this cycle**. |

**Complexity** is a relative T-shirt size (XS / S / M / L / XL), not a time estimate. Per the brief, no arbitrary day counts are given: this codebase has no working test suite and no device-verification baseline, so any hour figure would be invented. Convert to estimates during sprint planning, once P0-1 reveals the true state of the test suite.

**Regression risk** is the chance of breaking working behaviour, judged against the fact that there is currently **no working regression net** (49/117 Jest suites fail). Risk ratings assume P0-1 has landed; before that, add one level to every ticket.

**Audit traceability** links each ticket to the Gemini finding it replaces, corrects or supersedes. `NEW` means the audit did not identify it.

---

## Blocking decisions

Two product decisions gate the cycle. Neither is an engineering call.

| ID | Decision | Options | Blocks |
| :--- | :--- | :--- | :--- |
| **D-1** | **Brand colour** | ✅ **DECIDED 2026-11-30: (a) consolidate on the live `#FF7A3D`.** No rebrand this cycle; `#FF8A24`/`#101D35` are not adopted. Switching later remains a one-line `global.css` change once P1-2 clears the literals. | P1-1 ✅, P1-2, P2-1 |
| **D-2** | **Canonical Button** | ✅ **DECIDED 2026-11-30: standardise on `components/ui/button.tsx`** (181 importers); deprecate `components/common/Button.tsx` (40). The audit's reverse direction is rejected. Note `ui/button.tsx` already enforces the 44pt floor that the audit's `sm: 36px` spec would have broken. | P1-5 |

---

## P0 — Foundation repairs and release blockers

> These are the tickets the Gemini audit missed entirely, and they gate everything in it.

### ✅ P0-1 · Repair the Jest test harness — **DONE (2026-11-30)**

> **Delivered.** 0 suites fail to run (was 49). `npm test` → **117/117 suites, 1265/1265 tests, ~60 s** (was 49 failed / 68 passed, 18 failed / 727 passed, 1,612 s). +538 tests now execute. Fix: new `jest.resolver.js` composing RN's resolver with Reanimated 4's official `jest/resolver`; dead monkey-patch removed from `jest.setup.js`; `testTimeout: 15000`, `--forceExit --maxWorkers=4`. Open handles are masked rather than fixed → **P3-12**.
- **Module:** `jest.setup.js` (root config)
- **Audit trace:** `NEW` — the audit never examines testing
- **Current situation:** `jest.setup.js:56` calls `require('react-native-reanimated/mock')`, incompatible with Reanimated 4.7.1. Verified run: **49 failed / 68 passed suites, 18 failed / 727 passed tests, 1612 s**. All 49 suite failures share one cause: `[Reanimated] setCSSEventHandler is not available in JSReanimated` (90 occurrences) plus `runOnUISync is not a function` (10). Lines 50-55 already hold a `try/catch` monkey-patch attempt that fails silently. Because `components/ui/button.tsx` imports Reanimated and nearly everything imports it, the failure cascades.
- **Proposed solution:** Replace the legacy mock with a Reanimated 4-compatible setup — mock `react-native-worklets` primitives directly and drop `react-native-reanimated/mock`. Remove the dead `try/catch` patch. Verify against the Reanimated 4 testing guidance for the installed version.
- **User benefit:** None directly. **Enables safe delivery of every other ticket.**
- **Complexity:** S (config-only, one file; diagnosis already done)
- **Dependencies:** none — **start here**
- **Regression risk:** **Low.** Test-only; cannot affect the shipping bundle.
- **Acceptance criteria:**
  - `npm test` reports **0 suites failed to run**
  - Suite pass count ≥ 117 attempted; any remaining failures are genuine assertion failures, individually triaged and ticketed
  - No `setCSSEventHandler` or `runOnUISync` errors in output
  - Baseline runtime recorded for P3-1

### ✅ P0-2 · Complete the React 19 / RN 0.88 ref-typing migration — **DONE (2026-11-30)**

> **Delivered.** `tsc --noEmit`: **68 errors → 3**, the 3 remaining being the broken `admin-master.tsx` route (→ **P1-12**). Applied `React.ComponentRef<typeof X>` across `forwardRef`/`useRef` in 45 files, plus four side-clusters RN 0.88 exposed (StatusBar `backgroundColor` removal ×3, `ListHeaderComponent` null ×6, react-hook-form `onPress` ×6, `AppState.currentState` nullability). Verified no new lint errors (123 → 123, delta 0). **Device verification of the 4 ref-sensitive behaviours is still outstanding.**
- **Module:** shared component layer — ~24 files
- **Audit trace:** `NEW` — the audit never examines type safety
- **Current situation:** `npx tsc --noEmit` → **exit 2, 68 errors across 40 files**, with `tsconfig.json` **excluding** tests (so 68 is a floor). **24 of 40 failing files are the shared components the roadmap wants 200+ files migrated onto:** `common/Button`, `ui/ListCard`, `ui/StatusBadge`, `ui/KPICard`, `ui/KPIRow`, `ui/ActionBar`, `ui/ConfirmationModal`, `ui/PaginatedList`, `ui/TabBar`, `ui/SearchFilterBar`, `ui/TimelineItem`, `ui/DetailRow`, `ui/DetailSection`, `ui/AttachmentPicker`, `ui/DateRangePicker`, `ui/Skeleton`, `ui/input`, `forms/TextInput`, `forms/PinCodeInput`, `auth/OtpInputField`, `layout/KeyboardAwareScrollView`, `dashboard/HeroBanner`, `feedback/AnimatedSplash`, `common/SwipeableRow`. One systemic cause: `forwardRef<typeof View, P>` passes the **component type** where the **instance type** belongs (42 × `TS2322`); the `TS2339` cluster is the same error on refs (`.scrollTo` / `.focus` missing).
- **Proposed solution:** Apply `React.ComponentRef<typeof X>` uniformly for `forwardRef` generics and `useRef` types. Fix `ui/PaginatedList` (`Element | null` → `ComponentType | Element | undefined`) and the three overload errors separately. Preferred over naming `ReactNativeElement` directly, which will drift with future RN versions.
- **User benefit:** Indirect — removes a class of latent runtime bugs in refs (focus management, scroll-to) and makes the shared layer trustworthy.
- **Complexity:** M (~24 files, one repeated mechanical pattern)
- **Dependencies:** P0-1 (so changes are test-verified)
- **Regression risk:** **Low–Medium.** Type-level in most cases, but `HeroBanner` (carousel `scrollTo`), `KeyboardAwareScrollView`, `OtpInputField` and `PinCodeInput` (`.focus()`) touch real runtime behaviour — these four need device checks.
- **Acceptance criteria:**
  - `npm run typecheck` → **0 errors** across `app/`, `components/`, `src/`
  - All shared-component test suites pass
  - Manual device check: OTP auto-advance focus, PIN entry focus, `HeroBanner` carousel scroll, keyboard-avoidance scroll on both platforms
  - No `as any` / `@ts-ignore` introduced (reviewer-enforced)

### ✅ P0-3 · Install ESLint and wire the quality-gate scripts — **DONE (2026-11-30)**

> **Delivered.** `eslint@9.39.5` + `eslint-config-expo@58.0.4` (note: ESLint **10** is incompatible — the bundled `eslint-plugin-react@7.37.5` peers at `^9.7` and crashes with `contextOrFilename.getFilename is not a function`; the config's `>=8.10` peer range is misleadingly loose). `eslint.config.js` adds the NAHOM design-system rules. Scripts added: `typecheck`, `lint`, `lint:errors`, `lint:fix`, `test:openhandles`.
>
> **Baseline — 1,150 files scanned, 657 with problems, 530 errors / 3,088 warnings.** Notable errors, none previously known: `react-hooks/set-state-in-effect` 128, `react-hooks/refs` 126, `no-undef` 94, **`react-hooks/rules-of-hooks` 58** (→ **P1-13**), `react-hooks/immutability` 39, `react/no-unescaped-entities` 32. NAHOM rule baselines (all `warn`): hardcoded hex **1,357**, physical spacing **39**, physical text-align **36**.
- **Module:** repo tooling
- **Audit trace:** `NEW`
- **Current situation:** `eslint` is **not** in `package.json`; **no** config file exists (only `.prettierrc`). There is **no `lint` and no `typecheck` script**. The requested "ESLint checks" gate cannot run. This is the root cause of drift: every design rule in the repo is documentation only, and documentation produced 214 hex files, two Buttons and four token sources.
- **Proposed solution:** Install ESLint with the Expo/React Native + `@typescript-eslint` configuration. Add `typecheck`, `lint`, `lint:fix` scripts. Land the rules from `NAHOM_COMPONENT_REFACTORING_PLAN.md` §7.1 — token/a11y/import rules as **warnings** initially, promoting to errors as each sweep completes.
- **User benefit:** Indirect — the only mechanism that makes the design system durable.
- **Complexity:** S–M (install is S; rule authoring is M)
- **Dependencies:** none (can run parallel to P0-1)
- **Regression risk:** **None** — tooling only, no runtime change.
- **Acceptance criteria:**
  - `npm run lint` and `npm run typecheck` both execute
  - Baseline violation counts recorded per rule
  - Rules that are already near-compliant ship as **errors** immediately: physical spacing utilities (gap is only 42 occurrences vs 655 logical), and `no-restricted-imports` on `react-native-gesture-handler/Swipeable`
  - Zero new errors introduced by the config itself

### ✅ P0-4 · Fix billing/payment-path type errors — **DONE (2026-11-30)**

> **Delivered.** 0 type errors remain in `src/features/billing/` and `src/features/communityFinance/`. `RecordExpenseScreen` (4), `AssessmentManagementScreen` (1), `AssessmentWizardModal` (1), `CommunityFinanceTransactionsScreen` (3), `IncomeExpenseChart` (2) all cleared. **Dedicated unit tests for the expense/assessment paths remain outstanding** — the existing suites pass but do not specifically cover them.
- **Module:** `src/features/billing/`
- **Audit trace:** `NEW` (audit's billing finding is cosmetic only)
- **Current situation:** **6 type errors in the payment path** — `RecordExpenseScreen.tsx` (**4**, the worst single feature file), `AssessmentManagementScreen.tsx` (1), `AssessmentWizardModal.tsx` (1). Plus `communityFinance`: `CommunityFinanceTransactionsScreen.tsx` (3), `IncomeExpenseChart.tsx` (2).
- **Proposed solution:** Fix as part of P0-2's sweep but track separately and review with elevated scrutiny — this is money-handling code where silent type unsoundness carries the highest consequence in the app.
- **User benefit:** Protects correctness of expense recording and assessment generation.
- **Complexity:** S
- **Dependencies:** P0-1, P0-2
- **Regression risk:** **Medium** — financial logic; requires explicit test coverage, not just a green `tsc`.
- **Acceptance criteria:**
  - 0 type errors in `src/features/billing/` and `src/features/communityFinance/`
  - Unit tests cover expense recording and assessment generation happy path + at least one failure path
  - Manual verification of record-expense and invoice-view flows on device

### ~~P0-5 · Fix `.gitignore` anchoring for the native iOS tree~~ → **WITHDRAWN, reopened as P3-11**

> **This ticket was based on an error of mine and is withdrawn.** I claimed a single `git add -A` would commit **1.1 GB across 9,873 files** because the root `.gitignore`'s `ios/Pods/` patterns are anchored at the repo root and don't match the nested path. The patterns indeed don't match — but the generated Expo project ships its **own** `mobile/mobile-app/ios/.gitignore` that covers `/Pods/`, `build/`, `DerivedData`, `xcuserdata` and `*.jsbundle`. Verified: `git check-ignore -v mobile/mobile-app/ios/Pods` → ignored at `mobile/mobile-app/ios/.gitignore:30`; `git add -An mobile/mobile-app/ios` stages **21 files**, all legitimate native sources. **No action needed, no bloat risk.** My original check tested the directory rather than its contents and missed the nested ignore file.

The residual, much smaller question is tracked as **P3-11** below.

---

## P1 — Major UI/UX and stability work

### ✅ P1-1 · Consolidate token sources: four → two — **DONE (2026-11-30)**

> **Delivered.** Deleted `lib/theme.ts` (338 lines, 5 presets, + `NAV_THEME`), all of `src/design-system/` (7 token files), and the dead `brand.*` palette from `tailwind.config.js` (0 `*-brand-*` usages; it hardcoded the stale Theme-1 navy `#172B70`). Token sources are now **`global.css` + `tailwind.config.js` only**. ESLint `no-restricted-imports` blocks recreation. 0 dangling references; typecheck and 118/118 suites green. **The live `status.*` palette, the enlarged `fontSize` scale and the `--radius` chain were deliberately preserved** — the audit's conflicting tables were not adopted.
- **Module:** `global.css`, `tailwind.config.js`, `lib/theme.ts`, `src/design-system/`
- **Audit trace:** **Replaces Gemini Phase 1, which is a no-op**
- **Current situation:** Four colour sources, three dead. `lib/theme.ts` (338 lines, 5 presets) has **1** importer — `src/design-system/tokens/colors.ts` — which has **0**. `brand.*` in `tailwind.config.js` has **0** `*-brand-*` usages. The live source is `global.css` (via `metro.config.js:188` `withNativeWind({ input: './global.css' })`), which **the audit never mentions**. Gemini Phase 1's two code targets are both dead files, so completing it changes zero pixels.
- **Proposed solution:** Establish `global.css` + `tailwind.config.js` as the only sources. Delete `lib/theme.ts` (+ `NAV_THEME`), `src/design-system/tokens/` (7 files), and the `brand.*` palette. Add `no-restricted-imports` to prevent resurrection. **Keep** the live `status.*` values, the enlarged `fontSize` scale and the `--radius` chain (see P1-2 note).
- **User benefit:** Indirect — makes every later token change actually take effect.
- **Complexity:** S (deletion) + M (documentation and lint rules)
- **Dependencies:** **D-1**, P0-3
- **Regression risk:** **Low** — verified 0-importer. Re-verify immediately before deleting, including dynamic/`require` forms.
- **Acceptance criteria:**
  - Files deleted; `npm run typecheck` and `npm test` green
  - `grep -r "lib/theme\|design-system/tokens\|bg-brand-"` → 0 hits in `app/`, `components/`, `src/`
  - Lint blocks re-import
  - App renders identically before/after (screenshot comparison on a sample of screens)

### P1-2 · Enforce "no hex literals" — module by module
- **Module:** repo-wide (214 files, 1,177 occurrences)
- **Audit trace:** corrects Gemini Phase 1 task 3 ("replace top 50 occurrences")
- **Current situation:** 214 files contain hex literals. Top values: `#ffffff` (180), `#6366f1` (57), `#2563eb` (52), `#94a3b8` (48), `#10b981` (45), `#64748b` (32). Note the most-used are **indigo and blue** — whole palettes outside the token system, not merely a wrong orange. **The primary defect is dark-mode correctness:** a literal cannot respond to colour scheme, so all 214 files are latent dark-mode bugs. `app/_layout.tsx:437` is itself an offender (`#131316` / `#FFF8EF`).
- **Proposed solution:** Ship the ESLint rule as a **warning**, then clear it module by module (pilot on `settings/` and `profile/`, which are low-risk and highly visible), promoting to **error** once clear. Do **not** big-bang 214 files.
- **User benefit:** Correct dark mode; consistent colour; a palette that can actually be changed centrally.
- **Complexity:** XL overall; S per module
- **Dependencies:** **D-1**, P1-1, P0-3, and visual-regression capability (P1-3)
- **Regression risk:** **Medium–High** — the single largest visual-change surface in the cycle. Mitigate strictly by module-sized PRs with screenshot review.
- **Acceptance criteria:** (per module)
  - 0 hex literals in the module
  - Light **and** dark screenshots reviewed before/after
  - Module's tests pass
  - Rule promoted to error for the completed path

### ✅ P1-3 · Establish visual-regression capability — **DONE (2026-11-30)**

> **Delivered.** `components/__tests__/designSystemTokens.test.tsx` — **45 snapshots** across Button (10 colour variants × light/dark, 4 sizes), StatusBadge (7 variants × light/dark), KPICard, Skeleton and TextInput (incl. error state), plus 4 guardrail assertions (button role, 44pt floor, badge label, dark-mode variants present). Suite: **118/118, 1297/1297, 45/45 snapshots, ~20 s**.
>
> **Scope limit, stated plainly:** under Jest NativeWind passes `className` through as a string rather than compiling it, so these capture the **token contract** (`bg-primary`, `min-h-11`, `dark:…`), not pixels. They catch a brand change, a lost `dark:` variant or a token swapped for a literal. They are **not** evidence the UI looks right — that still needs G8/G9 and the Maestro flows in P3-9.
- **Module:** test tooling
- **Audit trace:** `NEW`
- **Current situation:** No visual-regression mechanism exists. One Maestro flow (`.maestro/smoke-test.yaml`). Yet the cycle proposes token changes affecting 214 files and 145 `status-*` call sites, plus a possible re-brand. There is no way to see what a token change did.
- **Proposed solution:** Minimum viable: component-level snapshot tests for the canonical set in light and dark; plus a scripted screenshot pass over the top ~15 screens via the existing Maestro setup. Full visual-diff infrastructure is **not** required for this cycle — reviewable before/after screenshots are.
- **User benefit:** Indirect — prevents silent restyling, the main risk in P1-2 and P2-1.
- **Complexity:** M
- **Dependencies:** P0-1
- **Regression risk:** **None** — tooling only.
- **Acceptance criteria:**
  - Snapshot coverage for `ui/button`, `forms/TextInput`, `ui/ListCard`, `ui/StatusBadge`, `ui/KPICard`, `ui/ConfirmationModal`, `ui/ScreenShell` in both schemes
  - Documented repeatable screenshot procedure for the top ~15 screens
  - Procedure exercised once to produce the pre-change baseline

### P1-4 · Fix the auth dark-mode lock
- **Module:** `app/_layout.tsx`, `(auth)` routes
- **Audit trace:** `NEW`
- **Current situation:** `app/_layout.tsx:307` — `const visibleColorScheme = isAuthRoute ? 'light' : colorScheme;`. Every `(auth)` route is force-lit, so a dark-mode resident gets a white login/OTP flow on every cold start. First impression of the app.
- **Proposed solution:** Either support dark properly across `(auth)`, or — if a light auth surface is a deliberate brand choice — express it as an explicit always-light **token set** rather than a scheme override that fights the system. Decide with design.
- **User benefit:** No jarring white flash; consistent theming.
- **Complexity:** S–M (depends on how much `(auth)` styling assumes light)
- **Dependencies:** P1-1
- **Regression risk:** **Medium** — `(auth)` styling may have been authored assuming light; contrast must be re-checked on every auth screen in dark.
- **Acceptance criteria:**
  - Auth flow renders correctly in dark (login, OTP, no-community, pending-invitations)
  - No hardcoded light-mode colours remain in `(auth)`
  - Contrast ≥ 4.5:1 for body text in both schemes
  - Cold-start flash checked on both platforms

### P1-5 · Consolidate to one Button and one text input
- **Module:** `components/ui/button.tsx`, `components/common/Button.tsx`, `components/forms/TextInput.tsx`, `components/ui/input.tsx`
- **Audit trace:** **corrects** `NAHOM_UI_AUDIT.md` §4, `NAHOM_DESIGN_SYSTEM.md` §5.1 and implementation-prompt directive 1 — **all three name the wrong canonical Button**
- **Current situation:** `ui/button.tsx` — **181** importers, cva variants, `TextClassContext`, `leftIcon`/`rightIcon`, 14,157 B. `common/Button.tsx` — **40** importers, 9,398 B. The audit demands migrating **to** the 40, which would churn 181 files onto the less capable component. Inputs: `forms/TextInput.tsx` **91** vs `ui/input.tsx` **19** (audit is correct here).
- **Proposed solution:** Standardize on `ui/button.tsx` and `forms/TextInput.tsx`. Migrate 40 + 19 call sites. Delete the duplicates. Add `no-restricted-imports`. **Two caveats:** (1) `common/Button.tsx` sets `accessibilityRole="button"` explicitly — confirm `ui/button.tsx` does so for every variant, else this is an a11y regression for 40 sites; (2) neither matches the spec's `sm 36 / md 46 / lg 52` — define real heights against `ui/button`'s cva scale and ensure `icon` meets 44pt.
- **User benefit:** Consistent button behaviour, sizing and a11y across the app.
- **Complexity:** M (~60 call sites)
- **Dependencies:** **D-2**, P0-1, P0-2, P1-3
- **Regression risk:** **Medium** — every migrated site is a visual and interaction change; API surfaces differ.
- **Acceptance criteria:**
  - 0 importers of `common/Button` and `ui/input`; both files deleted
  - Lint blocks re-import
  - `accessibilityRole="button"` verified on every `ui/button` variant
  - `icon` size ≥ 44pt effective target
  - Snapshot diffs reviewed for all 60 sites
  - Documented size contract in the design-system doc

### P1-6 · Virtualize the genuinely unbounded lists
- **Module:** `visitor/gate-console`, `visitor/admin/index`, `visitor/index`, `notices/dashboard.jsx`, `pending-invitations`, `amenities/calendar`
- **Audit trace:** **corrects** PRF-01 ("37 routes", High)
- **Current situation:** Only **9** route files combine `ScrollView` + `.map()` without virtualization — not 37. Of those, `settings/index.tsx`, `all-features.tsx` and `profile/index.tsx` map **statically bounded** menus/fields and are **not** performance risks. Genuine candidates: ~**4–6**, of which `visitor/gate-console.tsx` is the highest-volume screen in the app (a guard processing a shift of passes).
- **Proposed solution:** Migrate the genuine cases to `PaginatedList` (31 existing usages) or `FlatList`. Use `app/(resident)/notifications.tsx` as the reference implementation. **Explicitly do not touch** the bounded-map screens.
- **User benefit:** Smooth scrolling on the highest-volume operator screens.
- **Complexity:** M
- **Dependencies:** P0-1, P0-2 (`PaginatedList` itself has a type error)
- **Regression risk:** **Medium** — list virtualization changes mount/measure behaviour; sticky headers, pull-to-refresh and empty states need re-verification per screen.
- **Acceptance criteria:**
  - Named screens use a virtualized list
  - Pull-to-refresh, empty, loading and error states still correct
  - Verified with a large dataset (≥200 items) on a mid-range Android device
  - No `ScrollView`-nesting warnings
  - Bounded-map screens confirmed untouched

### P1-7 · Standardize destructive confirmations
- **Module:** repo-wide (67 `Alert.alert` files, 43 `ConfirmationModal`)
- **Audit trace:** expands `NAHOM_UI_AUDIT.md` §4 (one table row) and **supersedes UX-04**, which is already fixed
- **Current situation:** Two parallel idioms. `Alert.alert` in **67** files (un-themeable, OS-styled), `ConfirmationModal` in **43**. Note UX-04 is **already fixed** at the path the audit names: `app/(resident)/account/index.tsx` uses `ConfirmationModal` for both sign-out and account deletion, with an App Store Guideline 5.1.1(v) comment. The residual gap is `src/features/userManagement/`, which contains **no** `ConfirmationModal` — deletion flows via `UserCard` → `UserOverflowMenu` → `admin/users.tsx:261`, so confirmation lives in the consuming route and is **unverified**.
- **Proposed solution:** Triage all 67 `Alert.alert` sites — not all are destructive. Route every destructive or branded confirmation through `ConfirmationModal`; reserve `Alert.alert` for genuine OS-level interrupts. Verify the `userManagement` deletion path terminates in a confirmation.
- **User benefit:** Consistent, themed, dark-mode-correct confirmation at the moments users are most anxious.
- **Complexity:** L (67 sites to triage, subset to migrate)
- **Dependencies:** P0-1, P0-2
- **Regression risk:** **Medium** — confirmation flows guard destructive operations; a broken migration could delete without asking. Each migrated path needs an explicit test.
- **Acceptance criteria:**
  - Inventory of all 67 sites classified destructive / informational / OS-interrupt
  - Every destructive path ends in `ConfirmationModal`
  - `userManagement` deletion path verified and test-covered
  - No destructive action reachable without confirmation (manually walked per module)

### P1-8 · Fix OTP input responsiveness
- **Module:** `components/auth/OtpInputField.tsx`
- **Audit trace:** **corrects UX-06** — the audit's mechanism is wrong and its fix is harmful
- **Current situation:** Lines 32-33 set **fixed** `cellWidth = 46`, `cellHeight = 52` for 6-digit codes. The audit claims cells "shrink below 44pt on compact screens" — they cannot shrink; they are fixed. The real risk is the **opposite**: 6 × 46 = 276px plus gaps will **overflow horizontally** on a 320pt device. The audit's prescribed fix (48×54 → 288px + gaps) makes overflow **worse**. Two type errors also present (`.focus()` on `TextInputType`).
- **Proposed solution:** Make cells responsive with a **44pt floor** — flex-basis sizing with `minWidth: 44`, wrapping permitted — rather than a larger fixed size. Add the aggregated `accessibilityLabel` for the 6-digit group (a valid audit point).
- **User benefit:** OTP entry works on small devices; screen readers announce the group coherently.
- **Complexity:** S
- **Dependencies:** P0-2 (type errors in the same file)
- **Regression risk:** **Low–Medium** — OTP is on the critical auth path; focus advance and paste/autofill must be re-verified.
- **Acceptance criteria:**
  - Renders without horizontal overflow at 320 / 375 / 390 / 414 / 430pt widths
  - Every cell ≥ 44pt effective target
  - SMS autofill and paste still work on both platforms
  - Aggregated `accessibilityLabel` read correctly by VoiceOver and TalkBack
  - Auto-advance and backspace behaviour unchanged

### ✅ P1-9 · Delete dead code — **DONE (2026-11-30), with a correction**

> **Delivered**, but my `src/modules/` claim was wrong and is corrected here. I stated it had **0 importers**; in fact `src/store/store.ts` imports two slices from it by **relative** path (`'../modules/visitor-management/visitorSlice'` → `visitor`, `'../modules/automation-engine/automationSlice'` → `automation`), which my `src/modules`/`@/src/modules` grep never matched. **Deleting the directory wholesale would have broken the Redux store.** Re-verifying immediately before deletion — this ticket's own acceptance criterion — is what caught it.
>
> Both live slices import only `@reduxjs/toolkit`, so the remainder was provably unreachable. **Deleted 19 of 21 files, kept 2:** the whole `amenities_booking/` subtree (11 files incl. `mockAmenitiesData.ts`); `visitor-management/{WalkInApprovalCard,useGateSocket,visitorApi}` (the card a dead duplicate of the live `src/features/visitor/components/walkin/WalkInApprovalCard`); `automation-engine/{TriggerNodeBuilder,orchestratorApi}`; all of `staff-operations/` (3 files). Also deleted `src/store/rootReducer.ts` — a dead duplicate of the `rootReducer` defined inline in `store.ts`, and the only consumer of `staff-operations/staffSlice.ts`.
>
> Also removed the unused `@expo-google-fonts/plus-jakarta-sans` dependency (never loaded; `app/_layout.tsx` loads only Hanken Grotesk). `SwipeableRow.tsx` and its two barrel re-exports went in Phase 0. Net: **−28 files linted, −103 lint warnings, 0 new errors**, 118/118 suites green.

<details><summary>Original ticket text (claim superseded)</summary>

#### P1-9 · Delete dead code
- **Module:** `src/modules/`, `components/common/SwipeableRow.tsx`, unused font dependency
- **Audit trace:** `NEW`
- **Current situation:** (1) `src/modules/` — 4 pseudo-modules (`amenities_booking`, `automation-engine`, `staff-operations`, `visitor-management`), 21 files, **0 importers**, ships `mockAmenitiesData.ts`; duplicates live `src/features/*` and is an active trap for anyone searching by feature name. (2) `components/common/SwipeableRow.tsx` imports `react-native-gesture-handler/Swipeable`, which **does not exist** in gesture-handler 3.3.0 (only `ReanimatedSwipeable`) — a hard module-resolution failure (`TS2307`); harmless today (**0 importers**) but catalogued as available, and the audit recommends swipe-to-remove UX that would hit it. (3) `@expo-google-fonts/plus-jakarta-sans` is installed but **never loaded** — `app/_layout.tsx:368-373` loads only HankenGrotesk, and `tailwind.config.js` maps every family to it.
- **Proposed solution:** Delete all three. Add lint rules blocking re-import of `src/modules` and `react-native-gesture-handler/Swipeable`.
- **User benefit:** Smaller bundle (font package); no misleading code paths for engineers or AI agents.
- **Complexity:** XS–S
- **Dependencies:** P0-3 (for the lint rules)
- **Regression risk:** **Low** — all verified 0-importer. Re-verify immediately before deletion.
- **Acceptance criteria:**
  - Directories/files deleted; dependency removed
  - `npm run typecheck` and `npm test` green
  - App builds and fonts render unchanged
  - Lint blocks re-import
  - `COMPONENTS_CATALOG.md` updated to drop `SwipeableRow`

</details>

### P1-10 · Regenerate `COMPONENTS_CATALOG.md`
- **Module:** `mobile/mobile-app/COMPONENTS_CATALOG.md`
- **Audit trace:** `NEW` (the audit treats this file as authoritative)
- **Current situation:** Claims "118 Components across 12 Categories"; ~**170** exist. It lists a non-bundling component as available, mandates barrel imports that **zero** files use, and names the wrong canonical Button. It is explicitly addressed to AI agents ("Antigravity, Cursor, Windsurf, Copilot… MUST strictly reuse these components"), so its inaccuracy actively propagates into generated code.
- **Proposed solution:** Generate it from the source tree via a script, so it cannot drift again. Record the canonical set from P1-5 and the resolved barrel-import decision.
- **User benefit:** Indirect — correct guidance for humans and AI agents.
- **Complexity:** S
- **Dependencies:** P1-5, P1-9
- **Regression risk:** **None** — documentation.
- **Acceptance criteria:**
  - Component count matches the tree
  - Canonical components marked; deprecated ones absent
  - Generation script committed and documented
  - Import convention stated once and matches lint

### P1-11 · Verify every destructive path in user management
- **Module:** `src/features/userManagement/`, `app/(resident)/admin/users.tsx`
- **Audit trace:** **residual real gap behind UX-04**, which is otherwise already fixed
- **Current situation:** No `ConfirmationModal` inside the feature. Chain: `UserCard.tsx:240` → `UserOverflowMenu.tsx:217` `onDeleteUser(user)` → `admin/users.tsx:261` `setUserToDelete(u)`. Confirmation therefore lives in the consuming route — defensible but unverified. `Alert.alert` is used for errors in `EditUserModal` and `BulkInviteModal`. `RoleFormSheetModal.tsx` has a type error. Note the audit's premise that a **swipe-to-remove** interaction exists is false (`SwipeableRow` has 0 importers and is broken).
- **Proposed solution:** Trace and test every deletion/removal path end to end. Migrate error `Alert.alert` calls to themed feedback.
- **User benefit:** No accidental removal of a family member, tenant or staff record.
- **Complexity:** S
- **Dependencies:** P0-1, P1-7
- **Regression risk:** **Low–Medium**
- **Acceptance criteria:**
  - Every destructive path in the feature ends in `ConfirmationModal`
  - Test coverage per path
  - Manual walk-through of family/tenant/staff removal on device

---

### P1-12 · Repair the broken `admin-master` amenities route
- **Module:** `app/(resident)/amenities/admin-master.tsx`
- **Audit trace:** `NEW` — surfaced by P0-2
- **Current situation:** The route references **two symbols that are defined nowhere in the repository**: `getAmenityTemplateById` (line 20, imported from `@/src/features/amenities/constants/amenityCatalogPresets`, which does not export it; used at line 84) and `handleSelectTemplateForCreation` (destructured at line 69, used at lines 86 and 196). A repo-wide search finds both names **only** in this file. The route would throw at runtime the moment the template path is exercised. These are the **only 3 remaining `tsc` errors** in the project.
- **Why it was not fixed in Phase 0:** this is an incomplete refactor, not a typing problem. Restoring it requires knowing what the template-selection flow is supposed to do — guessing would invent product behaviour.
- **Proposed solution:** Decide with product whether the amenity-template creation flow is (a) intended and needs reimplementing, (b) superseded by another screen, or (c) dead and the route should be removed. Then implement or delete accordingly.
- **User benefit:** Removes a crashing admin route.
- **Complexity:** S if deleted; M if reimplemented
- **Dependencies:** product decision
- **Regression risk:** **Low** — the code path is already broken, so it cannot regress further. Confirm the route is not linked from a live navigation surface before deleting.
- **Acceptance criteria:**
  - `npm run typecheck` → **0 errors** repo-wide
  - Route either functions end to end or is removed along with any links to it
  - Decision recorded

### P1-13 · Fix 58 `rules-of-hooks` violations, starting with the gate console
- **Module:** 14 files; **25 of 58 in `app/(resident)/visitor/gate-console.tsx`**
- **Audit trace:** `NEW` — surfaced by P0-3 within minutes of ESLint existing
- **Current situation:** `gate-console.tsx:57-58` early-returns `<Redirect href="/(resident)/dashboard" />` when `authUser && !hasGateAccess`, **before 25+ hook calls** (`useVisitorPass` at line 72, then 20+ `useState`, `useCallback`, `useEffect`). Because `authUser` is populated asynchronously, the condition flips between renders, the hook count changes, and React throws ("Rendered fewer hooks than expected") or corrupts state. **This is a live crash vector on the screen a security guard uses for an entire shift.** Other affected files: `amenities/my-bookings` (6), `amenities/admin-calendar` (4), `amenities/security-logs` (4), `amenities/discover` (3), `components/common/TimePicker` (3), `usePushNotifications` (3), `PollVotingSection.jsx` (3), `FacilityMaintenanceDetailSheet` (2), and one each in `components/ui/ScreenShell`, `components/ui/icon`, `PollCard`, `PollVotersModal.jsx`, `AIInteractiveOptions`.
- **Proposed solution:** Move every conditional early return **below** all hook calls, gating the *render output* rather than the hook calls. Start with `gate-console.tsx`. `components/ui/ScreenShell.tsx` should be next since it is a shared primitive.
- **User benefit:** Removes a crash on the highest-volume operator screen.
- **Complexity:** M (behavioural, needs care per file)
- **Dependencies:** P0-1 (test net), P0-3
- **Regression risk:** **Medium** — reordering hooks and returns changes render flow; each file needs a test and a device check.
- **Acceptance criteria:**
  - `npx eslint --rule 'react-hooks/rules-of-hooks: error'` → 0 errors
  - `gate-console` verified on device as `authUser` resolves, for both a gate-access and a non-gate-access user
  - Redirect behaviour unchanged for unauthorised users
  - Rule promoted to blocking in CI

## P2 — Premium visual and interaction improvements

### P2-1 · Execute the brand decision
- **Module:** `global.css`, `tailwind.config.js`
- **Audit trace:** **reframes Gemini Phase 1** ("2 Days / Low risk")
- **Current situation:** `#FF8A24` and `#101D35` appear **zero times** in the codebase; the audit justifies them with "the prompt mandates NAHOM's primary identity" — an instruction to the auditor, not a fact about NAHOM. Nine oranges in circulation: `#ea580c` (25), `#ff7a1a` (24), `#ff5e00` (13), `#ff8c1a` (11), `#ff7a3d` (11), `#ff6a00` (7), `#ff7b3d` (5), `#ffa500` (4), `#f97316` (4). So this is **not** drift-correction — it is either consolidation or a re-brand.
- **Proposed solution:** Per **D-1**. If (a), collapse onto `#FF7A3D` — no perceived change. If (b), change the `--primary` variables once in `global.css` and run a full visual review. Either way this becomes a one-line change **after** P1-2 removes the literals, which is the right order.
- **User benefit:** One coherent brand colour that responds to dark mode.
- **Complexity:** XS (the change) + M (visual validation)
- **Dependencies:** **D-1**, P1-1, P1-2, P1-3
- **Regression risk:** **Low** for (a); **Medium–High** for (b) — every surface changes and WCAG contrast must be re-validated.
- **Acceptance criteria:**
  - One orange in the token set; 0 orange literals in source
  - Light and dark contrast ≥ 4.5:1 for text on primary
  - Screenshot review across the top ~15 screens
  - For (b): documented design sign-off

### P2-2 · Dashboard "needs attention" band
- **Module:** `app/(resident)/dashboard.tsx` + a new dashboard component
- **Audit trace:** **replaces UX-02** (High), which targets a feature that does not exist
- **Current situation:** `dashboard.tsx` (208 lines) composes `DashboardBackground`, `MobileHeader`, `RoleBasedGreeting`, `HeroBanner`, `QuickActionsGrid`, `BottomNavigationBar`, `CustomiseSheetModal`. **There is no activity feed and no SOS bar**, so UX-02's `.slice(0, 3)` fix has nothing to apply to — there is no `.slice(` in the file. The dashboard is a navigation menu: a resident cannot see an unpaid due, an arriving visitor or an unread notice without navigating. The FAB inset is **already correct and safe-area aware** (`Math.max(insets.bottom, 24) + 110`) — better than the audit's flat `110`; do not change it.
- **Proposed solution:** Add a capped status band above quick actions — unpaid dues, today's expected visitors, unread notices — with a strict 3-item limit and "View all" links. This is where the audit's `.slice(0, 3)` discipline genuinely belongs: as a constraint on something new.
- **User benefit:** **The highest-value UX change in the cycle.** Converts the most-visited screen from a menu into a daily-value surface.
- **Complexity:** L (new component + data aggregation across billing/visitor/notices)
- **Dependencies:** P0-1, P0-2 (`HeroBanner` has 4 ref errors), P1-6
- **Regression risk:** **Medium** — new API aggregation on the most-visited screen; must degrade gracefully when any source fails.
- **Acceptance criteria:**
  - Maximum 3 items; "View all" routes correctly
  - Renders correctly at 0, 1, 3 and 10 available items
  - Each data source failing independently does **not** break the dashboard
  - Per-role correctness (resident / admin / guard)
  - No additional blocking request on first paint
  - FAB inset unchanged

### P2-3 · Resolve the complaints priority/status colour collision
- **Module:** `src/features/complaints/`
- **Audit trace:** **accepts** `NAHOM_UI_AUDIT.md` Module 12 — the audit's best qualitative finding
- **Current situation:** Priority colours conflict with status colours — "Pending" (warning yellow) is visually indistinguishable from "Medium" priority (also yellow). A genuine information-design defect that no grep would surface.
- **Proposed solution:** Separate the two axes by **form, not just colour** — outline badges with distinct icons for priority (`AlertCircle`) vs status (`Clock`) — so they stay distinguishable for colour-blind users and in greyscale. Extend `StatusBadge` variants rather than adding bespoke pills.
- **User benefit:** Residents correctly read ticket state.
- **Complexity:** M
- **Dependencies:** P1-1, P1-5
- **Regression risk:** **Low**
- **Acceptance criteria:**
  - Priority and status visually distinguishable in greyscale
  - Distinguishable under colour-blindness simulation
  - Implemented via `StatusBadge` variants, no new bespoke components
  - Light and dark verified

### P2-4 · Image loading strategy
- **Module:** repo-wide (55 files, 69 `<Image>` usages)
- **Audit trace:** `NEW` — the "image loading" dimension the audit was asked to assess and did not
- **Current situation:** `expo-image` is **not installed** (0 imports; only `expo-image-manipulator` and `expo-image-picker`). **69** raw RN `<Image>` usages with **zero** `defaultSource`, placeholder or blurhash props. RN `Image` provides no disk caching, no progressive rendering and no priority control. NAHOM's content is resident avatars, notice attachments, amenity photos and staff photos.
- **Proposed solution:** Adopt `expo-image` with placeholders and caching for remote images; keep RN `Image` for bundled static assets. **Note:** this is a native dependency — it requires prebuild/EAS rebuild and must ride a planned binary release (see P2-5).
- **User benefit:** Removes the most visible "cheap app" signal on mid-range Android — images stop popping in and re-fetching.
- **Complexity:** L (migration) + native release coordination
- **Dependencies:** P0-1, native release window
- **Regression risk:** **Medium** — image rendering differs subtly (`contentFit` vs `resizeMode`); every migrated surface needs visual checking.
- **Acceptance criteria:**
  - Remote images use `expo-image` with placeholder and cache policy
  - No layout shift on load
  - Avatar, notice-attachment and amenity-photo surfaces verified on device
  - Offline/cached behaviour verified
  - Bundle-size impact recorded

### P2-5 · Native-dependency release bundle: haptics + QR brightness
- **Module:** `package.json`, native config, QR presentation
- **Audit trace:** **re-scopes** Gemini Phase 5 ("2 Days / Low risk") and accepts Module 18
- **Current situation:** `expo-haptics` is **not installed** (0 usages, absent from `package.json`), yet Phase 5 prescribes "integrate `expo-haptics` on all primary button presses" at Low risk. The project ships **three custom config plugins** (`withHardwareFeatures`, `withNahomUpi`, `withNahomAudioStream`, registered at `app.json:188-191`) and a materialized native `ios/` tree, so adding a native module requires prebuild → EAS rebuild → **new binary → store resubmission**. Recent history (HEAD "build 28", prior commits juggling build numbers against App Store Connect) shows this is a real release cost. `expo-brightness` for QR presentation has the same profile.
- **Proposed solution:** **Batch every native addition into one planned binary release** — `expo-haptics`, `expo-brightness`, `expo-image` (P2-4). Implement the JS side behind capability checks so the features light up with the new binary.
- **User benefit:** Tactile feedback on key actions; QR codes scannable in bright light at the gate.
- **Complexity:** M (JS) + release coordination
- **Dependencies:** planned release window; P2-4 should share it
- **Regression risk:** **Medium** — native dependency changes can break the build; must be validated on a real EAS build, **not** Expo Go (which cannot load custom native modules).
- **Acceptance criteria:**
  - EAS build succeeds for iOS and Android
  - Haptics fire on primary CTAs, tab switches and pass approval; respect system settings
  - QR brightness boosts on mount and **restores on unmount** (including backgrounding)
  - No regression in the three existing custom plugins
  - Verified on physical devices, both platforms

### P2-6 · Convert `.jsx` → `.tsx`
- **Module:** 37 `.jsx` files — `notices/*` (6 routes), `polls/*` (2), `community-engagement/create.jsx`, plus feature components
- **Audit trace:** **expands** `NAHOM_IMPROVEMENT_ROADMAP.md` Phase 3 task 3 (which names only notices and polls)
- **Current situation:** **37** `.jsx` files remain, not 2. Ten-plus are resident-facing routes with no type coverage. `notices/dashboard.jsx` is also an unvirtualized-list case.
- **Proposed solution:** **One file per PR**, mechanical, no behaviour change — and **snapshot-test each file before converting**, since there is currently no coverage for these screens.
- **User benefit:** Indirect — prevents type-level bugs in high-traffic resident modules.
- **Complexity:** L overall; XS per file
- **Dependencies:** P0-1, P0-2, P1-3
- **Regression risk:** **Medium** — untested resident-facing screens; the per-file discipline is what keeps it low.
- **Acceptance criteria:** (per file)
  - Converted to `.tsx`, 0 type errors, no `any` added
  - Snapshot captured **before** conversion and compared after
  - Screen verified on device

### P2-7 · Unify absence states
- **Module:** repo-wide
- **Audit trace:** `NEW`
- **Current situation:** Four idioms: `EmptyState` (48 files), `ErrorBanner` (50), `Skeleton` (24), `ActivityIndicator` (44). No contract for which to use when.
- **Proposed solution:** Define one contract — *initial load → `Skeleton`; no data → `EmptyState`; failure → `ErrorBanner` with retry; inline/pending action → `ActivityIndicator`* — and apply per screen **as those screens are touched by other tickets**. Not a standalone 100-file sweep.
- **User benefit:** Predictable, polished feedback on slow networks.
- **Complexity:** M (attached to other work)
- **Dependencies:** P1-1
- **Regression risk:** **Low**
- **Acceptance criteria:**
  - Contract documented in the design-system doc
  - Applied on every screen touched by P1/P2 work
  - Each has a verified loading, empty and error state

### P2-8 · Motion vocabulary
- **Module:** new `lib/motion.ts`; 44 Reanimated files
- **Audit trace:** expands `NAHOM_IMPROVEMENT_ROADMAP.md` Phase 5
- **Current situation:** Reanimated 4.7.1 used in 44 files with per-file magic numbers. `useReducedMotion` is mocked in `jest.setup.js`, implying awareness, but there is no shared vocabulary. Poll progress bars lack animation (a fair audit point).
- **Proposed solution:** Export named durations/easings (`motion.fast`, `motion.standard`, `motion.emphasis`, `spring.gentle`) plus standard sheet/modal/list-item entrance presets. **Honour `useReducedMotion` inside the shared presets** so accessibility comes for free. Then animate poll bars.
- **User benefit:** The app feels like one product rather than many; motion-sensitive users respected.
- **Complexity:** M
- **Dependencies:** **P0-1** (every Reanimated suite currently fails to run — writing animation code before this means writing it untested)
- **Regression risk:** **Low–Medium** — animation changes are visible; `reduce motion` paths must be verified.
- **Acceptance criteria:**
  - Shared tokens exist and are used by new/edited animations
  - `useReducedMotion` honoured in all presets
  - Poll progress bars animate with spring easing
  - Reanimated test suites pass
  - No dropped frames on a mid-range Android device (qualitative device check)

---

## P3 — Performance and engineering quality

### ✅ P3-1 · Reduce test-suite runtime — **DONE (2026-11-30), incidentally**

> **Resolved by P0-1.** Baseline was **1,612 s (~27 min) for 745 tests**; it is now **~60 s for 1,265 tests** — 27× faster while running 538 more tests. The runtime was never really a parallelism problem: it was the open-handle hangs described in **P3-12** holding workers open. `--forceExit --maxWorkers=4` removed it. No sharding needed.
>
> **Remaining:** track runtime as a CI metric so a regression is visible, and revisit if P3-12 changes the picture.

### P3-12 · Find and fix the suites that leave open async handles
- **Current situation:** `npm test` now needs `--forceExit` to terminate. Before it was added, three suites (`billingPaymentModernization`, `visitorPassTemplateCard`, `voiceAssistant.copyEdit`) each ran ~25,000 s: their tests **passed**, but open handles kept Jest alive, monopolising workers and starving other suites into 5-second timeouts — which is what produced the misleading "26 failing suites / 26,063 s" intermediate result. `--forceExit` **masks** this; open handles usually mean unmocked timers, intervals or sockets. The project's own `test:e2e:*` scripts already used `--forceExit`, so this has bitten before.
- **Proposed solution:** Run `npm run test:openhandles` (added in P0-3) to identify the sources, then mock or tear them down so `--forceExit` can eventually be dropped.
- **Complexity:** M · **Dependencies:** P0-1 · **Risk:** Low
- **Acceptance criteria:** suites identified and fixed; `npm test` terminates cleanly **without** `--forceExit`; runtime stays at or below the current ~60 s.

### P3-2 · Bring tests under typechecking
- **Current situation:** `tsconfig.json` **excludes** `**/__tests__/**` and `*.test.ts(x)`, so the 68-error figure is a **floor** and 146 test files are unchecked.
- **Complexity:** M · **Dependencies:** P0-2 · **Risk:** Low
- **Acceptance criteria:** tests included in `tsc`; 0 errors; `npm run typecheck` covers the whole tree.

### P3-3 · Complete the touch-target floor
- **Current situation:** **62** `hitSlop` occurrences against **916** pressables. Accessibility is otherwise far better than the audit claims (**694** labels, **546** roles, 325 files) — so this is a finishing job, not a ground-up effort.
- **Proposed solution:** A shared `Touchable` primitive supplying a `hitSlop` floor and a11y defaults, plus the ESLint rule from P0-3. Reaches the audit's goal without its proposed 214-file rewrite.
- **Complexity:** M · **Dependencies:** P0-3, P1-5 · **Risk:** Low
- **Acceptance criteria:** no interactive element below 44pt effective target on audited screens; lint rule at error level; a11y inspector pass on both platforms.

### P3-4 · Memoize expensive list and grid items
- **Current situation:** Audit PRF-02 (amenities slot grid re-rendering) is credible and worth doing. `MemoizedCategoryChip` shows prior work in noticeBoard — don't undo it.
- **Complexity:** S–M · **Dependencies:** P0-1, P1-6 · **Risk:** Low
- **Acceptance criteria:** slot selection re-renders only the changed item (verified via profiler); no behaviour change; tests pass.

### P3-5 · Reduce JS colour-scheme branching
- **Current situation:** Dark mode is well adopted (**742** `dark:` occurrences across **170** files); only **24** files branch on `useColorScheme` in JS. JS branching cannot be statically verified and is where dark-mode bugs hide.
- **Complexity:** M · **Dependencies:** P1-1, P1-2 · **Risk:** Low–Medium
- **Acceptance criteria:** branching replaced with `dark:` utilities where feasible; remaining cases documented with rationale; light/dark verified.

### P3-6 · Extend `ScreenShell` adoption
- **Current situation:** **42 of 119** screens. The audit's "enforce on all 133 routes" is wrong twice: 14 of the 133 are `_layout` files, and several screens are intentionally full-bleed.
- **Proposed solution:** Extend adoption with a **documented exemption list**: `(visitor)/scanner.tsx` (camera), QR pass presentation, splash, `PublicVisitorPassScreen` (unauthenticated).
- **Complexity:** L · **Dependencies:** P0-2, P1-5 · **Risk:** Medium — changes screen chrome and safe-area handling per screen
- **Acceptance criteria:** adoption target met; exemption list documented with reasons; safe-area insets correct on notched and non-notched devices.

### P3-7 · Consolidate keyboard handling
- **Current situation:** Two competing wrappers (`KeyboardAvoidingShell`, `KeyboardAwareScrollView`); the latter has 4 type errors. Keyboard behaviour is the classic iOS/Android divergence and currently has two answers.
- **Complexity:** M · **Dependencies:** P0-2, device assessment · **Risk:** Medium
- **Acceptance criteria:** one wrapper retained and documented; the other deleted; keyboard behaviour verified on both platforms across auth, wizard and form screens.

### P3-8 · Increase error-boundary coverage
- **Current situation:** `ErrorBoundary` in **6** files for 119 screens; a render error in most feature trees will white-screen.
- **Complexity:** M · **Dependencies:** none · **Risk:** Low
- **Acceptance criteria:** boundaries at route-group level with a recoverable fallback; verified by deliberately throwing in a child.

### P3-9 · Expand Maestro coverage
- **Current situation:** Exactly **one** flow (`.maestro/smoke-test.yaml`), so "Maestro automation" as a release gate is nominal.
- **Proposed solution:** Flows for the four highest-frequency journeys: create a visitor pass, view/pay dues, read a notice, book an amenity.
- **Complexity:** L · **Dependencies:** P0-1, dev-client build · **Risk:** Low
- **Acceptance criteria:** four flows pass against a dev-client build on both platforms; wired into the release checklist.

### P3-11 · Decide whether the generated native `ios/` project is tracked
- **Current situation:** `mobile/mobile-app/ios/` is untracked, so its **21** generated native source files (`AppDelegate.swift`, `Info.plist`, `Nahom.xcodeproj/project.pbxproj`, app icons, splash assets) are not in version control. Build output (`Pods/`, `build/`, `DerivedData`) is correctly ignored by the nested `ios/.gitignore`. *(Replaces the withdrawn P0-5; there is no repository-bloat risk.)*
- **Why it is a real choice:** three custom config plugins (`withHardwareFeatures`, `withNahomUpi`, `withNahomAudioStream`) mutate the native project. Tracking it pins the result and makes native diffs reviewable; leaving it untracked keeps the plugins as the single source of truth and avoids merge conflicts in `project.pbxproj`.
- **Recommendation:** keep it untracked (plugins as source of truth), and document that decision so it is not rediscovered as a defect.
- **Complexity:** XS · **Dependencies:** none · **Risk:** Low
- **Acceptance criteria:** decision recorded in the repo; if tracking is chosen, `git ls-files | wc -l` diff reviewed and no ignored file becomes tracked.

### P3-10 · Fix typed-route errors
- **Current situation:** `app/(resident)/amenities/[id].tsx:9` fails `TS2322` — a template-literal href is not assignable to the generated route union. Typed routes are fighting current link construction.
- **Complexity:** S · **Dependencies:** P0-2 · **Risk:** Low
- **Acceptance criteria:** typed-route errors resolved **without** disabling typed routes; navigation verified.

---

## P4 — Optional future product enhancements (not recommended this cycle)

Each is greenfield product work needing its own discovery, not a defect fix.

| ID | Item | Note |
| :--- | :--- | :--- |
| **P4-1** | **SOS / emergency broadcast** | Does **not exist** (verified: zero `\bSOS\b` matches). The audit's **Critical** UX-01 targets absent code. Its press-and-hold design thinking is sound and should be reused if commissioned — but building it because an audit described it as already-broken would be the wrong reason. |
| **P4-2** | **Vehicles & parking management** | Does **not exist** (no routes; `admin/villas.tsx` is property management, already well-composed). Plausible for a gated community; entirely greenfield. |
| **P4-3** | **True RTL layout mirroring** | Deliberately disabled at six call sites (`I18nManager.allowRTL(false)`/`forceRTL(false)` in `app/_layout.tsx:29-30` and `src/utils/i18n/index.ts` ×3 pairs) plus a universal `global.css` lock. Arabic ships as a language with LTR layout **by design**. The repetition signals a bug that was fought and pinned. A scoped initiative with real risk — **not** a Phase 5 polish checkbox, and attempting to "verify RTL mirroring" risks reopening it. |
| **P4-4** | Resurrect `src/modules/` concepts (`automation-engine`, `staff-operations`) | Currently dead (0 importers). Delete now (P1-9); rebuild deliberately if ever wanted. |
| **P4-5** | Barrel-import adoption | Barrels exist with **0** consumers. Recommendation is to **drop** the mandate and standardize on deep imports (see refactoring plan §3.6) — listed here only because the audit mandates the opposite. |

---

## Dependency overview

```
D-1 (brand) ─┐
D-2 (button) ┼─── product decisions, block the cycle
             │
P0-1 (jest) ─┴──┬── P0-2 (types) ──┬── P0-4 (billing types)
                │                  ├── P1-5 (one Button) ──┬── P2-3 (complaints)
P0-3 (eslint) ──┤                  ├── P1-6 (virtualize)   ├── P3-3 (targets)
                │                  ├── P1-8 (OTP)          └── P3-6 (ScreenShell)
                │                  ├── P1-11 (destructive)
                │                  ├── P2-6 (.jsx→.tsx)
                ├── P1-1 (tokens) ─┼── P1-2 (no hex) ───── P2-1 (brand)
                │                  ├── P1-4 (auth dark)
                │                  └── P3-5 (dark branching)
                ├── P1-3 (visual regression)  ← gates P1-2, P1-5, P2-1, P2-6
                ├── P1-7 (confirmations) ──── P1-11
                ├── P1-9 (dead code) ──────── P1-10 (catalog)
                ├── P2-8 (motion)
                └── P3-1 (test speed), P3-2, P3-9

Native release bundle:  P2-4 (expo-image) + P2-5 (haptics, brightness)
                        → one planned binary, verified on EAS not Expo Go
```

**Critical path:** `P0-1 → P0-2 → P1-1 → P1-2 → P2-1`. Everything of visual consequence sits behind the test harness and the type fixes.

---

## Explicitly rejected audit items

Recorded so they are not silently reintroduced. Full evidence in `NAHOM_POST_AUDIT_ANALYSIS.md`.

| Audit item | Why rejected |
| :--- | :--- |
| **UX-01** — SOS press-and-hold (**Critical**) | Feature does not exist. Zero `\bSOS\b` matches. |
| **UX-02** — dashboard `.slice(0, 3)` (High) | No activity feed exists on the dashboard; no `.slice(` in the file. Superseded by P2-2. |
| **VIS-01** — FAB padding (High) | **Already fixed**, and better: `Math.max(insets.bottom, 24) + 110` is safe-area aware. |
| **UX-05** — Mark All as Read + virtualization | **Already fixed** — `PaginatedList`, `markAllAsRead`, `headerRight` all present. |
| **UX-03** — plate uppercase/monospace | **Already fixed** in `CabUnifiedPassStep.tsx:215-217`. Audit named a 35-line wrapper with no inputs. |
| **UX-04** — destructive confirmation on account | **Already fixed** with `ConfirmationModal` ×2 and an App Store 5.1.1(v) note. Residual gap → P1-11. |
| **VIS-05** — `#FF7A3D` in amenities booking CTA | File contains **zero** hex literals. |
| **UX-06** fix as specified (48×54pt) | Would **worsen** horizontal overflow on 320pt devices. Corrected in P1-8. |
| **Module 7** — delivery company logo chips | Already uniform Lucide icons in uniform containers. The "fix" is the implementation. |
| **Module 10** — Vehicles & Parking | Module does not exist. Named file is villa management. → P4-2. |
| **PRF-01** — "37 unbounded lists" | **9** files match; ~4–6 genuine. Bounded-map screens must be left alone. → P1-6. |
| **Phase 1** — edit `lib/theme.ts` + `src/design-system/tokens/colors.ts` | Both **dead** (0 live importers). A no-op. → P1-1. |
| **Migrate 204 files to `common/Button`** | Wrong canonical component (40 vs 181 importers) and self-contradictory. → P1-5, P3-3. |
| **Audit status/radii/typography tables** | Derived from the dead token file; conflict with live values (145 `status-*` sites; radii off by 2px; type scale 8-12% smaller). Adopt names only. |
| **"Plus Jakarta Sans primary"** | Never loaded; unused dependency. → P1-9. |
| **RTL verification / mirroring** | Deliberately disabled ×6 + CSS lock; utilities already 94% logical. → P4-3. |
| **"Enforce `ScreenShell` on all 133 routes"** | 14 are `_layout` files; some screens are intentionally full-bleed. → P3-6 with exemptions. |
| **"Verify bundling with `npm start`"** | Uses `--go`; Expo Go cannot load the three custom native plugins. Invalid gate. |
| **Phase 5 haptics as "2 Days / Low risk"** | Not installed; needs native rebuild + store resubmission. → P2-5. |

---

*Awaiting approval before implementation. The two blocking decisions are at the top of this document. The five Gemini documents are unmodified.*
