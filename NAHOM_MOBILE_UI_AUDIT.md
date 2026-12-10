# NAHOM Mobile UI Audit

**Captured:** 2026-12-08  
**Branch:** UI-update-Nahom-App  
**Purpose:** Pre-redesign snapshot — document the existing mobile frontend before modifications.

---

## 1. Tech Stack

| Layer | Library / Version |
|---|---|
| Framework | React Native + Expo (SDK 52) |
| Routing | Expo Router (file-based, groups: `(auth)`, `(resident)`, `(visitor)`) |
| Styling | NativeWind 4 (Tailwind CSS → RN StyleSheet) |
| Animations | React Native Reanimated 3 (spring, shared values) |
| Blur | expo-blur (BlurView for iOS translucent surfaces) |
| State | Redux Toolkit |
| Language | TypeScript throughout (a few `.jsx` in notices/polls/community-engagement) |
| Font | HankenGrotesk (400–800) |

---

## 2. Screen Inventory (76 screens)

### Auth (5)
- `(auth)/login.tsx` — phone + social auth entry
- `(auth)/otp.tsx` — OTP verification
- `(auth)/pending-invitations.tsx` — awaiting community invite
- `(auth)/no-community.tsx` — no community state
- `accept-invite.tsx`, `invite/[token].tsx`, `invite/app/[token].tsx`, `invite/app/index.tsx`, `invite/handoff/[handoffId].tsx` — deep-link invite flows

### Resident Core (5)
- `(resident)/dashboard.tsx` — main home screen
- `(resident)/all-features.tsx` — feature grid
- `(resident)/notifications.tsx`
- `(resident)/wallet.tsx`
- `(resident)/showcase.tsx`

### Account / Profile / Settings (3)
- `(resident)/account/index.tsx`
- `(resident)/profile/index.tsx`
- `(resident)/settings/index.tsx`, `settings/report-issue.tsx`

### Admin (12)
- `admin/billing/index.tsx`, `assessments.tsx`, `community-finance.tsx`, `community-finance-transactions.tsx`, `expenses/[id].tsx`, `expenses/index.tsx`, `expenses/pay-online.tsx`, `expenses/record.tsx`, `ledger.tsx`
- `admin/staff.tsx`, `staff/attendance.tsx`, `staff/directory.tsx`
- `admin/users.tsx`, `villas.tsx`, `role-builder.tsx`, `integrations.tsx`, `audit-logs.tsx`, `workspace-settings.tsx`, `invitations.tsx`

### Amenities (14)
- `amenities/dashboard.tsx`, `discover.tsx`, `detail/[id].tsx`, `booking/[id].tsx`, `calendar.tsx`, `my-bookings.tsx`, `reservations/[id].tsx`, `ledgers.tsx`, `maintenance.tsx`, `scanner.tsx`, `security-logs.tsx`, `settings.tsx`, `wallet.tsx`
- `amenities/admin-bookings.tsx`, `admin-calendar.tsx`, `admin-master.tsx`

### Billing (7)
- `billing/index.tsx`, `history.tsx`, `invoice/[id].tsx`, `ledger.tsx`, `my-dues.tsx`, `payment-result.tsx`, `wallet.tsx`

### Community Engagement (4)
- `community-engagement/index.tsx`, `create.jsx`, `edit.tsx`, `ledger.tsx`

### Complaints (8)
- `complaints/dashboard.tsx`, `index.tsx`, `assignee.tsx`, `issue-reports.tsx`, `manage.tsx`, `my-tickets.tsx`, `raise-ticket.tsx`, `staff.tsx`

### Directory (2)
- `directory/index.tsx`, `directory/conversation/[id].tsx`

### Expense Manager (7)
- `expense-manager/index.tsx`, `add-expense.tsx`, `add-income.tsx`, `budgets.tsx`, `categories.tsx`, `reports.tsx`, `transactions/[id].tsx`

### Notices (6)
- `notices/dashboard.jsx`, `index.jsx`, `active-board.jsx`, `create.jsx`, `manage.jsx`, `polls.jsx`, `[id].jsx`

### Polls (2)
- `polls/index.jsx`, `polls/[id].jsx`

### Staff (3)
- `staff/dashboard.tsx`, `my-staff.tsx`

### Visitor (17)
- `visitor/index.tsx`, `invite.tsx`, `history.tsx`, `cab-pass.tsx`, `delivery-pass.tsx`, `gate-console.tsx`, `kid-exit.tsx`, `resident-passes.tsx`, `staff-pass.tsx`, `walk-ins.tsx`, `admin-logs.tsx`
- `visitor/admin/index.tsx`, `analytics.tsx`, `blacklist.tsx`, `community-passes.tsx`, `create-pass.tsx`, `walk-in-console.tsx`

### Visitor Public (2)
- `(visitor)/index.tsx`, `(visitor)/scanner.tsx`

---

## 3. Navigation Architecture

### Bottom Navigation Bar (`BottomNavigationBar.tsx`, 522 lines)
- **5 tabs:** Home, View All, AI Assistant, Directory, Settings
- **Platform:** iOS uses `BlurView` (intensity 85), Android uses solid `#0F1623`
- **Animation:** `withSpring` indicator, `withTiming` icon scale/opacity
- **Scroll-aware:** hides on scroll-down via `BottomNavScrollContext`
- **Compact mode:** collapses to icon-only on scroll
- **RBAC-gated:** AI tab hidden if `canUseAiAssistant` returns false

### Mobile Header (`MobileHeader.tsx`, 438 lines)
- Community switcher, role switcher, villa switcher
- Notifications badge, theme toggle, profile avatar

### Screen Shell (`ScreenShell.tsx`)
- Navy header band + white content sheet with `SHEET_OVERLAP = 20`
- Handles safe area insets, scroll context, tablet layout

---

## 4. Design System (Pre-Redesign State)

### Color Tokens (tokens.ts vs global.css — inconsistency noted)

| Token | tokens.ts (JS) | global.css (CSS) | Brief Spec |
|---|---|---|---|
| background | `#FFF7F4` ivory ⚠️ | `0 0% 100%` = `#FFFFFF` ✓ | `#FFFFFF` |
| foreground | `#101D35` ✓ | `219 54% 14%` ✓ | `#172033` |
| primary | `#FF8A24` ✓ | `28 100% 57%` ✓ | `#FF8A24` |
| primaryStrong | `#FF7A3D` ✓ | `18 100% 62%` ✓ | `#FF7A3D` |
| navy | `#101D35` ✓ | `219 54% 14%` ✓ | `#101D35` |
| border | `#EFE3DC` warm ⚠️ | `22 38% 90%` = `#EFE3DC` | `#ECEFF3` cool |
| mutedForeground | `#586174` ⚠️ | `219 14% 40%` = `#586174` | `#7B8494` |
| secondary text | `#586174` | same | `#7B8494` |
| success | `#198754` | `152 69% 31%` | `#16A36A` |
| warning | `#B86A05` | `32 95% 37%` | `#E9A23B` |
| error/destructive | `#D92D20` | `4 74% 49%` | `#DC5555` |

**Action required (Phase 2):** align tokens.ts and global.css to brief's exact spec.

### Typography
- Font: HankenGrotesk (400/500/600/700/800)
- Scale: micro(10) → 4xl(34), custom mobile-optimized sizes in tailwind.config.js
- Named roles: display, title, heading, subheading, body, bodyMuted, label, caption, overline

### Spacing
- 4pt grid: xxs(2) → 5xl(48), screen gutter 16, section gap 24

### Border Radius
- sm(8) → 3xl(24), full(9999), base `--radius` = 16px

### Motion Tokens
- `pressScale: 0.97`, spring configs (responsive/snappy/bouncy), fade durations

### Elevation
- Level 0–4 platform-aware shadow system

---

## 5. Key Component Library

### Foundation
- `components/ui/button.tsx` — CVA-based, 15 variants, full accessibility
- `components/ui/text.tsx`, `card.tsx`, `input.tsx`, `modal.tsx`, `sheet.tsx`
- `components/ui/ScreenShell.tsx` — primary screen wrapper

### Navigation
- `BottomNavigationBar.tsx` — already Liquid Glass-capable (BlurView)
- `MobileHeader.tsx` — community/role/villa switchers built-in

### Dashboard
- `HeroBanner.tsx` — gradient hero with community stats
- `QuickActionsGrid.tsx` — 2×N feature action grid

### Feedback
- `AnimatedSplash.tsx` — 3-layer animated splash (logo + N + orb)
- `RealtimeNotificationToast.tsx`

### Auth
- `SocialAuthButton.tsx` — Google/Apple sign-in pills

---

## 6. Existing Issues Found

1. **Token inconsistency** — `tokens.ts` background is ivory `#FFF7F4` but CSS is white `#FFFFFF`
2. **Border color** — warm `#EFE3DC` doesn't match brief's cool `#ECEFF3`
3. **Secondary text** — `#586174` doesn't match brief's `#7B8494`
4. **Semantic colors** — success/warning/error values diverge from brief
5. **Some JSX files** (notices, polls) may have plain `StyleSheet` instead of NativeWind classes

---

## 7. What Must NOT Change

- All backend calls, API endpoints, authentication logic
- Redux state management and business logic
- RBAC/permissions logic (`isFeatureAllowedForUser`)
- Expo Router file structure and route names
- All screen props and data-fetching hooks
- Web application (`web/` directory)
