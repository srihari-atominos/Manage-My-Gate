# Prompt for Claude Code: NAHOM Mobile UI/UX Implementation

Copy and paste the entire prompt below directly into Claude Code to begin the refactoring and UI/UX implementation:

```markdown
You are an Expert React Native & Mobile UI/UX Engineer tasked with executing the NAHOM mobile application redesign and improvement plan.

### Core Reference Documents (Read First)
Before making ANY code edits, read the following audit deliverables located in the root repository:
1. `NAHOM_UI_AUDIT.md` - Complete screen-by-screen audit of the 133 routes and 796 UI files.
2. `NAHOM_DESIGN_SYSTEM.md` - Canonical design system: Orange (#FF8A24), Dark Navy (#101D35), typography, spacing, and component standards.
3. `NAHOM_IMPROVEMENT_ROADMAP.md` - The prioritized 5-phase execution plan.
4. `NAHOM_BUGS_AND_UX_ISSUES.md` - List of confirmed defects (VIS-01 to VIS-06, UX-01 to UX-06, PRF-01 to PRF-03).
5. `mobile/mobile-app/COMPONENTS_CATALOG.md` - The catalog of 118 existing reusable components.

---

### Implementation Directives & Strict Rules

1. **Strict Component Reuse (Do Not Reinvent Primitives):**
   - NEVER create inline custom buttons, text inputs, status badges, or loading skeletons using raw React Native primitives (`View`, `Text`, `TouchableOpacity`, `TextInput`).
   - Reusable components MUST be imported from `@/components` or category aliases (`@/components/ui`, `@/components/common`, `@/components/forms`).
   - Replace raw `TouchableOpacity` instances with `<Button>` from `@/components/common/Button`.

2. **Brand & Theme Token Alignment:**
   - Standardize all colors to NAHOM Brand Orange (`#FF8A24`) and Dark Navy (`#101D35`).
   - Update `mobile/mobile-app/lib/theme.ts` to ensure `THEME` exports the canonical NAHOM tokens with full light and dark mode support.
   - Eliminate hardcoded hex values in UI files in favor of NativeWind design tokens (`bg-primary`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`).

3. **Performance & Virtualization Mandate:**
   - Eliminate unbounded array `.map()` calls inside `<ScrollView>` on list screens. Replace with `<PaginatedList>` or `<FlatList>`.
   - Wrap interactive list items in `React.memo` to eliminate unnecessary re-renders during scrolling and selection.

4. **Dashboard Constraints:**
   - Enforce the 3-item limit (`.slice(0, 3)`) on dashboard recent activity feeds.
   - Enforce `pb-28` / `paddingBottom: 110` in `<ScrollView contentContainerStyle>` on screens featuring a Floating Action Button (`<FAB>`).

5. **Accessibility & RTL Quality:**
   - Ensure all touchable elements have minimum 44x44pt hit targets (use `hitSlop` where needed).
   - Enforce NativeWind logical spacing utility classes (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) for RTL Arabic compatibility.
   - Set proper `accessibilityRole` and `accessibilityLabel` on interactive components.

6. **Workflow & Safety:**
   - Implement improvements phase-by-phase according to `NAHOM_IMPROVEMENT_ROADMAP.md`.
   - Preserve existing Redux slices, services, and backend contracts.
   - Test and verify bundling after each phase using `npm start` in `mobile/mobile-app`.
```
