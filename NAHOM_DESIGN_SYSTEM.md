# NAHOM Unified Mobile Design System Specification

**Brand Identity:** NAHOM (Nexus Around Home)  
**Theme Principle:** Premium, Modern, Clean, and Luxurious Residential SaaS  
**Reference Tokens:** NativeWind v4 / Tailwind CSS, Apple HIG, Material Design 3  

---

## 1. Core Brand Color Palette & Semantic Tokens

### 1.1 Brand Palette
- **Primary Brand Orange:** `#FF8A24` (`hsl(28, 100%, 57%)`) – High energy, modern, used for primary CTAs, key accent badges, and active tab highlights.
- **Brand Navy (Surface & Deep Contrast):** `#101D35` (`hsl(218, 54%, 14%)`) – Deep obsidian navy, used for hero cards, top executive navigation bars, and dark theme background foundations.
- **Pure Canvas White:** `#FFFFFF` (`hsl(0, 0%, 100%)`) – Pristine surface canvas for cards, sheets, and popovers in light mode.

### 1.2 Unified Color Tokens (Light & Dark Mode)

| Semantic Token | Light Mode Value | Dark Mode Value | Intended Usage |
| :--- | :--- | :--- | :--- |
| `background` | `#F8FAFC` (`hsl(210 40% 98%)`) | `#0B132B` (`hsl(222 59% 10%)`) | Primary app screen background canvas |
| `foreground` | `#0F172A` (`hsl(222 47% 11%)`) | `#F8FAFC` (`hsl(210 40% 98%)`) | Primary body and header typography |
| `card` | `#FFFFFF` (`hsl(0 0% 100%)`) | `#141E38` (`hsl(222 47% 15%)`) | Elevated surface for cards and widgets |
| `card-foreground` | `#0F172A` (`hsl(222 47% 11%)`) | `#F8FAFC` (`hsl(210 40% 98%)`) | Text inside cards |
| `primary` | `#FF8A24` (`hsl(28 100% 57%)`) | `#FF9A43` (`hsl(28 100% 63%)`) | Main interactive buttons, active toggles |
| `primary-foreground`| `#FFFFFF` (`hsl(0 0% 100%)`) | `#0B132B` (`hsl(222 59% 10%)`) | Text and icons on primary buttons |
| `secondary` | `#F1F5F9` (`hsl(210 40% 96%)`) | `#1C294B` (`hsl(222 45% 20%)`) | Secondary buttons, subtle pill tags |
| `secondary-foreground`| `#1E293B` (`hsl(222 47% 17%)`) | `#E2E8F0` (`hsl(214 32% 91%)`) | Text on secondary surfaces |
| `muted` | `#F1F5F9` (`hsl(210 40% 96%)`) | `#1C294B` (`hsl(222 45% 20%)`) | Disabled controls, inactive tab backgrounds |
| `muted-foreground` | `#64748B` (`hsl(215 16% 47%)`) | `#94A3B8` (`hsl(218 17% 65%)`) | Subtitles, helper text, timestamps |
| `border` | `#E2E8F0` (`hsl(214 32% 91%)`) | `#24335C` (`hsl(222 43% 25%)`) | Card borders, dividers, input borders |
| `destructive` | `#EF4444` (`hsl(0 84% 60%)`) | `#F87171` (`hsl(0 91% 71%)`) | Delete actions, emergency SOS, error text |

### 1.3 Status & Domain Accent Tokens

| Domain / Status | Light Accent | Dark Accent | Background Tint (Light / Dark) |
| :--- | :--- | :--- | :--- |
| **Success** | `#16A34A` | `#22C55E` | `#DCFCE7` / `#052E16` |
| **Warning** | `#D97706` | `#F59E0B` | `#FEF3C7` / `#451A03` |
| **Danger / Critical** | `#DC2626` | `#EF4444` | `#FEE2E2` / `#450A0A` |
| **Information** | `#2563EB` | `#3B82F6` | `#DBEAFE` / `#172554` |
| **Visitor Domain** | `#2563EB` | `#3B82F6` | `#EFF6FF` / `#1E293B` |
| **Amenities Domain**| `#16A34A` | `#22C55E` | `#F0FDF4` / `#142921` |
| **Billing Domain** | `#FF8A24` | `#FF9A43` | `#FFF7ED` / `#362112` |
| **Community Domain**| `#7C3AED` | `#A855F7` | `#FAF5FF` / `#281A3F` |

---

## 2. Typography Hierarchy & Font Rules

**Font Family:** Plus Jakarta Sans (Primary) + Hanken Grotesk (Display Headers)

| Style Name | Font Size | Line Height | Font Weight | Letter Spacing | Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display 1** | 32pt | 38pt | Bold (700) | -0.5px | Hero greeting, balance display |
| **Title 1** | 24pt | 30pt | Bold (700) | -0.3px | Screen header titles |
| **Title 2** | 20pt | 26pt | SemiBold (600) | -0.2px | Card titles, section headers |
| **Headline** | 17pt | 22pt | SemiBold (600) | 0px | Form field headers, list item titles |
| **Body Large** | 16pt | 24pt | Regular (400) | 0px | Notice descriptions, long body text |
| **Body Regular** | 14pt | 20pt | Regular (400) | 0px | Standard list item text, form inputs |
| **Callout** | 13pt | 18pt | Medium (500) | +0.1px | Status badges, category chips |
| **Footnote** | 12pt | 16pt | Regular (400) | +0.2px | Timestamps, secondary metadata |
| **Caption** | 11pt | 14pt | Medium (500) | +0.3px | Tab bar labels, small numeric badges |

---

## 3. Spacing Scale & Layout Geometry

All spacing must follow an 8-point base grid (with 4-point micro-increments).

| Token | Dimension | Applied Class (NativeWind) | Recommended Use |
| :--- | :--- | :--- | :--- |
| `space-1` | 4pt | `p-1`, `gap-1`, `m-1` | Micro-spacing between icon and small label |
| `space-2` | 8pt | `p-2`, `gap-2`, `m-2` | Spacing inside chips, status pill padding |
| `space-3` | 12pt | `p-3`, `gap-3`, `m-3` | Spacing between form fields, list card padding |
| `space-4` | 16pt | `p-4`, `gap-4`, `m-4` | Standard screen horizontal padding, card content |
| `space-5` | 20pt | `p-5`, `gap-5`, `m-5` | Hero card padding, modal body inset |
| `space-6` | 24pt | `p-6`, `gap-6`, `m-6` | Section gap, bottom sheet padding |
| `space-8` | 32pt | `p-8`, `gap-8`, `m-8` | Top header clearance, empty state vertical space |
| `space-12`| 48pt | `pb-12` | Bottom safe clearance for static footers |
| `space-28`| 112pt | `pb-28` | **Mandatory** bottom inset on screens with `<FAB>` |

---

## 4. Radii, Borders & Elevation (Shadows)

### 4.1 Corner Radii
- **`rounded-sm` (6px):** Small badges, micro tags, checkboxes
- **`rounded-md` (10px):** Filter chips, secondary buttons
- **`rounded-lg` (14px):** Form input fields, dropdown triggers
- **`rounded-xl` (16px):** Primary interactive buttons, standard list cards
- **`rounded-2xl` (20px):** Hero cards, elevated dashboard widgets
- **`rounded-3xl` (28px):** Bottom sheet top corners, modal containers
- **`rounded-full` (9999px):** Circular icon buttons, avatar frames

### 4.2 Crisp Borders
- Every card and input must maintain a crisp 1px border (`border border-border`) to ensure visual separation in both light and dark themes.

### 4.3 Shadows & Elevation
- **Card Shadow (Light Mode):** `shadow-sm` or `shadow-[0_2px_8px_rgba(16,29,53,0.06)]`
- **Elevated / Modal Shadow:** `shadow-xl` or `shadow-[0_8px_24px_rgba(16,29,53,0.12)]`
- **Dark Mode Elevation:** Suppress heavy drop shadows; rely on luminous surface differentiation (`bg-card` vs `bg-background`) with crisp borders.

---

## 5. Reusable Component Standards

### 5.1 Interactive Buttons (`components/common/Button.tsx`)
- **Large CTA:** Height `52px`, `rounded-xl`, font `Headline (17pt SemiBold)`.
- **Medium Standard:** Height `46px`, `rounded-xl`, font `Body Regular (14pt SemiBold)`.
- **Small Action:** Height `36px`, `rounded-md`, font `Callout (13pt Medium)`.
- **Icon Button:** Standard minimum hit target `44x44pt` (`p-2.5`).
- **Touch Feedback:** Active opacity `0.7` or animated spring scale `0.98`.

### 5.2 Form Inputs (`components/forms/TextInput.tsx`)
- Height: `50px`
- Corner Radius: `14px` (`rounded-lg`)
- Background: `bg-card`
- Border: `1px solid border-border`, focused state: `1.5px solid #FF8A24`
- Clear Button: Built-in right accessory clear button when text is populated
- Error Message: Red caption (`text-destructive text-xs mt-1`) with exclamation icon

### 5.3 Floating Action Bar (`components/ui/ActionBar.tsx`)
- Position: Sticky bottom with `SafeAreaView` bottom padding
- Background: Frosted glass blur (`expo-blur` / `bg-card/90`) with top border `border-t border-border`
- Layout: Up to 2 action buttons side-by-side (Secondary Cancel + Primary Confirm)

---

## 6. Accessibility & Localization Guidelines

1. **Touch Target Size:** No interactive element may be smaller than 44x44pt (iOS) / 48x48dp (Android).
2. **Screen Reader Support:** Every custom interactive wrapper must supply `accessibilityRole` and meaningful `accessibilityLabel`.
3. **RTL Directional Spacing:** Never use `mr-`, `ml-`, `pr-`, `pl-`. Always use `me-`, `ms-`, `pe-`, `ps-`.
4. **Color Contrast:** All text tokens against their respective backgrounds must achieve a contrast ratio of at least 4.5:1 (WCAG AA).
