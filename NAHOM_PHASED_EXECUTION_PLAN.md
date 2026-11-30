# NAHOM — Phased Execution Plan & Quality Gates

**Document type:** Phase-by-phase implementation plan with testing and release gates
**Audience:** NAHOM engineering team and release management
**Companions:** `NAHOM_IMPLEMENTATION_BACKLOG.md` (tickets) · `NAHOM_POST_AUDIT_ANALYSIS.md` (evidence)
**Date:** 2026-11-29
**Status:** Plan only. No source code was modified. **No tests were run as part of any phase below — the figures quoted are from baseline measurements taken during analysis.**

---

## 1. Why this plan reorders the Gemini roadmap

The Gemini roadmap sequences: tokens → component migration → screen redesigns → performance/a11y → polish. Testing appears nowhere, and its only verification step is invalid.

Three verified facts force a different order:

1. **Phase 1 as written is a no-op.** Both of its code targets (`lib/theme.ts`, `src/design-system/tokens/colors.ts`) are dead — 0 live importers. The real source of truth, `global.css`, is never mentioned.
2. **There is no working regression net.** 49 of 117 Jest suites fail from a single Reanimated-4 incompatibility. The roadmap proposes changing 200+ files on top of that.
3. **The migration destinations are type-broken.** 24 of the ~40 files failing `tsc` are the shared components the roadmap wants everything migrated onto.

So the first phase cannot be tokens. It has to be **the ability to verify a change at all**. That is Phase 0, and it is entirely absent from the audit.

**Corrected sequence:**

> **Phase 0** Verifiability → **Phase 1** Foundation → **Phase 2** Component consolidation → **Phase 3** Feature modules → **Phase 4** Premium experience → **Phase 5** Release readiness

Reordering costs nothing and removes essentially all of the programme's regression risk.

---

## 2. Universal quality gates

Every phase must pass all of these before it is considered complete. **A phase is not done because the code is written; it is done when these gates are green and recorded.**

| Gate | Command / method | Bar | Available today? |
| :--- | :--- | :--- | :--- |
| **G1 · TypeScript** | `npm run typecheck` | **0 errors** | ✅ wired in P0-3; **68 → 3 errors** (the 3 are P1-12) |
| **G2 · ESLint** | `npm run lint` | 0 errors; warnings only on rules not yet promoted | ✅ installed in P0-3; baseline **530 errors / 3,088 warnings** |
| **G3 · Unit & component tests** | `npm test` | **0 suites fail to run**; 0 test failures | ✅ **117/117 suites, 1265/1265 tests, ~60 s** |
| **G4 · Snapshot / visual** | snapshot suite + screenshot procedure | No unreviewed visual diff | ❌ none exists — Phase 1 deliverable (P1-3) |
| **G5 · Navigation** | route-level render tests | Every touched route renders for every applicable role | ⚠️ partial |
| **G6 · API integration** | `e2e/jest.e2e.config.js`, `e2e/jest.amenity.config.js` | Pass for touched domains | ✅ exists (visitor, amenity) |
| **G7 · Maestro** | `.maestro/` flows | Pass on a dev-client build | ⚠️ **one flow only** — expand in Phase 5 (P3-9) |
| **G8 · iOS device** | manual checklist on physical device | No regression | manual |
| **G9 · Android device** | manual checklist, incl. a mid-range device | No regression | manual |
| **G10 · Accessibility** | Xcode Accessibility Inspector · Android Accessibility Scanner · VoiceOver/TalkBack walk | Roles, labels, ≥44pt targets, ≥4.5:1 contrast | manual |
| **G11 · Build integrity** | **EAS build or dev client — never Expo Go** | iOS and Android build and launch | ✅ EAS configured |
| **G12 · Crash check** | post-build smoke on both platforms | No new crashes or ANRs | manual |

### 2.1 Two rules about gates

**Gate G11 — Expo Go is not a valid verification path.** The `start` script is `expo start --go -c`. `--go` runs Expo Go, which **cannot load custom native modules**. NAHOM ships three custom config plugins (`withHardwareFeatures`, `withNahomUpi`, `withNahomAudioStream`, `app.json:188-191`) plus a materialized native `ios/` tree. A green Expo Go bundle proves nothing about the shipping artifact. The Gemini implementation prompt's only verification step — "verify bundling after each phase using `npm start`" — is therefore invalid and must not be used as evidence.

**No gate may be reported as passed unless it was actually executed.** Record the command, the date and the output summary in the phase sign-off. Where a gate is manual, record who ran it, on which device and OS version. "Should pass" is not a result.

---

## 3. Phase 0 — Verifiability

**Goal:** make it possible to detect a regression. **Nothing else is safely deliverable until this phase closes.**

**Tickets:** P0-1 (Jest harness) · P0-3 (ESLint + scripts) · P0-2 (ref typing) · P0-4 (billing types)

---

### ✅ PHASE 0 DELIVERED — 2026-11-30

Measured before and after, with the commands recorded. Every figure below is from an actual run.

| Gate | Before | After | Status |
| :--- | :--- | :--- | :--- |
| **G1** `npx tsc --noEmit` | **68 errors / 40 files** | **3 errors / 1 file** | ⚠️ see note |
| **G3** `npm test` — suites | **49 failed / 68 passed** (117) | **0 failed / 117 passed** | ✅ |
| **G3** `npm test` — tests | **18 failed / 727 passed** (745) | **0 failed / 1265 passed** | ✅ |
| **G3** suites failing to *run* | **49** | **0** | ✅ |
| **G3** runtime | **1,612 s** (~27 min) | **59 s** | ✅ 27× faster |
| **G2** `npm run lint` | **did not exist** | runs; baselines recorded | ✅ |

**+538 tests now execute that previously never ran.** The suite went from 745 to 1265 tests because 49 suites were aborting at setup.

**G1 note — the 3 remaining type errors are deliberately left.** All three are in `app/(resident)/amenities/admin-master.tsx`, which references two symbols that **are defined nowhere in the repository**: `getAmenityTemplateById` (imported from `amenityCatalogPresets`, which does not export it) and `handleSelectTemplateForCreation` (used three times, never defined). This is an incomplete refactor, not a typing issue — the route would throw at runtime. Fixing it requires product knowledge of the intended template-selection flow, so it is ticketed as **P1-12** rather than guessed at.

#### What was changed

| Ticket | Change | Files |
| :--- | :--- | :--- |
| **P0-1** | New `jest.resolver.js` composing React Native's resolver with Reanimated 4's official `jest/resolver` (which forces the web implementations of `initializers` et al., the modules that threw `setCSSEventHandler is not available in JSReanimated`). Removed the dead `try/catch` monkey-patch from `jest.setup.js`. Added `resolver` + `testTimeout: 15000` to the Jest config, and `--forceExit --maxWorkers=4` to the test scripts. | 3 |
| **P0-2** | Completed the React 19 / RN 0.88 ref migration: `forwardRef<View, P>` → `forwardRef<React.ComponentRef<typeof View>, P>` and the same for `ScrollView`/`TextInput`, plus `useRef<Component>` → `useRef<React.ComponentRef<typeof Component>>`. Also fixed four side-clusters it exposed (see below). | 45 |
| **P0-3** | Installed `eslint@9.39.5` + `eslint-config-expo@58.0.4`; wrote `eslint.config.js` with the NAHOM design-system rules; added `typecheck`, `lint`, `lint:errors`, `lint:fix`, `test:openhandles` scripts. | 2 |
| **P0-4** | Billing/communityFinance type errors cleared (0 remaining in both). | 6 |
| **P1-9** (partial) | Deleted `components/common/SwipeableRow.tsx` and its two barrel re-exports. | 3 |

**51 files modified, 1 deleted, 2 added.** No business logic, API contract, Redux slice or database structure was touched.

#### Side-clusters P0-2 exposed (all mechanical, all behaviour-preserving)

1. **`StatusBar backgroundColor` was removed in RN 0.88** (3 occurrences: `AnimatedSplash`, `NahomAnimatedLogoSplash`, `AssessmentWizardModal`). The prop no longer exists, so it was already inert; removing it is behaviour-neutral. Android status-bar tinting now comes from edge-to-edge handling — **worth a visual check on Android** (G9).
2. **`ListHeaderComponent` / `ListEmptyComponent` no longer accept `null`** in RN 0.88 (6 occurrences). Changed the falsy ternary branches to `undefined`, which renders identically.
3. **react-hook-form's `handleSubmit(fn)` is not assignable to RN's `onPress`** (6 occurrences). Wrapped as `onPress={() => void handleSubmit(fn)()}` — identical behaviour, floating promise made explicit.
4. **`AppState.currentState` is now loosely typed** (`string | null | undefined`). Narrowed with a cast and an `'unknown'` fallback, which does not match `/inactive|background/` and so preserves the resume-detection logic.

#### Why the test suite got 27× faster

The 49 blocked suites were not the only problem. Once they ran, three of them (`billingPaymentModernization`, `visitorPassTemplateCard`, `voiceAssistant.copyEdit`) took **~25,000 s each** — they *passed* but left open async handles, so Jest never exited, monopolising workers and starving every other suite into 5-second timeouts. That produced a misleading second-order result (26 suites "failing", 26,063 s total) that was almost entirely contention, not defects: suites that failed in batch passed in isolation. `--forceExit` plus bounded workers removed it.

**This masks rather than fixes the open handles**, which usually indicate unmocked timers or sockets. That is a real latent issue, ticketed as **P3-12**, with `npm run test:openhandles` added to investigate it. The precedent is the project's own `test:e2e:*` scripts, which already use `--forceExit`.

#### New findings from Phase 0

Three defects surfaced that neither the Gemini audit nor the static analysis in `NAHOM_POST_AUDIT_ANALYSIS.md` found. All are ticketed.

- **`notifications.tsx` called an unimported function → guaranteed `ReferenceError`.** `resolveNotificationRoute` was used at line 194 but never imported, though it is exported from `src/features/notification/utils/notificationNavigation.ts` and imported correctly by two other consumers. The branch runs whenever a tapped notification has no `actionUrl`, so **tapping such a notification crashed the notifications screen**. Fixed in this phase.
- **58 `react-hooks/rules-of-hooks` errors across 14 files, 25 of them in `app/(resident)/visitor/gate-console.tsx`** — which early-returns a `<Redirect>` at line 57, *before* 25+ hook calls. As `authUser` resolves from null the condition flips, the hook count changes between renders, and React throws. This is a live crash vector on the screen a security guard uses all shift. Ticketed **P1-13**; not fixed here because it is behavioural, not mechanical.
- **`admin-master.tsx` is a broken route** (see G1 note). Ticketed **P1-12**.

#### Reproduce

```
cd mobile/mobile-app
npm run typecheck   # 3 errors, all in app/(resident)/amenities/admin-master.tsx
npm test            # 117 passed, 1265 passed, ~60 s
npm run lint        # runs; 530 errors / 3088 warnings baseline (see P0-3)
```

**Regression check:** across the 49 files modified, ESLint reported **123 errors before and 123 after (delta 0)**, with no file gaining errors — confirming the type-level changes introduced no new violations.

**Not yet done for Phase 0:** G8/G9 device verification of the four ref-sensitive behaviours (OTP focus advance, PIN focus, `HeroBanner` carousel scroll, keyboard-avoidance scroll) and the Android `StatusBar` appearance change. These need a physical device and are the remaining gate for sign-off.

---

> *P0-5 (`.gitignore`) was withdrawn — the claimed 1.1 GB commit risk did not exist; the generated `ios/.gitignore` already covers `Pods/`. The residual tracking decision is now P3-11.*

### ✅ PHASE 1 IN PROGRESS — unblocked items delivered 2026-11-30

Decisions received: **D-1 = consolidate on the live `#FF7A3D`** (no rebrand) · **D-2 = standardise on `components/ui/button.tsx`**.

Delivered (none of these depended on D-1):

| Ticket | Change | Result |
| :--- | :--- | :--- |
| **P1-1** (tokens) | Deleted `lib/theme.ts` (338 lines, 5 presets, + `NAV_THEME`), all of `src/design-system/` (7 token files), and the dead `brand.*` palette from `tailwind.config.js`. ESLint now blocks their recreation. | Token sources **4 → 2**: `global.css` + `tailwind.config.js` |
| **P1-9** (dead code) | Deleted 19 of 21 files in `src/modules/` (see correction below), the dead `src/store/rootReducer.ts`, and the unused `@expo-google-fonts/plus-jakarta-sans` dependency. `SwipeableRow` went in Phase 0. | −28 files linted, −103 lint warnings |
| **P1-3** (visual regression) | New `components/__tests__/designSystemTokens.test.tsx`: **45 snapshots** over Button (10 variants × 2 schemes, 4 sizes), StatusBadge (7 variants × 2 schemes), KPICard, Skeleton and TextInput, plus 4 guardrail assertions. | **118/118 suites, 1297/1297 tests, 45/45 snapshots, ~20 s** |

**Preserved deliberately**, per `NAHOM_COMPONENT_REFACTORING_PLAN.md` §4.2: the live `status.*` palette (145 call sites), the enlarged `fontSize` scale, and the `--radius` chain. The audit's conflicting tables were not adopted.

#### Correction: `src/modules/` was not dead

My analysis claimed `src/modules/` had **0 importers**. **It did not, and deleting it wholesale would have broken the Redux store.** `src/store/store.ts` imports two slices from it by **relative** path (`'../modules/visitor-management/visitorSlice'`, `'../modules/automation-engine/automationSlice'`), which my `src/modules`/`@/src/modules` grep never matched — the exact limitation recorded in the analysis's own assumptions.

Re-verifying before deleting is what caught it. Both live slices import only `@reduxjs/toolkit`, so the rest of the directory was provably unreachable: **19 of 21 files deleted, 2 kept.** Also deleted `src/store/rootReducer.ts`, a dead duplicate of the `rootReducer` defined inline in `store.ts` and the only consumer of `staff-operations/staffSlice.ts`.

#### What P1-3 does and does not prove

Under Jest, NativeWind passes `className` through as a string rather than compiling it, so these snapshots capture the **token contract** — e.g. `className="... bg-primary ... min-h-11 ... dark:..."`. A brand change, a lost `dark:` variant or a token replaced by a literal all show up as a reviewable diff. They do **not** capture pixels. True visual verification still needs gates G8/G9 and the Maestro flows in P3-9. A green run here is not evidence the UI looks right.

#### A finding that validates D-2

`components/ui/button.tsx` already enforces the 44pt touch-target floor in its size tokens (`min-h-12` = 48pt, `min-h-11` = 44pt, `icon` = `h-11 w-11` = 44pt). The Gemini design system specifies **`sm: 36px`** — adopting it would have **broken** an accessibility floor the canonical component already meets. A guardrail test now asserts this so it cannot regress. (Separately, `ui/button.tsx` takes `children` with `TextClassContext`, not a `label` prop — an API difference the P1-5 migration of the 40 `common/Button` call sites must handle.)

#### Still blocked / outstanding in Phase 1

- **P1-2 (clear 1,357 hex literals)** — unblocked by D-1 but deliberately not started: it is the largest visual-change surface in the cycle and wants module-sized PRs with screenshot review now that P1-3 exists.
- **P1-4 (auth dark-mode lock)** — needs a design call on whether `(auth)` is intentionally light.
- **P1-10 (regenerate the catalog)** — waits on P1-5.
- Device verification (G8/G9) still outstanding from Phase 0.

---

### Why first
With 49 failing suites, no linter and 68 type errors concentrated in the shared components, every later phase would be flying blind. This phase is also the cheapest work in the programme: P0-1 is one config file with the diagnosis already done, and P0-2 is one mechanical pattern repeated across ~24 files.

### Order
1. **P0-1 — Jest harness.** Replace the Reanimated-4-incompatible mock in `jest.setup.js:56`. Unblocks ~49 suites. *Start here; nothing depends on anything else.*
2. **P0-3 — ESLint.** Can run fully in parallel with P0-1. Land near-compliant rules as errors immediately (physical spacing utilities: only 42 occurrences vs 655 logical; `no-restricted-imports` on `react-native-gesture-handler/Swipeable`). Everything else as warnings with recorded baselines.
3. **P0-2 — ref typing.** Needs P0-1 so the fixes are test-verified. Apply `React.ComponentRef<typeof X>` across ~24 shared components.
4. **P0-4 — billing types.** Carve out of P0-2 for elevated review; this is money-handling code.

### Gates to close Phase 0

| Gate | Bar |
| :--- | :--- |
| **G1** | `tsc --noEmit` → **0 errors** (was 68) |
| **G2** | `npm run lint` executes; baselines recorded per rule; near-compliant rules at error |
| **G3** | **0 suites fail to run** (was 49); remaining test failures individually triaged and ticketed |
| **G8 / G9** | Device check of the four ref-sensitive behaviours: OTP auto-advance focus, PIN focus, `HeroBanner` carousel scroll, keyboard-avoidance scroll |
| **G11** | EAS or dev-client build succeeds on both platforms |

### Exit criteria
`typecheck` and `lint` are wired and green. No suite fails to run. Baseline test runtime recorded for P3-1. **No visual or behavioural change shipped in this phase** — that is the point: it should be invisible to users.

### Risks
- **P0-2 is not purely type-level.** `HeroBanner` (`scrollTo`), `KeyboardAwareScrollView`, `OtpInputField` and `PinCodeInput` (`.focus()`) touch real runtime behaviour. These four need device verification, not just a green `tsc`.
- **Fixing P0-1 may expose genuine test failures** that were masked by suites never running. Triage them as findings, not as blockers to the phase — but ticket every one.

---

## 4. Phase 1 — Foundation

**Goal:** one coherent token system, dead code gone, visual-regression capability in place.

**Tickets:** P1-3 (visual regression) · P1-1 (token consolidation) · P1-9 (dead code) · P1-2 (no hex, begins) · P1-4 (auth dark) · P1-10 (catalog)

**Blocking decision: D-1 (brand).** Phase 1 cannot responsibly start its token work until this is answered. `#FF8A24` and `#101D35` appear **zero times** in the codebase; this is either consolidation onto the live `#FF7A3D` (recommended, low risk) or a re-brand needing design sign-off.

### Order
1. **P1-3 — visual regression first.** Snapshot the canonical components in light and dark; establish the screenshot procedure over the top ~15 screens and capture the **pre-change baseline**. Everything that follows changes appearance; without this there is no way to review it.
2. **P1-1 — token consolidation.** Delete `lib/theme.ts` (+`NAV_THEME`), `src/design-system/tokens/` (7 files), `brand.*` (0 usages). Establish `global.css` + `tailwind.config.js` as the only sources. Add lint rules preventing resurrection.
3. **P1-9 — dead code.** Delete `src/modules/` (21 files, 0 importers), `SwipeableRow.tsx` (broken import, 0 importers), and the unused `@expo-google-fonts/plus-jakarta-sans` dependency.
4. **P1-2 — "no hex", module by module.** Rule as **warning**, then clear per module. Pilot on `settings/` and `profile/` — low-risk, highly visible, and they are bounded-map screens that need no other work. Promote to error per cleared path.
5. **P1-4 — auth dark mode.** Resolve the `isAuthRoute ? 'light'` lock with design.
6. **P1-10 — regenerate the catalog** once the canonical set is settled.

### Preserve explicitly
Do **not** adopt the audit's spec numbers. Verified conflicts with the live implementation:

- **Status colours:** keep the live `tailwind.config.js` values (`success #10b981`, `warning #f59e0b`, `danger #f43f5e` Rose, `info #245fa8`, `critical #51418f`). The audit's table came from the dead token file; adopting it silently restyles **145** `*-status-*` call sites.
- **Radii:** `--radius: 1.125rem` yields `sm 10 / md 12 / lg 14 / xl 18 / 2xl 22 / 3xl 26`. Only `lg` matches the spec. Document real values rather than "standardizing on 16px", which no class produces.
- **Typography:** keep the enlarged scale (`base 17px`, `sm 15.5`, `xs 13.5`) — the code comment documents the intent ("intentionally 8-12% larger"). The audit's table would shrink text 8-12% app-wide, an accessibility regression for an older resident population. Adopt its **names**, mapped onto live sizes.
- **Fonts:** NAHOM is single-family **Hanken Grotesk**. Plus Jakarta Sans is never loaded. Correct the spec.

### Gates to close Phase 1

| Gate | Bar |
| :--- | :--- |
| **G1 / G2 / G3** | Green; `lint` hex rule at error for every cleared module |
| **G4** | Snapshot suite exists for the canonical set in both schemes; screenshot baseline captured and before/after reviewed for every cleared module |
| **G10** | Contrast ≥ 4.5:1 for body text in light **and** dark on cleared modules; auth flow verified in dark |
| **G8 / G9** | Cleared modules verified on device, both platforms, both schemes |
| **G11** | Build succeeds; fonts render correctly after the dependency removal |
| — | `grep -r "lib/theme\|design-system/tokens\|bg-brand-"` → 0 hits in `app/`, `components/`, `src/` |

### Exit criteria
Two token sources remain. Three dead subsystems deleted. Hex rule at error for cleared modules, with the remainder tracked as a declining number. Auth dark mode resolved. Catalog regenerated and accurate.

### Risks
- **P1-2 is the largest visual-change surface in the cycle** (214 files). Module-sized PRs with screenshot review are the control. Do not batch.
- **Verify 0-importer claims immediately before deleting** — including dynamic `require` and re-export forms. The counts in this plan are grep-based.
- If **D-1(b)** is chosen, Phase 1 grows a full visual-validation workstream and WCAG re-validation. Plan for it explicitly rather than absorbing it.

---

## 5. Phase 2 — Component consolidation

**Goal:** one canonical component per concern, with variants that remove the motive for bespoke styling.

**Tickets:** P1-5 (one Button, one input) · P1-7 (confirmations) · P1-11 (destructive paths) · P1-8 (OTP) · P2-1 (brand execution) · Tier-2 variants from the refactoring plan

**Blocking decision: D-2 (canonical Button).** Confirm `components/ui/button.tsx` (**181** importers) over `components/common/Button.tsx` (**40**). All three Gemini documents mandate the reverse, which would churn 181 files onto the less capable component.

### Order
1. **P1-5 — Button and input consolidation.** Migrate 40 + 19 call sites; delete duplicates; add `no-restricted-imports`. Two mandatory checks: confirm `ui/button.tsx` sets `accessibilityRole="button"` on **every** variant (`common/Button.tsx` does it explicitly — otherwise this is an a11y regression for 40 sites), and define real pixel heights against `ui/button`'s cva scale with `icon` ≥ 44pt.
2. **Tier-2 variants.** Add `density: comfortable | compact` to `ListCard`/`ListItem` (operator screens need density; its absence is what produces bespoke styling), audit `StatusBadge` variants against the real state space, confirm `ui/button` covers every real CTA shape.
3. **P1-8 — OTP responsiveness.** Flex sizing with a 44pt floor — **not** the audit's larger fixed size, which worsens overflow at 320pt.
4. **P1-7 + P1-11 — confirmations.** Triage all 67 `Alert.alert` sites; route destructive ones through `ConfirmationModal`; verify the `userManagement` deletion chain terminates in a confirmation.
5. **P2-1 — execute the brand decision.** Now a one-line `global.css` change, because Phase 1 removed the literals.

### Gates to close Phase 2

| Gate | Bar |
| :--- | :--- |
| **G1 / G2 / G3** | Green; lint blocks the deprecated imports |
| **G4** | Snapshot diffs reviewed for **all ~60** migrated Button/input sites |
| **G5** | Every route touched renders for every applicable role |
| **G10** | `accessibilityRole` present on all `ui/button` variants; `icon` ≥ 44pt; OTP group label read correctly by VoiceOver and TalkBack |
| **G8 / G9** | OTP tested at 320 / 375 / 390 / 414 / 430pt widths; SMS autofill and paste verified both platforms |
| **G12** | No new crashes after the migration |
| — | 0 importers of `common/Button` and `ui/input`; both deleted. No destructive action reachable without confirmation (manually walked per module) |

### Exit criteria
One Button, one input, one documented size contract. Density variants available. Every destructive path confirmed. Brand decision executed and visually reviewed.

### Risks
- **P1-7 guards destructive operations.** A botched migration could delete without asking. Every migrated path needs an explicit test, not just a snapshot.
- **API surfaces differ** between the two Buttons; migration is not find-and-replace.
- OTP sits on the critical auth path — focus advance, backspace, paste and autofill all need device verification.

---

## 6. Phase 3 — Feature modules

**Goal:** fix the real module-level defects, weighted to where volume and money are.

**Tickets:** P1-6 (virtualization) · P2-3 (complaints colour collision) · P2-6 (`.jsx` → `.tsx`) · P2-7 (absence states) · P3-4 (memoization) · P3-10 (typed routes) · billing `my-dues` refactor

### Order
1. **P1-6 — virtualize the genuine cases**, starting with `visitor/gate-console.tsx` (the highest-volume screen in the app — a guard processing a shift of passes) and `visitor/admin/index.tsx`. Use `app/(resident)/notifications.tsx` as the reference implementation. **Explicitly do not touch** `settings/index.tsx`, `all-features.tsx` or `profile/index.tsx` — their maps are statically bounded and constitute most of the audit's inflated "37".
2. **P2-3 — complaints colour collision.** The audit's best qualitative finding. Separate priority from status by **form, not just colour**, via `StatusBadge` variants.
3. **Billing `my-dues` refactor** onto `KPICard` + `ListCard`, with centralised currency formatting. Types already fixed in P0-4.
4. **P3-4 — memoization** of the amenities slot grid (audit PRF-02, credible). Don't undo the existing `MemoizedCategoryChip` work in noticeBoard.
5. **P2-6 — `.jsx` → `.tsx`**, 37 files, **one file per PR**, snapshot captured **before** each conversion since these screens currently have no coverage.
6. **P2-7 — absence states** applied to every screen touched above, per the documented contract.
7. **P3-10 — typed routes**, resolved without disabling typed routing.

### Modules deliberately not worked
- **SOS** and **Vehicles & Parking** — verified not to exist. Removed from scope (P4-1, P4-2).
- **Deliveries** — the audit's defect is fabricated; already uniform Lucide icons in uniform containers. Token/a11y sweep only.
- **Notifications** — already `PaginatedList` + `markAllAsRead` + `headerRight`. Reference implementation, not a work item.
- **`directory`, `expense-manager`, `notes`** — three real modules with **zero** audit coverage. Sweep only; **assess properly before committing UX work.** Inventing findings for them would repeat the exact error this plan corrects.

### Gates to close Phase 3

| Gate | Bar |
| :--- | :--- |
| **G1 / G2 / G3 / G4** | Green; snapshot before/after for every converted `.jsx` file |
| **G5** | Every touched route renders per role |
| **G6** | `e2e/visitor` and `e2e/amenity` suites pass; `VISITOR_DEVICE_CHECKLIST.md` and `AMENITY_DEVICE_CHECKLIST.md` walked |
| **G9** | Virtualized screens tested with **≥200 items on a mid-range Android device**; pull-to-refresh, empty, loading and error states correct; no `ScrollView`-nesting warnings |
| **G10** | Complaints priority/status distinguishable in **greyscale** and under colour-blindness simulation |
| **G8 / G12** | iOS verification; no new crashes |
| — | Bounded-map screens confirmed untouched; profiler confirms slot grid re-renders only the changed item |

### Exit criteria
Genuine unbounded lists virtualized. Complaints colour collision resolved. Billing refactored on fixed types. All 37 `.jsx` files converted with snapshot evidence.

### Risks
- **P2-6 touches untested resident-facing screens.** The one-file-per-PR + snapshot-first discipline is the only thing keeping this low risk. Do not batch it.
- Virtualization changes mount/measure behaviour — sticky headers, pull-to-refresh and empty states need per-screen re-verification.

---

## 7. Phase 4 — Premium experience

**Goal:** the polish that makes NAHOM feel commercial — and the one native release that unlocks part of it.

**Tickets:** P2-8 (motion vocabulary) · P2-2 (dashboard attention band) · P2-4 (images) · P2-5 (haptics + QR brightness) · P3-3 (touch targets) · P3-5 (dark branching) · P3-6 (`ScreenShell`) · P3-8 (error boundaries)

### The native release bundle
`expo-image` (P2-4), `expo-haptics` and `expo-brightness` (P2-5) are **all native dependencies**. With three custom config plugins and a materialized `ios/` tree, each requires prebuild → EAS rebuild → **new binary → store resubmission**. Recent history (HEAD "build 28"; prior commits juggling build numbers against App Store Connect) shows this is a real cost.

**Batch all three into one planned binary release.** Implement the JS side behind capability checks so features light up with the new binary. This is the correction to the Gemini roadmap's "Phase 5: 2 Days / Low risk" rating for haptics.

### Order
1. **P2-8 — motion vocabulary.** `lib/motion.ts` with named durations/easings and standard sheet/modal/list presets. **Honour `useReducedMotion` inside the presets** so accessibility comes for free. Then animate poll progress bars. *Gated on P0-1 — every Reanimated suite currently fails to run, so writing animation code before that means writing it untested.*
2. **P2-2 — dashboard attention band.** The highest-value UX change in the cycle: unpaid dues, today's expected visitors, unread notices, capped at 3 with "View all". This is where the audit's `.slice(0, 3)` discipline genuinely belongs. **Leave the FAB inset alone** — `Math.max(insets.bottom, 24) + 110` is already correct and better than the audit's flat `110`.
3. **P3-3 — touch-target floor** via a shared `Touchable` primitive plus the lint rule. Finishing job: a11y is already at 694 labels / 546 roles across 325 files; the gap is 62 `hitSlop` vs 916 pressables.
4. **P3-6 — `ScreenShell` adoption** (42 → target) with a **documented exemption list**: `(visitor)/scanner.tsx`, QR presentation, splash, `PublicVisitorPassScreen`.
5. **P3-5 — reduce JS colour-scheme branching** (24 files).
6. **P3-8 — error boundaries** at route-group level (currently 6 files for 119 screens).
7. **Native bundle** — P2-4 + P2-5 on the planned release.

### Gates to close Phase 4

| Gate | Bar |
| :--- | :--- |
| **G1–G5** | Green; snapshot review for the attention band at 0 / 1 / 3 / 10 items |
| **G10** | No interactive element below 44pt on audited screens; Accessibility Inspector and Accessibility Scanner pass; `reduce motion` honoured |
| **G11** | **EAS build** succeeds with the three new native dependencies; the three existing custom plugins still function |
| **G8 / G9** | Haptics fire on primary CTAs and respect system settings; QR brightness boosts on mount and **restores on unmount including on backgrounding**; images show no layout shift; offline/cached image behaviour verified |
| **G12** | No new crashes or ANRs after the native additions |
| — | Dashboard degrades gracefully when any one data source fails; no additional blocking request on first paint |

### Exit criteria
Shared motion vocabulary in use. Dashboard answers "what needs me?". Touch-target floor enforced by lint. New binary shipped with images, haptics and QR brightness verified on physical devices.

### Risks
- **P2-2 adds API aggregation to the most-visited screen.** It must degrade gracefully per source and must not add a blocking request to first paint.
- **Native dependency changes can break the build.** Validate on a real EAS build, never Expo Go.
- QR brightness must restore reliably — including when the app is backgrounded mid-presentation.

---

## 8. Phase 5 — Stability and release readiness

**Goal:** prove the cycle did not break anything, on real devices.

**Tickets:** P3-1 (test runtime) · P3-2 (tests under `tsc`) · P3-9 (Maestro expansion) · P3-7 (keyboard consolidation) · full regression

### Order
1. **P3-7 — keyboard consolidation.** Deferred to here deliberately: it needs device assessment to choose between `KeyboardAvoidingShell` and `KeyboardAwareScrollView`, and this is the phase with device time.
2. **P3-9 — Maestro expansion** to the four highest-frequency journeys: create a visitor pass, view/pay dues, read a notice, book an amenity. One flow exists today, so "Maestro automation" is currently a nominal gate.
3. **P3-1 — test runtime.** Baseline 1612 s (~27 min). Slow suites discourage running tests — which is how the P0-1 breakage persisted unnoticed. Shard/parallelise and track as a CI metric.
4. **P3-2 — bring tests under typechecking.** `tsconfig.json` currently excludes `**/__tests__/**` and `*.test.ts(x)`, so the 68-error baseline was a **floor** and 146 test files are unchecked.
5. **Full regression** across all 15 resident modules plus `(auth)`, `(visitor)` and `invite`.

### Release gate — all must be executed and recorded

| Gate | Bar |
| :--- | :--- |
| **G1** | `tsc --noEmit` 0 errors, **including tests** after P3-2 |
| **G2** | `npm run lint` 0 errors; every planned rule promoted to error |
| **G3** | `npm test` 0 failures; runtime at target |
| **G4** | No unreviewed visual diff anywhere in the cycle |
| **G5** | Every route renders for every applicable role |
| **G6** | Both E2E suites pass |
| **G7** | All Maestro flows pass on a dev-client build, both platforms |
| **G8** | iOS physical device: full checklist, light and dark, smallest and largest supported sizes |
| **G9** | Android physical device **including a mid-range device**: full checklist, light and dark |
| **G10** | Accessibility Inspector + Accessibility Scanner clean; VoiceOver and TalkBack walk of the four key journeys |
| **G11** | EAS production build succeeds for both platforms |
| **G12** | 24-hour soak on both platforms; no new crashes or ANRs |

### Device coverage matrix

| Dimension | Minimum |
| :--- | :--- |
| iOS sizes | smallest supported width (**320pt** — the OTP overflow case) and largest |
| Android tier | one flagship **and one mid-range** (where list jank and image loading actually show) |
| Colour scheme | light and dark, **including the auth flow** (P1-4) |
| Font scale | default and largest system font size (dynamic-type truncation) |
| Locale | English and Arabic — **LTR layout expected in both**, per the deliberate lock |
| Network | normal, slow (absence states), offline (image cache) |
| Roles | resident, admin, guard |

### Explicitly out of scope for release verification
- **RTL mirrored layout.** Deliberately disabled at six call sites plus a `global.css` lock. Arabic is verified as a **language with LTR layout**, which is the intended behaviour. Do not "verify RTL mirroring" — attempting to enable it risks reopening whatever drove those defensive locks (P4-3).
- **SOS and Vehicles/Parking** — verified not to exist.
- **Expo Go** as any form of evidence.

---

## 9. Phase summary

| Phase | Focus | Key tickets | Complexity | Regression risk | Blocked by |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **0 · Verifiability** | Jest, ESLint, types | P0-1, P0-2, P0-3, P0-4 | M | **Low** — no user-visible change | — |
| **1 · Foundation** | Tokens, dead code, no-hex, visual regression | P1-1, P1-2, P1-3, P1-9, P1-4, P1-10 | L | **Medium–High** — largest visual surface | Phase 0, **D-1** |
| **2 · Components** | One Button/input, confirmations, OTP, brand | P1-5, P1-7, P1-8, P1-11, P2-1 | L | **Medium** | Phase 1, **D-2** |
| **3 · Features** | Virtualization, complaints, billing, `.tsx` | P1-6, P2-3, P2-6, P3-4, P3-10 | XL | **Medium** | Phase 2 |
| **4 · Premium** | Motion, dashboard band, native bundle, a11y | P2-2, P2-4, P2-5, P2-8, P3-3, P3-6 | XL | **Medium** | Phase 3, release window |
| **5 · Release** | Maestro, keyboard, runtime, full regression | P3-1, P3-2, P3-7, P3-9 | L | **Low** | Phase 4 |

**No day estimates are given.** Per the brief, arbitrary time estimates are avoided — and here they would be particularly unsound: the true size of Phase 0 is not knowable until P0-1 reveals what the 49 blocked suites contain, and Phase 4 is gated on an external store-review cycle. Convert to estimates at sprint planning, after Phase 0.

**Parallelisation.** Within Phase 0, P0-1 and P0-3 are fully independent. Phases 1–4 are largely sequential because each depends on the previous phase's gates — this is deliberate, and it is the main structural correction to the Gemini roadmap, whose phases could all be started at once precisely because none of them had gates.

---

## 10. Standing rules for the cycle

1. **Module-sized PRs.** Never batch a sweep across many modules — particularly P1-2 (hex) and P2-6 (`.jsx`). The absence of a regression net is a recent memory, not ancient history.
2. **Snapshot before you change.** For any file without existing coverage — notably the 37 `.jsx` files — capture a snapshot first.
3. **Never claim an untested gate.** Record command, date and output. Manual gates record device and OS version.
4. **Preserve business logic.** No Redux slice, service contract, API shape or database structure changes in this cycle. The cycle is UI, UX, types and tooling.
5. **Don't "fix" what is already right.** Verified-correct items that must be left alone: the dashboard FAB inset (`Math.max(insets.bottom, 24) + 110`), `notifications.tsx`, `DeliveryPartnerStep`, `CabUnifiedPassStep` plate input, `account/index.tsx` confirmations, the enlarged type scale, the `--radius` chain, the LTR lock, logical spacing utilities, `ui/text.tsx`, and the bounded-map screens.
6. **Live values beat spec values.** Where the Gemini design system conflicts with the running implementation (status colours, radii, type scale, fonts), the implementation wins unless design explicitly decides otherwise. The spec appears to have been derived from dead token files.
7. **Enforcement is a deliverable, not a nice-to-have.** Every rule in the Gemini design system already existed as documentation, and documentation is what produced 214 hex files, two Buttons, four token sources and a 0%-compliance import mandate. If the ESLint rules do not ship, the cycle's gains decay within two feature releases.
8. **Native changes batch into one release.** `expo-image`, `expo-haptics`, `expo-brightness` ride one planned binary.

---

## 11. Recommended first step

**Phase 0, ticket P0-1: repair the Jest harness.**

One file (`jest.setup.js`), the diagnosis already complete (Reanimated 4.7.1 incompatibility with `react-native-reanimated/mock`; `setCSSEventHandler` unavailable in `JSReanimated`), no runtime risk, and it unblocks roughly 49 test suites. It is the cheapest risk reduction available in the entire programme, and it is a hard prerequisite for everything the Gemini audit proposed.

---

*Awaiting approval before implementation begins. The two blocking decisions — **D-1** (brand) and **D-2** (canonical Button) — are detailed at the top of `NAHOM_IMPLEMENTATION_BACKLOG.md`. The five Gemini audit documents are unmodified.*
