# NAHOM Mobile Design System

**Version:** 2.0  
**Updated:** 2026-12-08  
**Branch:** UI-update-Nahom-App

---

## 1. Brand Identity

NAHOM is a **premium gated community management platform**. The design language is:
- **Minimal and modern** — white space, clean typography, restraint
- **Premium but warm** — orange brand warmth without looking like a gaming app
- **Native-first** — iOS Liquid Glass, Android Material 3, iPad adaptive sidebar
- **Accessible** — 4.5:1 contrast minimums, reduced-motion support, 44pt touch targets

---

## 2. Color System

### Brand Constants (never change with theme)

| Token | Hex | Usage |
|---|---|---|
| `brand.orange` | `#FF8A24` | Primary CTA fills, active icons |
| `brand.orangeStrong` | `#FF7A3D` | Gradient partner, pressed state |
| `brand.navy` | `#101D35` | Hero surfaces, screen headers |
| `brand.navySoft` | `#172B4D` | Secondary navy surfaces |
| `brand.ivory` | `#FFF7F4` | Secondary background, sunken surfaces |
| `brand.white` | `#FFFFFF` | Primary canvas background |

### Light Mode Palette (`palette.light` in tokens.ts, `:root` in global.css)

| Token | Value | CSS Variable | Usage |
|---|---|---|---|
| `background` | `#FFFFFF` | `--background: 0 0% 100%` | App canvas |
| `foreground` | `#172033` | `--foreground: 220 32% 15%` | Primary text |
| `card` | `#FFFFFF` | `--card: 0 0% 100%` | Card/surface fill |
| `sunken` | `#FFF7F4` | `--surface-sunken` | Input fills, wells |
| `primary` | `#FF8A24` | `--primary: 28 100% 57%` | Brand orange |
| `primaryStrong` | `#FF7A3D` | `--primary-strong` | Gradient/pressed |
| `primaryInk` | `#B0510A` | `--primary-ink` | Orange text on light |
| `navy` | `#101D35` | `--navy: 219 54% 14%` | Hero header surfaces |
| `navySoft` | `#172B4D` | `--navy-soft` | Secondary navy |
| `secondary` | `#FFF7F4` | `--secondary: 20 100% 97%` | Secondary bg |
| `muted` | `#F5F7FA` | `--muted: 220 20% 96%` | Muted surfaces |
| `mutedForeground` | `#7B8494` | `--muted-foreground: 218 10% 55%` | Secondary text |
| `border` | `#ECEFF3` | `--border: 216 20% 93%` | Hairlines |
| `input` | `#DDE2EA` | `--input: 216 18% 87%` | Control outlines |
| `success` | `#16A36A` | `--success: 155 73% 36%` | Success state |
| `warning` | `#E9A23B` | `--warning: 36 78% 56%` | Warning state |
| `destructive/danger` | `#DC5555` | `--destructive: 0 65% 58%` | Error/danger |

### Dark Mode Palette (`palette.dark` in tokens.ts, `.dark:root` in global.css)
Existing dark palette is preserved; adjust if needed as a follow-up.

---

## 3. Typography

**Font family:** HankenGrotesk (400–800), `font-sans` class

### Named Roles (use `typography.*` from tokens.ts or the equivalent classes)

| Role | Class | Use for |
|---|---|---|
| display | `text-3xl font-extrabold tracking-tight` | Hero titles, splash |
| title | `text-2xl font-bold tracking-tight` | Screen titles |
| heading | `text-lg font-bold tracking-tight` | Section headers |
| subheading | `text-base font-semibold` | Subsection labels |
| body | `text-sm font-medium` | Main content |
| bodyMuted | `text-sm font-medium text-muted-foreground` | Supporting text |
| label | `text-xs font-semibold` | Form labels, chips |
| caption | `text-2xs font-medium text-muted-foreground` | Timestamps, metadata |
| overline | `text-micro font-bold uppercase tracking-widest` | Category tags |

### Type Scale

| Name | Size | Line Height |
|---|---|---|
| micro | 10px | 14px |
| caption | 11.5px | 15px |
| 2xs | 12px | 16px |
| xs | 13.5px | 18px |
| sm | 15.5px | 21px |
| base | 17px | 23px |
| lg | 19px | 25px |
| xl | 21.5px | 27px |
| 2xl | 25px | 30px |
| 3xl | 29px | 35px |
| 4xl | 34px | 40px |

---

## 4. Spacing & Layout

**Grid:** 4pt base grid  
**Screen gutter:** 16px (`px-screen`)  
**Section gap:** 24px (`gap-section`)  
**Tablet max content width:** 768px

| Token | Value | Tailwind class |
|---|---|---|
| xs | 4px | `p-1` |
| sm | 8px | `p-2` |
| md | 12px | `p-3` |
| lg | 16px | `p-4` |
| xl | 20px | `p-5` |
| 2xl | 24px | `p-6` |
| 3xl | 32px | `p-8` |

---

## 5. Border Radius

| Token | Value | Use |
|---|---|---|
| sm | 8px | Badges, chips, small elements |
| md | 10px | Inputs, small cards |
| lg | 12px | Medium cards, modals |
| xl | 16px | Standard cards, bottom sheets |
| 2xl | 20px | Feature tiles, large cards |
| 3xl | 24px | Hero banners, full-width cards |
| full | 9999 | Pills, circles |

---

## 6. Motion & Animation

**All animations must respect `useReducedMotion()`.**

### Spring Configurations (`motion.spring.*`)

| Config | Use |
|---|---|
| `responsive` | Standard navigation transitions |
| `snappy` | Tab indicator, quick feedback |
| `bouncy` | Delight moments (icons, success) |

### Duration Tokens

| Token | Value | Use |
|---|---|---|
| `instant` | 80ms | Micro-interactions |
| `fast` | 160ms | Hover/press feedback |
| `normal` | 300ms | Standard transitions |
| `slow` | 480ms | Page entrances |

### Press Scale
`motion.pressScale = 0.97` — applied via `PressableScale` or `PRESSED_STYLE`

---

## 7. Navigation Architecture

### Bottom Navigation Bar (iOS Liquid Glass)
- **Platform:** iOS uses `BlurView` (intensity 92, tint `extraLight`), Android uses solid fill
- **Background:** `rgba(255, 255, 255, 0.82)` light / `rgba(18, 30, 54, 0.88)` dark
- **Border:** `rgba(236, 239, 243, 0.9)` light — cool, not warm
- **Indicator:** Orange pill `rgba(255, 138, 36, 0.14)` light
- **Height:** 56pt
- **5 tabs:** Home, View All, AI Assistant, Directory, Settings
- **Scroll-aware:** hides on scroll-down, restores on scroll-up

### Mobile Header
- Transparent over dashboard scrollable content
- Navy solid background for `ScreenShell`-wrapped sub-screens
- Community / role / villa switchers

### ScreenShell Pattern
- Navy header band + white content sheet rising with `borderTopLeftRadius: 24, borderTopRightRadius: 24`
- `SHEET_OVERLAP = 20` — the sheet overlaps the band by 20pt
- Status bar: `light` on navy header, `dark` on light header

---

## 8. Component Library

### Button
File: `components/ui/button.tsx`  
Variants: `default/primary/navy`, `secondary`, `outline`, `ghost`, `link`, `destructive`, and tinted semantic variants  
Key rule: Always `rounded-full`, minimum `44pt` touch target

### Cards
- Use `bg-card border border-border/60` for standard cards
- Use `bg-primary/10` or `bg-success-soft` for feature category tints
- Large radius: `rounded-3xl` for hero cards, `rounded-2xl` for feature tiles

### Quick Action Cards (compact grid)
- Background: `bg-card border border-border/60` — white card with cool border
- Icon circle: `bg-primary/10 rounded-2xl` for standard, `bg-primary` for featured
- Label: `text-2xs font-semibold`

### Quick Action Cards (large 2-up tiles)
- Background tint passed from parent: `bg-primary/10` or `bg-success-soft`
- Border: `border-border/40`
- Icon circle: `bg-card/90 rounded-2xl`
- Label: left-aligned, `text-base font-bold`

### Feature Action Tiles (all-features grid)
- `PremiumIconTile`: glossy gradient tile with per-feature color, top highlight ellipse
- `ActionTile`: standard tile with customizable icon background and label

---

## 9. Screen Patterns

### Standard Screen (ScreenShell)
```
<StatusBar style="light" />
Navy header band (safe area + padding)
  → Back button | Icon | Title | HeaderRight
White content sheet (rounded-t-3xl, overlaps band by 20pt)
  → AppBackground (subtle warm wash)
  → Content
  → BottomNavigationBar (absolute, floating)
```

### Dashboard Screen (custom, no ScreenShell)
```
<StatusBar style="dark" />
DashboardBackground (subtle warm wash at top)
MobileHeader (transparent, slides away on scroll)
ScrollView
  → RoleBasedGreeting
  → HeroBanner (parallax carousel)
  → QuickActionsGrid (2 large + N compact)
BottomNavigationBar
```

### Full-screen flow (custom header, no nav)
Used for: auth, booking, scanner, wizard flows  
No `BottomNavigationBar`, custom back button

---

## 10. Splash Screen

File: `components/feedback/AnimatedSplash.tsx`  
- Navy (`#101D35`) background
- 3-layer animated entrance: logo + N glyph + orange orb
- Sequence: logo rises → N emerges → orb pulses → fade out
- Reduced motion: immediate static reveal

---

## 11. Dark Mode

All colors use CSS variables that flip in `.dark:root`.  
Icon colors use `colors.*` from `useTheme()` — never hardcoded.  
BlurView tint: `'dark'` in dark mode.  
Status bar: `'light'` on dark nav surfaces.

---

## 12. Accessibility

- **Touch targets:** minimum 44×44pt (enforced via `min-h-touch min-w-touch`)
- **Contrast:** ≥4.5:1 for body text, ≥3:1 for large text
- **Reduced motion:** all animations wrapped in `useReducedMotion()` check
- **Screen reader:** `accessibilityRole`, `accessibilityLabel`, `accessibilityState` on interactive elements
- **Focus traps:** modals and sheets trap focus correctly

---

## 13. Changing the Theme

To restyle the app:
1. Edit hex values in `lib/theme/tokens.ts` → `palette.light` / `palette.dark`
2. Mirror changes in `global.css` → `:root` / `.dark:root` as HSL triplets
3. The `brand.*` constants are for hardcoded use where CSS variables can't reach (e.g. splash, some SVGs)

---

## 14. File Locations

| Concern | Location |
|---|---|
| Design tokens (JS) | `lib/theme/tokens.ts` |
| Design tokens (CSS) | `global.css` |
| Tailwind config | `tailwind.config.js` |
| Theme hook | `lib/theme/useTheme.ts` |
| Motion utilities | `lib/theme/motion.ts` |
| Responsive utilities | `lib/theme/responsive.ts` |
| Bottom nav | `components/navigation/BottomNavigationBar.tsx` |
| Mobile header | `components/navigation/MobileHeader.tsx` |
| Screen shell | `components/ui/ScreenShell.tsx` |
| App background | `components/ui/AppBackground.tsx` |
| Dashboard background | `components/dashboard/DashboardBackground.tsx` |
| Button | `components/ui/button.tsx` |
| Quick action card | `components/dashboard/QuickActionCard.tsx` |
| Hero banner | `components/dashboard/HeroBanner.tsx` |
| Splash | `components/feedback/AnimatedSplash.tsx` |
