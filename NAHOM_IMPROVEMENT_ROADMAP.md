# NAHOM UI/UX Improvement Roadmap

This roadmap organizes all audit findings into structured, sequential implementation phases for engineering execution.

---

## Phase Overview

| Phase | Title | Focus Area | Estimated Effort | Risk Level |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 1** | **Brand Token Unification & Theme Alignment** | Core color tokens, theme export, hardcoded hex cleanup | 2 Days | Low |
| **Phase 2** | **Component Catalog Enforcement & Primitive Migration** | Replace 204 raw `TouchableOpacity` and inline styles | 4 Days | Medium |
| **Phase 3** | **Critical Screen Redesigns & Workflow Fixes** | Dashboard, Billing, Notices, Complaints, SOS button | 4 Days | Medium |
| **Phase 4** | **Performance, Virtualization & Accessibility** | Eliminate 37 unbounded `.map()` lists, add touch targets | 3 Days | Low |
| **Phase 5** | **Polish, Micro-Interactions & Platform Parity** | Haptics, spring animations, Android back button & RTL | 2 Days | Low |

---

## Detailed Phase Breakdown

### Phase 1: Brand Token Unification & Theme Alignment
- **Goal:** Unify NAHOM's visual foundation around Primary Orange (`#FF8A24`) and Dark Navy (`#101D35`).
- **Tasks:**
  1. Update `mobile/mobile-app/lib/theme.ts`:
     - Align `THEME_1_NAHOM_NAVY` and `THEME_2_VENTOREX_ORANGE` into the canonical NAHOM Brand Theme.
     - Set primary color to `#FF8A24` and dark navy foundation to `#101D35`.
  2. Update `mobile/mobile-app/src/design-system/tokens/colors.ts`:
     - Synchronize semantic domain colors (`primary: #FF8A24`, `security: #2563EB`, `amenities: #16A34A`, `warning: #DC2626`).
  3. Replace top 50 occurrences of hardcoded hex values in shared components with `bg-primary`, `bg-card`, and `border-border`.

### Phase 2: Component Catalog Enforcement & Primitive Migration
- **Goal:** Eliminate custom duplicated buttons, custom cards, and raw touchable controls.
- **Tasks:**
  1. Migrate raw `TouchableOpacity` instances across 204 files to canonical `<Button>` from `@/components/common/Button`.
  2. Enforce standard button heights: 52px for primary CTAs, 46px for standard actions, 36px for compact chips.
  3. Standardize all list items using `<ListCard>` from `@/components/ui/ListCard`.
  4. Standardize all status pills to `<StatusBadge>` from `@/components/ui/StatusBadge`.
  5. Audit and replace inline `style={{...}}` objects with NativeWind utility classes.

### Phase 3: Critical Screen Redesigns & Workflow Fixes
- **Goal:** Polish high-traffic resident workflows to commercial SaaS standards.
- **Tasks:**
  1. **Resident Dashboard (`app/(resident)/dashboard.tsx`):**
     - Enforce the 3-item limit (`.slice(0, 3)`) on Recent Activity feed.
     - Add `paddingBottom: 110` / `pb-28` to prevent FAB clipping.
     - Redesign quick action grid into a clean 2-row card container with uniform Lucide icons.
  2. **Billing & Invoices (`app/(resident)/billing/my-dues.tsx`):**
     - Replace custom shadow tables with `<KPICard>` and `<ListCard>`.
     - Standardize currency formatting and due status badges.
  3. **Notice Board & Polls (`app/(resident)/notices/`, `app/(resident)/polls/`):**
     - Convert `.jsx` files to `.tsx`.
     - Add animated progress bars for poll voting using `react-native-reanimated`.
  4. **Emergency SOS Trigger:**
     - Replace instantaneous button press with a 2-second press-and-hold progress trigger to prevent accidental activation.

### Phase 4: Performance, Virtualization & Accessibility
- **Goal:** Ensure smooth 60fps performance and WCAG 2.1 AA accessibility compliance.
- **Tasks:**
  1. **Virtualization:**
     - Replace 37 unbounded array `.map()` calls inside `<ScrollView>` with `<PaginatedList>` or `<FlatList>`.
     - Configure `initialNumToRender={8}`, `maxToRenderPerBatch={10}`, and `windowSize={5}`.
  2. **Memoization:**
     - Wrap list items and slot selection buttons in `React.memo` to eliminate unnecessary re-renders.
  3. **Touch Targets & Accessibility:**
     - Ensure all icon buttons provide minimum 44x44pt hit targets using `hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}`.
     - Add missing `accessibilityRole="button"` and `accessibilityLabel` across all custom interactive cards.

### Phase 5: Polish, Micro-Interactions & Platform Parity
- **Goal:** Elevate tactile feel and ensure seamless iOS/Android cross-platform consistency.
- **Tasks:**
  1. Integrate `expo-haptics` on all primary button presses, tab switches, and pass approval CTAs.
  2. Verify Android hardware back button cleanly pops stacked modals without exiting the application prematurely.
  3. Verify RTL Arabic layout alignment across all cards, ensuring logical utilities (`ms-`, `me-`, `ps-`, `pe-`) are strictly applied.
