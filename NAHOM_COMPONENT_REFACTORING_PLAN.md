# NAHOM — Component & Design System Refactoring Plan

**Document type:** Component inventory, canonical set, token architecture and refactoring priorities
**Audience:** NAHOM engineering team implementing the design system consolidation
**Companions:** `NAHOM_POST_AUDIT_ANALYSIS.md` (evidence base) · `NAHOM_IMPLEMENTATION_BACKLOG.md` (tickets)
**Date:** 2026-11-29
**Status:** Plan only. No source code was modified.

---

## 1. Premise

The Gemini audit's component thesis is: *"118 cataloged components exist; 204 files bypass them; migrate everything onto `@/components/common/Button`."*

Verification changes this materially:

| Audit premise | Verified reality |
| :--- | :--- |
| 118 catalogued components | ~**170** exported components under `components/`. `COMPONENTS_CATALOG.md` is stale. |
| `components/common/Button` is canonical | It has **40** importers. `components/ui/button.tsx` has **181** and a richer API. **The audit names the wrong one.** |
| Components are under-used | Mixed. `ui/text.tsx` has **420** importers — the text primitive won outright. |
| Migrate 204 files onto shared components | **24 of those shared components fail `tsc`.** Migrating harder onto broken types multiplies errors. |
| Import from `@/components` barrels | Barrels exist; **zero** files use them. A mandated rule with 0% compliance. |
| — | `components/common/SwipeableRow.tsx` **cannot bundle** (dead import), and is catalogued as available. |

**Consequence:** this is not a migration problem first. It is a **consolidation and repair** problem. Repair the canonical set, pick one component per concern, make the rules enforceable — *then* migrate.

---

## 2. Current component inventory

### 2.1 Directory structure (verified)

```
components/
  ui/            primitives: button(cva), text, input, Skeleton, StatusBadge,
                 ListCard, KPICard, KPIRow, PaginatedList, ActionBar,
                 ConfirmationModal, ScreenShell, TabBar, SearchFilterBar,
                 TimelineItem, DetailRow, DetailSection, AttachmentPicker,
                 DateRangePicker, BottomSheet, FAB, QRCodeView,
                 DraggableSpeedDial, SheetGrabHandle, RowsPerPageDropdown,
                 GlobalFilterPanel, HeaderActionButton
  common/        Button, ListItem, Avatar, Chip, SectionHeader,
                 SwipeableRow (BROKEN), TimePicker
  forms/         TextInput, PinCodeInput, …
  layout/        KeyboardAvoidingShell, KeyboardAwareScrollView
  feedback/      EmptyState, ErrorBanner, ActionSheet, …
  navigation/    MobileHeader, BottomNavigationBar, VillaSwitchModal,
                 RoleSwitchModal, BottomNavScrollContext
  dashboard/     RoleBasedGreeting, HeroBanner, QuickActionsGrid,
                 CustomiseSheetModal, DashboardBackground
  auth/          OtpInputField, NahomAnimatedLogoSplash
  hardware/      PrinterStatusBadge, …
  data/          …
  analytics/     …
  settings/      …

src/features/<27 domains>/   components · hooks · store · services · screens
src/modules/                 DEAD — 4 pseudo-modules, 21 files, 0 importers
src/design-system/tokens/    DEAD — 7 files, 0 importers
lib/theme.ts                 DEAD — 1 importer (itself dead)
```

### 2.2 Adoption measured by importer count

This table should drive every canonicality decision. Counts are grep-based over `app/`, `components/`, `src/`.

| Concern | Candidate | Importers | Verdict |
| :--- | :--- | :--: | :--- |
| **Text** | `components/ui/text.tsx` | **420** | ✅ **Canonical — already won.** No action. |
| | RN `Text` direct import | 56 | Reduce opportunistically; not a priority. |
| **Button** | `components/ui/button.tsx` | **181** | ✅ **Canonical.** cva variants, `TextClassContext`, `leftIcon`/`rightIcon`, `size: default\|sm\|lg\|icon`, web focus states, 14,157 B |
| | `components/common/Button.tsx` | 40 | ❌ **Deprecate and delete.** `Pressable`-based, 9,398 B. *The audit names this one canonical.* |
| **Text input** | `components/forms/TextInput.tsx` | **91** | ✅ **Canonical.** 11,779 B, richer. *Audit is correct here.* |
| | `components/ui/input.tsx` | 19 | ❌ Deprecate and delete. 2,607 B. |
| **Lists** | `components/ui/PaginatedList.tsx` | 31 | ✅ Canonical for data lists. |
| | RN `FlatList` | 19 | Acceptable where `PaginatedList` doesn't fit. |
| | `ScrollView` + `.map()` | 221 files use ScrollView | ⚠️ Only **9 route files** are unvirtualized `.map()`; ~4–6 are genuine risks. |
| **Confirmation** | `components/ui/ConfirmationModal.tsx` | **43** | ✅ Canonical for destructive/branded confirms. |
| | `Alert.alert` | **67** | ⚠️ Largest single consistency gap. Reserve for OS-level interrupts only. |
| **Keyboard** | `components/layout/KeyboardAvoidingShell.tsx` | — | ⚠️ Two competing wrappers; pick one. |
| | `components/layout/KeyboardAwareScrollView.tsx` | — | ⚠️ Also type-broken (4 errors). |
| **Screen chrome** | `components/ui/ScreenShell.tsx` | 42 / 119 screens | ⚠️ Under-adopted; needs an exemption list, not an "all routes" mandate. |
| **Swipe** | `components/common/SwipeableRow.tsx` | **0** | ❌ **Hard-broken** — see §3.3. |
| **Empty/error** | `EmptyState` 48 · `ErrorBanner` 50 · `Skeleton` 24 · `ActivityIndicator` 44 | — | ⚠️ Four-way split in how absence is communicated. |
| **Barrels** | `components/index.ts` + 3 category barrels | **0** | ⚠️ Exist, unused. Decide: enforce or drop. |

### 2.3 Health of the canonical set — the blocking problem

**24 of the ~40 files failing `tsc --noEmit` are shared components**, including nearly every component the roadmap wants 200+ files to depend on:

| Component | Errors | Signature |
| :--- | :--: | :--- |
| `ui/ListCard.tsx` | 2 | `forwardRef` instance type |
| `ui/KPIRow.tsx` | 2 | `forwardRef` on ScrollView |
| `ui/Skeleton.tsx` | 3 | overload + `forwardRef` |
| `ui/StatusBadge.tsx` | 1 | `forwardRef` |
| `ui/KPICard.tsx` | 1 | `forwardRef` |
| `ui/ActionBar.tsx` | 1 | `forwardRef` |
| `ui/ConfirmationModal.tsx` | 1 | `forwardRef` |
| `ui/PaginatedList.tsx` | 1 | `Element \| null` not assignable |
| `ui/TabBar.tsx` | 1 | `forwardRef` |
| `ui/SearchFilterBar.tsx` | 1 | `forwardRef` |
| `ui/TimelineItem.tsx` | 1 | `forwardRef` |
| `ui/DetailRow.tsx` / `DetailSection.tsx` | 1 each | `forwardRef` |
| `ui/AttachmentPicker.tsx` | 1 | `forwardRef` |
| `ui/DateRangePicker.tsx` | 1 | `forwardRef` |
| `ui/input.tsx` | 1 | `ForwardedRef<TextInputType>` |
| `common/Button.tsx` | 1 | `forwardRef` |
| `common/SwipeableRow.tsx` | 1 | **`TS2307` — module not found** |
| `forms/TextInput.tsx` | 1 | `ForwardedRef<TextInputType>` |
| `forms/PinCodeInput.tsx` | 2 | `.focus()` on `TextInputType` |
| `auth/OtpInputField.tsx` | 2 | `.focus()` on `TextInputType` |
| `layout/KeyboardAwareScrollView.tsx` | 4 | `.scrollTo()` + refs |
| `dashboard/HeroBanner.tsx` | 4 | `.scrollTo()` + refs |
| `feedback/AnimatedSplash.tsx` | 1 | overload |

**One systemic root cause: the React 19 / RN 0.88 ref-typing migration was never finished.** The dominant pattern (42 × `TS2322`) is:

```
Type 'ForwardedRef<(props: Omit<ViewProps,"ref"> & { ref?: Ref<ReactNativeElement> }) => ReactNode>'
  is not assignable to type 'Ref<ReactNativeElement> | undefined'
```

The code writes `forwardRef<typeof View, Props>` — the **component type** where the **instance type** belongs.

**Fix pattern (mechanical, ~24 files, one shape):**

```ts
// ❌ current
const ListCard = React.forwardRef<typeof View, ListCardProps>((props, ref) => …)
const scrollRef = React.useRef<typeof ScrollView>(null)
const inputRef  = React.useRef<TextInputType>(null)

// ✅ target
const ListCard = React.forwardRef<React.ComponentRef<typeof View>, ListCardProps>((props, ref) => …)
const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
const inputRef  = React.useRef<React.ComponentRef<typeof TextInput>>(null)
```

`React.ComponentRef<typeof X>` is preferred over naming `ReactNativeElement` directly — it stays correct across future RN versions.

> **This is ticket P0-2 and it gates every migration ticket.** Making 200 files depend harder on components whose refs don't typecheck turns 68 errors into a far larger number.

---

## 3. Canonical component decisions

### 3.1 Button — reverse the audit's direction

| | `ui/button.tsx` | `common/Button.tsx` |
| :--- | :--- | :--- |
| Importers | **181** | 40 |
| Size | 14,157 B | 9,398 B |
| Variants | cva (`variant` × `size`) | manual |
| Text styling | `TextClassContext` propagation | manual |
| Icons | `leftIcon` / `rightIcon` props | none |
| Sizes | `default \| sm \| lg \| icon` | — |
| a11y | via `Pressable` | `accessibilityRole="button"` explicit |
| Web | `focus-visible` ring states | — |

**Decision: `components/ui/button.tsx` is canonical.** Migrate the 40, delete `common/Button.tsx`.

Two caveats to carry into implementation:

1. **Preserve the a11y guarantee.** `common/Button.tsx` sets `accessibilityRole="button"` explicitly. Confirm `ui/button.tsx` does the same for every variant, and add it if not — otherwise consolidation would be an accessibility regression for 40 call sites.
2. **Reconcile the size contract.** Neither component matches the Gemini spec's `sm 36 / md 46 / lg 52`. `ui/button.tsx` uses cva `default|sm|lg|icon`. Define real pixel heights against that scale and record them in the design-system doc — and ensure `icon` meets the 44pt floor.

### 3.2 Inputs, text, lists

- **Text input:** `components/forms/TextInput.tsx` (91) canonical; delete `components/ui/input.tsx` (19). The audit is right here.
- **Text:** `components/ui/text.tsx` (420) is already canonical. No action — this is the proof that a shared primitive *can* take hold in this codebase.
- **Lists:** `PaginatedList` (31) for paged/remote data; `FlatList` acceptable for bounded local data; `ScrollView` + `.map()` acceptable **only** for statically bounded content (e.g. `settings/index.tsx` menus, `profile/index.tsx` fields). Do not "fix" bounded maps — that is churn, and it is most of the audit's 37.

### 3.3 `SwipeableRow` — delete or port

`components/common/SwipeableRow.tsx:3`:

```ts
import Swipeable from 'react-native-gesture-handler/Swipeable';   // does not exist in 3.3.0
```

`react-native-gesture-handler@3.3.0` ships only `ReanimatedSwipeable`. Any file importing `SwipeableRow` **fails to bundle**. It currently has **0 importers**, so nothing is broken in production — but it is catalogued as available, and the audit recommends swipe-to-remove UX that would walk straight into it.

**Decision: delete it** in this cycle. If swipe-to-dismiss is wanted later, build it on `ReanimatedSwipeable` with a `ConfirmationModal` terminal step. Leaving a non-bundling component in a catalog that AI agents and new engineers are told to trust is a trap.

### 3.4 Keyboard handling — pick one

Two wrappers exist (`KeyboardAvoidingShell`, `KeyboardAwareScrollView`), and the latter carries 4 type errors. Keyboard behaviour is the classic iOS/Android divergence; having two answers guarantees inconsistency.

**Decision:** fix types on both, assess which handles the `(auth)` and wizard cases better on device, keep one, delete the other, document the choice. This needs a device check — do not decide it statically.

### 3.5 Absence states — collapse four idioms to a contract

`EmptyState` (48) · `ErrorBanner` (50) · `Skeleton` (24) · `ActivityIndicator` (44).

**Decision:** define one contract — *initial load → `Skeleton`; no data → `EmptyState`; failure → `ErrorBanner` with retry; inline/pending action → `ActivityIndicator`* — and apply it per screen as those screens are touched. Do not run this as a standalone 100-file sweep; attach it to module work.

### 3.6 Barrels — decide, then enforce

Barrels exist (`components/index.ts`, `ui/`, `common/`, `forms/`) and have **0** consumers; everything deep-imports. The catalog and the audit both mandate barrel imports.

**Recommendation: drop the barrel mandate and standardize on deep imports.** Reasons: 0% current compliance means no migration cost in this direction; deep imports are friendlier to Metro tree-shaking and make the dependency graph legible; and the mandate would otherwise require touching ~700 import sites for no user-visible benefit. Update `COMPONENTS_CATALOG.md` to match reality, and lint against *new* barrel imports to keep one convention.

---

## 4. Token architecture

### 4.1 Target: four sources → two

**Keep:**

| Source | Role |
| :--- | :--- |
| **`global.css`** | **Single source of truth for semantic colour.** `:root` + `.dark:root` CSS variables, compiled by NativeWind (`metro.config.js:188`), imported at `app/_layout.tsx:4`. |
| **`tailwind.config.js`** | Maps semantics to classes (`hsl(var(--token))`); owns the `status.*` domain palette, the `fontSize` scale, `borderRadius` `calc()` chain, `screens`, `fontFamily`. |

**Delete (all verified dead):**

| Target | Size | Importers |
| :--- | :--- | :--: |
| `lib/theme.ts` (+ `NAV_THEME`) | 338 lines, 5 presets | 1 (itself dead) |
| `src/design-system/tokens/` | 7 files | **0** |
| `brand.*` in `tailwind.config.js` | 6 colours incl. stale `navy #172B70` | **0** `*-brand-*` usages |
| `src/modules/` | 21 files, 4 pseudo-modules | **0** |

> **Both of Gemini Phase 1's code targets are in the delete column.** Editing them changes zero pixels. This is the single most important correction in the plan.

### 4.2 Preserve the live values — do not adopt the audit's spec numbers

The Gemini design-system document appears to have been derived from the **dead** `src/design-system/tokens/colors.ts`, not the live theme. Three of its tables therefore conflict with the running app.

**Status colours — keep live, 145 call sites depend on them:**

| Token | **Live (`tailwind.config.js`)** | Audit spec (from dead file) |
| :--- | :--- | :--- |
| success | `#10b981` Emerald | `#16A34A` |
| warning | `#f59e0b` Amber | `#D97706` |
| danger | `#f43f5e` **Rose** | `#DC2626` Red |
| info | `#245fa8` Royal | `#2563EB` |
| critical | `#51418f` Indigo | `#9333EA` |
| neutral / gold | `#71717a` / `#c5a059` | not in spec |

Adopting the spec column would silently restyle **145** `*-status-*` usages — including a danger-family shift from Rose to Red — with no visual-regression net. **Keep the live values.**

**Radii — restate in computed values.** `--radius: 1.125rem` (18px), derived by `calc()`:

| Class | Audit claims | **Actual** |
| :--- | :--: | :--: |
| `rounded-sm` | 6px | **10px** |
| `rounded-md` | 10px | **12px** |
| `rounded-lg` | 14px | **14px** ✓ |
| `rounded-xl` | 16px | **18px** |
| `rounded-2xl` | 20px | **22px** |
| `rounded-3xl` | 28px | **26px** |

Only `rounded-lg` matches. "Standardize on 16px radius" via `rounded-xl` yields **18px**. Either change `--radius` deliberately (global blast radius, needs visual review) or document the real values. **Recommendation: document the real values**; the current scale is internally consistent.

**Typography — keep the live scale, adopt only the names.** `tailwind.config.js` carries a deliberate enlargement, documented in-code:

> "Readable mobile scale: standard text is intentionally 8-12% larger than the browser defaults while retaining space for touch controls."

Live: `micro 10` · `caption 11.5` · `2xs 12` · `xs 13.5` · `sm 15.5` · `base 17` · `lg 19` · `xl 21.5` · `2xl 25` · `3xl 29` · `4xl 34`.

The audit's table (Body Regular **14pt**, Body Large 16pt) would **shrink text 8–12% app-wide**, reverting a documented accessibility decision — material for a resident population that skews older. **Map the spec's semantic names onto the live sizes:**

| Semantic name | Live class | Size |
| :--- | :--- | :--: |
| Display 1 | `text-4xl` | 34px |
| Title 1 | `text-3xl` | 29px |
| Title 2 | `text-2xl` | 25px |
| Headline | `text-lg` | 19px |
| Body Large | `text-base` | 17px |
| Body Regular | `text-sm` | 15.5px |
| Callout | `text-xs` | 13.5px |
| Footnote | `text-2xs` | 12px |
| Caption | `text-caption` | 11.5px |

**Fonts — correct the spec.** The design system claims "Plus Jakarta Sans (Primary) + Hanken Grotesk (Display)". Verified: `app/_layout.tsx:368-373` loads **only** HankenGrotesk 400/500/600/700/800, and `tailwind.config.js` maps **every** family token to HankenGrotesk. `@expo-google-fonts/plus-jakarta-sans` is an **unused dependency** and should be removed. NAHOM is a single-family Hanken Grotesk product — update the spec to say so.

### 4.3 The one enforceable rule

> **No hex literals in `app/`, `components/`, `src/`.** Colour enters only via `global.css` and `tailwind.config.js`.

Current: **214 files, 1,177 hex occurrences.** Top offenders: `#ffffff` (180), `#6366f1` (57), `#2563eb` (52), `#94a3b8` (48), `#10b981` (45), `#64748b` (32).

Note the implication: the most-used literals are **indigo and blue**, not the brand orange. The drift is not just "wrong orange" — whole palettes outside the token system are in use.

**The primary justification is dark-mode correctness, not brand purity.** A literal cannot respond to colour scheme, so every one of those 214 files is a latent dark-mode defect. The root layout is itself an offender: `app/_layout.tsx:437` hardcodes `#131316` / `#FFF8EF`.

**Sequencing:** add the ESLint rule as a **warning** first, fix by module, then promote to **error**. A big-bang 214-file sweep with no regression net is exactly the risk profile to avoid.

### 4.4 Brand decision gate

`#FF8A24` and `#101D35` appear **zero times** in the codebase. Nine oranges are in circulation: `#ea580c` (25), `#ff7a1a` (24), `#ff5e00` (13), `#ff8c1a` (11), `#ff7a3d` (11), `#ff6a00` (7), `#ff7b3d` (5), `#ffa500` (4), `#f97316` (4).

- **Option A (recommended):** consolidate onto the live `#FF7A3D`. No perceived change; pure cleanup.
- **Option B:** re-brand to `#FF8A24` + `#101D35`. Needs design sign-off, WCAG re-validation, full screenshot diff.

Do **not** start token work before this is answered. After consolidation, Option B becomes a one-line `global.css` change plus a visual review — which is the right way to do it if the business wants it.

---

## 5. Component-level refactoring priorities

### Tier 0 — Repair (gates everything else)

| # | Work | Files | Risk |
| :-- | :--- | :--: | :--- |
| T0-1 | Fix `jest.setup.js` Reanimated-4 mock | 1 | Low — unblocks ~49 suites |
| T0-2 | Complete React 19 / RN 0.88 ref typing across shared components | ~24 | Low — mechanical, one pattern |
| T0-3 | Install ESLint + rules; add `lint`/`typecheck` scripts | config | Low |
| T0-4 | Delete `SwipeableRow.tsx` | 1 | None — 0 importers |

### Tier 1 — Consolidate

| # | Work | Files | Risk |
| :-- | :--- | :--: | :--- |
| T1-1 | Delete `lib/theme.ts`, `src/design-system/`, `src/modules/`, `brand.*` | ~30 | Low — 0 importers, verify first |
| T1-2 | Remove unused `@expo-google-fonts/plus-jakarta-sans` | 1 | Low |
| T1-3 | Migrate 40 `common/Button` call sites → `ui/button`; delete duplicate | ~41 | **Medium** — needs T0-1/T0-2 first; verify a11y parity |
| T1-4 | Migrate 19 `ui/input` call sites → `forms/TextInput`; delete duplicate | ~20 | Medium |
| T1-5 | Pick one keyboard wrapper; delete the other | ~2 + call sites | Medium — needs device check |
| T1-6 | Document real radius/type/font values; correct the design-system doc | docs | None |

### Tier 2 — Variants (removes the motive for drift)

| # | Work | Rationale |
| :-- | :--- | :--- |
| T2-1 | `density: 'comfortable' \| 'compact'` on `ListCard` / `ListItem` | Operator screens (`gate-console`, `admin-logs`) need density; absent it, engineers write bespoke styling — the drift mechanism |
| T2-2 | Audit `StatusBadge` variants against real domain states | 30+ screens reportedly hand-roll pills; variants must cover the actual state space, including the complaints priority-vs-status split |
| T2-3 | Confirm `ui/button` covers every real CTA shape (full-width, icon-only, destructive, loading) | Gaps here are why 542 bespoke touchables exist |
| T2-4 | `Chip` variant coverage for filters vs selections | Two distinct behaviours currently share one look |

### Tier 3 — Semantic migration (not mechanical)

**Reframe the audit's goal.** Instead of "replace 214 files' `TouchableOpacity` with `<Button>`" — which is incoherent, since 9 design-system components use `TouchableOpacity` internally and most instances are pressable cards, not buttons — the target is:

> Every interactive element exposes `accessibilityRole`, a meaningful `accessibilityLabel`, and a ≥44pt effective target.

Mechanism: an ESLint rule on bare `Pressable`/`TouchableOpacity` requiring those props, plus a shared `Touchable` primitive that supplies the a11y defaults and a `hitSlop` floor. That reaches the same outcome without a 214-file rewrite, and it holds afterwards.

Current gap: **62** `hitSlop` occurrences against **916** pressables; **546** roles and **694** labels across 325 files. The accessibility baseline is far better than the audit's "131 labels / 42%" claim, so this is a finishing job, not a ground-up effort.

### Tier 4 — Screen-level composition

| # | Work | Scope |
| :-- | :--- | :--- |
| T4-1 | Virtualize the genuine unbounded lists | ~4–6 files, starting `visitor/gate-console`, `visitor/admin/index` |
| T4-2 | Extend `ScreenShell` adoption (42 → target) with documented exemptions | exempt `scanner.tsx`, QR presentation, splash, `PublicVisitorPassScreen` |
| T4-3 | Standardize destructive paths on `ConfirmationModal` | 67 `Alert.alert` files, triaged — not all are destructive |
| T4-4 | Refactor `billing/my-dues.tsx` onto `KPICard` + `ListCard` | 1 file; fix the 6 billing type errors first |
| T4-5 | `.jsx` → `.tsx`, one file per PR with snapshots first | 37 files |
| T4-6 | Image strategy: `expo-image` + placeholders | 55 files / 69 usages; rides a native release |

---

## 6. What to retain unchanged

Explicitly protected from refactoring — these are the patterns worth copying:

- **`components/ui/text.tsx`** — 420 importers. The proof that consolidation works here.
- **The visitor wizard architecture** — `cab-pass.tsx`/`delivery-pass.tsx` as 35-line wrappers over `VisitorPassWizard`. **This is the target shape for every route in NAHOM.**
- **`app/(resident)/notifications.tsx`** — already `PaginatedList` + `markAllAsRead` + `headerRight`. Use as the reference list screen.
- **`app/(resident)/admin/villas.tsx`** — `ScreenShell` + `SearchFilterBar` + `EmptyState` + `FlatList` + modals. Reference admin screen.
- **`VillaSwitchModal`** — the audit's "gold standard" call is sound; reference modal.
- **`MemoizedCategoryChip`** (noticeBoard) — prior optimization work; don't undo it.
- **The dashboard FAB inset** — `Math.max(insets.bottom, 24) + 110` is better than the audit's flat `110`. Don't "fix" it.
- **`DeliveryPartnerStep`** — already uniform Lucide icons in uniform containers. Don't "fix" it.
- **The enlarged `fontSize` scale** and **`--radius` chain** — deliberate and internally consistent.
- **The LTR lock** (`I18nManager.allowRTL(false)` ×6 + `global.css`) — an intentional product constraint, not a bug.
- **Logical spacing utilities at 94%** — already done.

---

## 7. Enforcement

Without this section the cycle's gains decay within two feature releases — the absence of enforcement is *why* NAHOM drifted.

### 7.1 ESLint rules to add (none exist today)

| Rule | Enforces | Rollout |
| :--- | :--- | :--- |
| `no-restricted-syntax` — hex literals in JSX/style | §4.3 token rule | warn → fix by module → error |
| `no-restricted-syntax` — `ml-`/`mr-`/`pl-`/`pr-` | logical spacing (already 94%) | error immediately — gap is only 42 |
| custom — `Pressable`/`TouchableOpacity` require `accessibilityRole` + `accessibilityLabel` | Tier 3 | warn → error |
| `no-restricted-imports` — `components/common/Button`, `components/ui/input` | post-consolidation | error after T1-3/T1-4 |
| `no-restricted-imports` — `lib/theme`, `src/design-system/tokens`, `src/modules` | prevents resurrection | error after T1-1 |
| `no-restricted-imports` — `react-native-gesture-handler/Swipeable` | prevents the broken import | error immediately |
| `@typescript-eslint/no-explicit-any` | type quality | warn |

### 7.2 Scripts to add

```json
"typecheck": "tsc --noEmit",
"lint":      "eslint app components src --ext .ts,.tsx,.js,.jsx",
"lint:fix":  "eslint app components src --ext .ts,.tsx,.js,.jsx --fix"
```

Also: `tsconfig.json` currently **excludes** `**/__tests__/**` and `*.test.ts(x)`. The 68-error count is a **floor**. Bring tests under typechecking once the main tree is green.

### 7.3 Catalog maintenance

`COMPONENTS_CATALOG.md` claims 118 components across 12 categories; ~170 exist, it lists a non-bundling component as available, mandates barrel imports that nothing uses, and names the wrong canonical Button.

Because the catalog is explicitly addressed to **AI agents** ("Antigravity, Cursor, Windsurf, Copilot… MUST strictly reuse these components"), its inaccuracy actively propagates. Regenerating it from the source tree — and keeping it generated rather than hand-maintained — is a small task with outsized leverage.

---

## 8. Summary

**Core correction.** The audit frames this as a migration problem and names the wrong canonical Button. It is a **repair-then-consolidate** problem: 24 of the shared components fail typecheck, 49 of 117 test suites fail, there is no linter, three token systems are dead (two of which the audit tells us to edit), and one catalogued component cannot bundle.

**Order that works:**

1. **Repair** — Jest harness, ref typing, ESLint, delete `SwipeableRow` *(Tier 0)*
2. **Consolidate** — delete dead token systems, one Button, one input, one keyboard wrapper, correct the spec docs *(Tier 1)*
3. **Add variants** — density and state coverage, so drift has no motive *(Tier 2)*
4. **Migrate semantically** — a11y contract via lint, not a 214-file rewrite *(Tier 3)*
5. **Compose at screen level** — virtualization, `ScreenShell`, confirmations, `.tsx` conversion, images *(Tier 4)*

**Two blocking decisions:** the brand question (§4.4) and canonical Button confirmation (§3.1).

**The non-negotiable:** enforcement (§7) must ship inside this cycle. Every rule in the Gemini design system already exists as documentation, and documentation is what produced 214 hex files, two Buttons, four token sources and a 0%-compliance import mandate.

---

*Awaiting approval. The five Gemini documents are unmodified.*
