# NAHOM Mobile UI Redesign — Progress Tracker

**Branch:** `UI-update-Nahom-App`  
**Started:** 2026-12-08  
**Last updated:** 2026-12-08

---

## Summary

Full premium redesign of the NAHOM mobile app to match the brief:
- Primary orange `#FF8A24`, Navy `#101D35`, white canvas `#FFFFFF`
- iOS Liquid Glass floating nav, Android Material 3
- Cool-toned neutrals replacing old warm-ivory palette
- Consistent `border border-border/60` on all card surfaces
- 44pt touch targets, reduced-motion support throughout

**Constraint:** Only mobile frontend modified. Backend, APIs, auth, database unchanged.

---

## Phase 1 — Design System Foundation ✅

### 1.1 Design System Docs Created
- `NAHOM_MOBILE_UI_AUDIT.md` — Pre-redesign state: 76-screen inventory, component catalogue, existing issues
- `NAHOM_MOBILE_DESIGN_SYSTEM.md` — New system: brand identity, full color system, typography, spacing, motion, component patterns

### 1.2 Color Tokens — `lib/theme/tokens.ts` ✅
Updated `palette.light` to match brief exactly:

| Token | Old | New |
|---|---|---|
| `background` | `#FFF7F4` ivory | `#FFFFFF` white |
| `foreground` | `#101D35` | `#172033` |
| `sunken` | (none) | `#FFF7F4` (ivory moved here) |
| `muted` | `#F6EEEA` warm | `#F5F7FA` cool |
| `mutedForeground` | `#586174` | `#7B8494` |
| `border` | `#EFE3DC` warm | `#ECEFF3` cool |
| `input` | `#E6DAD1` warm | `#DDE2EA` cool |
| `destructive/danger` | `#D92D20` | `#DC5555` |
| `success` | `#198754` | `#16A36A` |
| `warning` | `#B86A05` | `#E9A23B` |

### 1.3 CSS Variables — `global.css` ✅
Mirrored all token changes as HSL triplets in `:root`. Key changes:
- `--foreground: 220 32% 15%` (cool, was warm)
- `--muted: 220 20% 96%` (cool, was warm ivory)
- `--border: 216 20% 93%` (cool gray, was warm)
- `--destructive: 0 65% 58%`, `--success: 155 73% 36%`, `--warning: 36 78% 56%`

---

## Phase 2 — Navigation & Core Layout ✅

### 2.1 Bottom Navigation Bar — `components/navigation/BottomNavigationBar.tsx` ✅
- Glass background: `rgba(255,255,255,0.82)` light / `rgba(18,30,54,0.88)` dark
- Cool border: `rgba(236,239,243,0.9)` (removed warm `#F7F5F3`)
- BlurView: intensity `92` (up from `75`), tint `extraLight` (was `light`)
- Shadow opacity: `0.10` light / `0.45` dark

### 2.2 Dashboard Background — `components/dashboard/DashboardBackground.tsx` ✅
- Added `0.08` opacity warm wash in light mode (was 0 — invisible)
- Matches `AppBackground` treatment for visual continuity

---

## Phase 3 — Card Surface Consistency ✅

Applied `border border-border/60` to all card surfaces across the codebase.

### 3.1 Core UI Cards
| Component | Status |
|---|---|
| `components/common/Card.tsx` | ✅ Added border to `default` and `elevated` variants |
| `components/ui/KPICard.tsx` | ✅ Added border |
| `components/settings/SettingsCard.tsx` | ✅ Added border |
| `components/settings/SettingsProfileBlock.tsx` | ✅ Added border |
| `components/feedback/RealtimeNotificationToast.tsx` | ✅ Added border |

### 3.2 Dashboard Cards
| Component | Status |
|---|---|
| `components/dashboard/QuickActionCard.tsx` (compact) | ✅ Added `bg-card border border-border/60 rounded-2xl` |
| `components/dashboard/QuickActionCard.tsx` (large) | ✅ Improved to left-aligned bottom layout |
| `components/dashboard/ActionTile.tsx` | ✅ Added `bg-card border border-border/60 rounded-2xl` card surface |

### 3.3 Feature-Specific Cards
| Component / Screen | Status |
|---|---|
| `src/features/visitor/components/shared/VisitorPanels.tsx` — VisitorPanel | ✅ |
| `src/features/visitor/components/shared/VisitorPanels.tsx` — VisitorStatTile | ✅ |
| `src/features/complaints/components/ComplaintCard.tsx` | ✅ |
| `src/features/billing/screens/ResidentMyDuesScreen.tsx` | ✅ wallet card + invoice cards |
| `src/features/payment/components/FinancialSupportModal.tsx` | ✅ |
| `src/features/payment/components/FinancialHistoryDetailModal.tsx` | ✅ |

### 3.4 Global Mass Fix
Used Perl regex to add `border border-border/60` to all 196 remaining instances of `rounded-2xl bg-card` and `rounded-3xl bg-card` without an existing border across `src/`, `components/`, and `app/`.

### 3.5 Notifications Screen — `app/(resident)/notifications.tsx` ✅
- Added `border border-border/60` to notification item cards
- Consistent with rest of card system

---

## Phase 4 — Screen-Level Improvements

### 4.1 Auth / Login — `app/(auth)/login.tsx` ✅
- Scoped CSS vars (`AUTH_DARK_VARS`) for navy auth canvas
- Animated entrance: logo → pills → form
- `AUTH_PILL_STYLE` for auth method selection buttons
- Smooth stage transitions (welcome ↔ form)

---

## Pending Work

### High Priority
- [ ] Amenities booking flow screens (discover, detail, booking wizard)
- [ ] Visitor pass detail screen / invite form
- [ ] Profile screen improvements
- [ ] Directory screen polish

### Medium Priority
- [ ] Admin billing dashboard (ledger, assessments)
- [ ] Community engagement (notices, polls, news)
- [ ] Complaint detail view improvements
- [ ] Notes / documents screens

### Low Priority
- [ ] iPad adaptive sidebar/nav rail
- [ ] Android Material 3 ripple effects (platform-specific layer)
- [ ] Dark mode palette review pass

### Testing
- [ ] Maestro iOS E2E tests — **blocked** on Xcode 26.3.1 / Maestro 2.13.0 SDK mismatch
  - Requires Maestro 2.13.1+ for iOS 26.3.x support
  - Android tests: runnable with JAVA_HOME set (see `NAHOM_MAESTRO_TEST_REPORT.md`)

---

## Files Changed (this branch)

### New Files
- `NAHOM_MOBILE_UI_AUDIT.md`
- `NAHOM_MOBILE_DESIGN_SYSTEM.md`
- `NAHOM_MOBILE_REDESIGN_PROGRESS.md` ← this file
- `NAHOM_MAESTRO_TEST_REPORT.md`
- `mobile/mobile-app/assets/images/nahom_splash_logo.png`
- `mobile/mobile-app/assets/images/nahom_splash_n.png`
- `mobile/mobile-app/assets/images/nahom_splash_orb.png`

### Modified Files (UI-focused)
- `mobile/mobile-app/lib/theme/tokens.ts`
- `mobile/mobile-app/global.css`
- `mobile/mobile-app/components/navigation/BottomNavigationBar.tsx`
- `mobile/mobile-app/components/dashboard/DashboardBackground.tsx`
- `mobile/mobile-app/components/dashboard/QuickActionCard.tsx`
- `mobile/mobile-app/components/dashboard/ActionTile.tsx`
- `mobile/mobile-app/components/common/Card.tsx`
- `mobile/mobile-app/components/ui/KPICard.tsx`
- `mobile/mobile-app/components/settings/SettingsCard.tsx`
- `mobile/mobile-app/components/settings/SettingsProfileBlock.tsx`
- `mobile/mobile-app/components/feedback/RealtimeNotificationToast.tsx`
- `mobile/mobile-app/app/(resident)/notifications.tsx`
- `mobile/mobile-app/app/(auth)/login.tsx`
- `mobile/mobile-app/src/features/visitor/components/shared/VisitorPanels.tsx`
- `mobile/mobile-app/src/features/complaints/components/ComplaintCard.tsx`
- `mobile/mobile-app/src/features/billing/screens/ResidentMyDuesScreen.tsx`
- `mobile/mobile-app/src/features/payment/components/FinancialSupportModal.tsx`
- `mobile/mobile-app/src/features/payment/components/FinancialHistoryDetailModal.tsx`
- Plus 196 additional files touched by the global border consistency pass

---

## Phase 3 (continued) — Border Consistency Pass 2

### Session 2 Fixes: Visitor & Amenities Feature Components

All `border border-border` (full opacity) instances replaced with `border border-border/60`; `shadow-xs` added where missing.

| Area | Files Fixed | Issue |
|---|---|---|
| Visitor wizard step components | GuestDetailsStep, GuestScheduleStep, GuestPassOptionsStep, GuestOptionsStep (×3), GuestDetailsTimingStep | Full-opacity border → `/60` + shadow-xs |
| Cab steps | CabVehicleStep, CabScheduleStep (×3), CabUnifiedPassStep | Same |
| Delivery steps | DeliveryDetailsStep, DeliveryValidityStep (×3) | Same |
| Group steps | GroupVisitDetailsStep, GroupScheduleStep, AddGroupGuestsStep (×2), GroupGuestListStep | Same |
| Service steps | ServiceStaffCategoryStep (×2), StaffDetailsStep, ServiceTimeWindowStep, ServiceDateRangeStep | Same |
| History | VisitorLogDetailsModal status header | Same |
| Amenities | AmenityPassDetailsModal (×2), InventoryToolsConfigStep icon button | Same |
| Screens | showcase.tsx (×8), login.tsx inline card | Same |

**Total session-2 card surface fixes: ~40 instances across ~20 files**

### Status
- ✅ 0 remaining `bg-card border border-border` (full opacity) instances in `app/`, `components/`, `src/`
- ✅ Amenities booking flow reviewed — wizard components already well-styled (covered by earlier mass fix)
- ✅ Visitor pass invite form improvements complete — all step components now consistent
- ✅ VisitorPassCard, VisitorPassDetailsModal, GeneratedPassView — already had `/60` border

## Pending Work (Updated)

### High Priority
- [ ] Profile screen deep improvements (avatar upload, edit form polish)
- [ ] Directory screen polish (resident list, search, unit cards)
- [ ] Admin billing dashboard (ledger, assessments)

### Medium Priority
- [ ] Community engagement (notices, polls, news)
- [ ] Complaint detail view improvements
- [ ] Notes / documents screens

### Low Priority
- [ ] iPad adaptive sidebar/nav rail
- [ ] Android Material 3 ripple effects (platform-specific layer)
- [ ] Dark mode palette review pass

### Testing
- [ ] Maestro iOS E2E tests — **blocked** on Xcode 26.3.1 / Maestro 2.13.0 SDK mismatch
  - Requires Maestro 2.13.1+ for iOS 26.3.x support
  - Android tests: runnable with JAVA_HOME set (see `NAHOM_MAESTRO_TEST_REPORT.md`)
