# NAHOM Mobile Design System — "Residence"

This is the permanent reference for the NAHOM mobile app's UI (`mobile/mobile-app`).
Every UI change, small or large, should start here. If a screen needs something this
document does not cover, add it to the system (token or shared component) first, then use it.

**Stack:** Expo / React Native, NativeWind (Tailwind classes), Reanimated, lucide icons, Hanken Grotesk.

---

## 1. Principles

1. **Calm, warm, architectural.** Ivory canvas, navy ink, one accent (brand orange). White space does the work that borders and boxes used to do.
2. **One accent, used sparingly.** Orange marks the primary action and the active state. It is not decoration. A screen has one primary button.
3. **Depth from soft shadow, not outlines.** Cards sit on the canvas with a hairline border and a navy-tinted shadow. Never put a bordered card inside a bordered card.
4. **Tokens, not values.** No hex colours, pixel font sizes, or one-off radii in screens. If a value is missing, add a token.
5. **Shared components, not hand-built controls.** Buttons, inputs, cards, badges, sheets, and states come from the component catalogue (section 7).
6. **Content and behaviour are not design.** Restyling never changes labels, data, navigation, permissions, validation, or API calls.

---

## 2. Where the system lives

| What | File | Used for |
| :--- | :--- | :--- |
| Colour variables (light + dark) | `mobile/mobile-app/global.css` | Source of truth for every colour class |
| Tailwind theme | `mobile/mobile-app/tailwind.config.js` | Maps variables to classes; type scale, radius, shadows, spacing, breakpoints |
| JS tokens | `mobile/mobile-app/lib/theme/tokens.ts` | Same palette as hex (for icon `color`, SVG), plus spacing, radius, sizes, motion, breakpoints |
| Theme hook | `lib/theme/useTheme.ts` | `const { colors, isDark } = useTheme()` |
| Responsive hook | `lib/theme/responsive.ts` | `useResponsive()` — size class, columns, gutters, max widths |
| Motion | `lib/theme/motion.tsx` | `PressableScale`, `EnterView`, `enter.*`, `usePressScale`, `timing()` |
| Class merge | `lib/utils.ts` (`cn`) | Registers custom tokens with tailwind-merge |
| Component layer | `components/ds/index.tsx` | Named design-system components |

Import everything theme-related from `@/lib/theme`, and components from `@/components/ds` (or their canonical paths).

---

## 3. Colour

### 3.1 Brand

| Name | Hex | Role |
| :--- | :--- | :--- |
| Brand orange | `#FF8A24` | Primary fills, active states, key icons |
| Orange strong | `#FF7A3D` | Pressed state, gradient partner |
| Navy | `#101D35` | Text, hero surfaces, label on orange |
| Navy soft | `#172B4D` | Secondary text on tints, accents |
| Ivory | `#FFF7F4` | Light canvas |
| Night | `#0F172A` | Dark canvas |

### 3.2 Semantic tokens (use these classes)

| Class root | Light | Dark | Use |
| :--- | :--- | :--- | :--- |
| `background` | `#FFF7F4` | `#0F172A` | Screen canvas |
| `foreground` | `#101D35` | `#F1F5F9` | Primary text |
| `card` | `#FFFFFF` | `#182135` | Cards, inputs, list rows |
| `popover` | `#FFFFFF` | `#1D273E` | Sheets, menus, dialogs |
| `sunken` | `#FBF0EB` | `#0D1321` | Wells, tracks |
| `primary` | `#FF8A24` | `#FF9533` | Primary fills, icons, tints (`bg-primary/10`) |
| `primary-foreground` | `#101D35` | `#101D35` | Text/icons **on** a primary fill |
| `primary-ink` | `#B0510A` | `#FFAD5C` | Orange **text** and links |
| `navy` / `navy-foreground` | `#101D35` / white | `#19233E` / white | Hero and brand surfaces |
| `secondary` / `secondary-foreground` | `#FFEFE6` / `#172B4D` | `#212C45` / `#E2E8F0` | Warm tinted surfaces, secondary buttons |
| `muted` / `muted-foreground` | `#F6EEEA` / `#586174` | `#212C45` / `#A0ABBC` | Quiet surfaces / secondary text |
| `border` | `#EFE3DC` | `#2A3651` | Hairlines, dividers |
| `input` | `#E6DAD1` | `#374462` | Control outlines |
| `destructive` | `#D92D20` | `#EF4444` | Destructive solid fills |
| `success` / `success-soft` | `#198754` / `#E4F6EB` | `#4FCB8D` / `#163B2A` | Positive text+icon / tint |
| `warning` / `warning-soft` | `#B86A05` / `#FFF3D1` | `#F9B43A` / `#412C10` | Caution |
| `info` / `info-soft` | `#1E5FB8` / `#E2EEFE` | `#63A4F8` / `#1A2D4D` | Informational |
| `danger` / `danger-soft` | `#D92D20` / `#FDECEA` | `#F87171` / `#431A1A` | Error text+icon / tint |

Rules:

- **Text on orange is navy** (`text-primary-foreground`), never white. White on `#FF8A24` is 2.3:1; navy is about 7:1.
- **Orange text uses `text-primary-ink`**, not `text-primary`. `text-primary` is for icons and large display accents only.
- **Status meaning uses the semantic pairs**: `bg-success-soft text-success`, `bg-warning-soft text-warning`, `bg-info-soft text-info`, `bg-danger-soft text-danger`. They flip in dark mode automatically, so no `dark:` variants are needed.
- Raw palette classes (`text-emerald-600`, `bg-amber-50`, `text-slate-500`, `bg-white`, `text-black`) and hex literals do not adapt to the theme. Replace them when you touch a file:

| Found | Replace with |
| :--- | :--- |
| `bg-white`, `#FFFFFF` surface | `bg-card` |
| `text-black`, `text-slate-900`, `text-gray-900`, `#0F172A` | `text-foreground` |
| `text-slate-500/600`, `text-gray-500/600`, `#64748B`, `#6B7280` | `text-muted-foreground` |
| `bg-slate-50/100`, `bg-gray-100` | `bg-muted` |
| `border-slate-200`, `border-gray-200`, `#E2E8F0` | `border-border` |
| `emerald`/`green` text or tint | `text-success` / `bg-success-soft` |
| `amber`/`yellow`/`orange-*` text or tint (meaning caution) | `text-warning` / `bg-warning-soft` |
| `rose`/`red` text or tint | `text-danger` / `bg-danger-soft` |
| `blue`/`sky`/`indigo` text or tint (meaning info) | `text-info` / `bg-info-soft` |
| `#FF7A1A`, `#FF7A3D`, `#EA580C`, `#FF5E00`, `#FF8C1A` | `primary` (class) or `colors.primary` (prop) |
| `color="#fff"` on a primary fill | `colors.onPrimary` |
| `#94A3B8`, `#9CA3AF` (placeholder, decorative icon) | `colors.subtle` |

Exceptions where literal colours are correct: third-party brand marks (Google logo), QR codes (must stay black on white), category/chart palettes that encode data, and content drawn over photos (white text on an image scrim).

### 3.3 Colour in props

```tsx
const { colors } = useTheme();
<Bell size={20} color={colors.mutedForeground} />
```

Prefer `<Icon as={Bell} className="text-muted-foreground" />` when a class works.

---

## 4. Typography

Font: **Hanken Grotesk** (400, 500, 600, 700, 800). Always render text with `Text` from `@/components/ui/text`.

| Class | Size / line | Role |
| :--- | :--- | :--- |
| `text-3xl font-extrabold tracking-tight` | 29 / 35 | Display: hero numbers, balances |
| `text-2xl font-bold tracking-tight` | 25 / 30 | Screen title (auth, large headers) |
| `text-xl font-bold tracking-tight` | 21.5 / 27 | Standard screen header title |
| `text-lg font-bold tracking-tight` | 19 / 25 | Section heading, card title |
| `text-base font-semibold` | 17 / 23 | Row title, emphasised body |
| `text-sm font-medium` | 15.5 / 21 | Body |
| `text-xs font-medium` | 13.5 / 18 | Secondary body, field labels (`font-semibold`) |
| `text-2xs font-medium` | 12 / 16 | Captions, timestamps |
| `text-caption` | 11.5 / 15 | Dense metadata |
| `text-micro font-bold uppercase tracking-widest` | 10 / 14 | Overlines only |

Rules:

- Use the scale classes. Avoid `text-[13px]`-style arbitrary sizes and inline `fontSize`.
- Nothing readable below `text-2xs` (12). `text-micro` is for short uppercase overlines and badges only.
- Secondary text is `text-muted-foreground`, not reduced opacity.
- Weights: 500 body, 600 labels and row titles, 700 headings and buttons, 800 display only.
- The app `Text` translates plain string children through the i18n layer. When a file that used React Native's `Text` moves to the app `Text`, pass `skipTranslate` so its wording does not change.
- The `Text` component respects the size you pass. (Historically a responsive default overrode it on phones 390pt and wider; that is fixed in `components/ui/text.tsx`.)

---

## 5. Spacing, radius, elevation, sizes

**Spacing** follows the 4pt grid (Tailwind scale). Named tokens:

| Token | Value | Class |
| :--- | :--- | :--- |
| Screen gutter | 16 (24 on tablets) | `px-screen` / `useResponsive().gutter` |
| Section gap | 24 | `gap-section` |
| Card padding | 16 | `p-4` |
| Related items | 8–12 | `gap-2` / `gap-3` |

**Radius** (base 16):

| Class | px | Use |
| :--- | :--- | :--- |
| `rounded-md` | 10 | Chips, small tags |
| `rounded-lg` | 12 | Small buttons, inner tiles, OTP cells |
| `rounded-xl` | 16 | Buttons, inputs, icon tiles |
| `rounded-2xl` | 20 | Cards, list rows |
| `rounded-3xl` | 24 | Sheets, dialogs, hero cards |
| `rounded-full` | — | Avatars, pills, circular icon buttons |

Do not use `rounded-[18px]`-style arbitrary radii.

**Elevation** (navy-tinted shadows):

| Class | Use |
| :--- | :--- |
| `shadow-xs` | Resting cards and rows |
| `shadow-sm` / `shadow-md` | Raised cards, sticky bars |
| `shadow-lg` / `shadow-xl` | Floating controls (FAB, bottom nav) |
| `shadow-2xl` | Dialogs and sheets |
| `shadow-cta` | Orange glow, primary hero CTA only |

A surface gets a hairline border **or** stronger shadow, plus `shadow-xs` at most with a border. In dark mode shadows are barely visible; the `card` vs `background` step provides separation.

**Sizes:**

| Token | Value | Class |
| :--- | :--- | :--- |
| Minimum touch target | 44 | `min-h-touch`, `h-touch w-touch` |
| Button (sm / default / lg) | 44 / 48 / 54 | via `Button size` |
| Input height | 52 | via `CustomInput` |
| Icons | 16 / 20 / 24 | `sizes.iconSm` / `icon` / `iconLg` |
| Bottom-nav clearance | 110 | `sizes.bottomNavClearance` |

---

## 6. Layout and responsiveness

Breakpoints (window width): `phone-xs` 340, `phone-sm` 360, `phone-md` 390, `phone-lg` 414, `tablet` 600, `tablet-lg` 900, `desktop` 1200. Usable as class prefixes (`tablet:px-6`) and through the hook:

```tsx
const r = useResponsive();
r.isTablet; r.isLandscape; r.isCompact; r.gutter;
r.columns({ phone: 2, tablet: 3, tabletLandscape: 4 });
r.select({ base: 12, tablet: 16 });
```

Rules:

- **Phones:** single column, 16pt gutter (12pt under 360pt wide).
- **Tablets:** never stretch a phone layout. Lists and dashboards go multi-column with `AdaptiveGrid`; forms and reading content are centred with `ResponsiveContainer size="form" | "reading"` (520 / 720 max).
- **Tablet landscape:** use the extra width for another column or a side-by-side layout (the sign-in screen places brand and form side by side).
- **Dialogs** are capped at 480 wide; **sheets** at 640 and centred on tablets.
- **Safe areas:** screens get insets from `ScreenShell`. Custom full-screen flows use `useSafeAreaInsets()`; never hardcode a status-bar or home-indicator height.
- **Keyboard:** forms scroll inside `ScreenShell scrollable` or `KeyboardAwareScrollView`; the focused field must stay visible above the keyboard.
- **Lists with a FAB or the bottom nav** end with `sizes.bottomNavClearance` of bottom padding.
- Long text never clips: use `numberOfLines` with `flex-1 min-w-0` on the text's container.

---

## 7. Component catalogue

Import from `@/components/ds`. Each name maps to exactly one implementation, so restyling it there restyles the whole app.

| Component | Implementation | Use |
| :--- | :--- | :--- |
| `PrimaryButton` | `components/ui/button.tsx` (variant `default`) | The main action. One per view. |
| `SecondaryButton` | same (`outline` default, or `secondary` / `ghost`) | Supporting actions |
| `Button` | same | All variants: `destructive`, `destructive-outline`, `success`, `edit`, `warning`, `info`, `link`… sizes `sm`, `default`, `lg`, `icon` |
| `ScreenShell` | `components/ui/ScreenShell.tsx` | Standard screen frame: navy header band (title, back, actions), content sheet with rounded top corners rising over it, loading/error, bottom nav |
| `AppHeader` | `components/ds/AppHeader.tsx` | Header for flows that hide the shell header |
| `AppCard` | `components/common/Card.tsx` | Content card (`default`, `elevated`, `outline`) |
| `ListCard` | `components/ui/ListCard.tsx` | List row with icon/avatar, title, subtitle, status |
| `StatCard` | `components/ui/KPICard.tsx` | Metric tile |
| `CustomInput` | `components/forms/TextInput.tsx` | Labelled text field with error/helper |
| `SearchBar` | `components/forms/SearchBar.tsx` | Search field |
| `CustomModal` | `components/common/Modal.tsx` | Centred dialog |
| `ConfirmationModal` | `components/ui/ConfirmationModal.tsx` | Confirm and destructive-confirm |
| `BottomSheet` | `components/ui/BottomSheet.tsx` | Sheet for pickers, filters, short forms |
| `EmptyState` | `components/feedback/EmptyState.tsx` | No-data state with optional action |
| `LoadingState` | `components/ds/LoadingState.tsx` | Skeleton rows or spinner |
| `ErrorState` | `components/ds/ErrorState.tsx` | `page` or `inline` error with retry |
| `StatusBadge` | `components/ui/StatusBadge.tsx` | Status pill (`success`, `warning`, `danger`, `info`, `neutral`, `critical`, `gold`) |
| `ResponsiveContainer` | `components/ds/ResponsiveContainer.tsx` | Gutter + max-width wrapper |
| `AdaptiveGrid` | `components/ds/AdaptiveGrid.tsx` | Grid that re-flows by device and orientation |
| `PressableScale`, `EnterView` | `lib/theme/motion.tsx` | Press feedback, entrance animation |
| `ActionGrid` | `components/ui/ActionGrid.tsx` | Titled panel of icon-circle shortcuts used on module dashboards |
| `QuickActionCard` | `components/dashboard/QuickActionCard.tsx` | Home-screen shortcut: icon circle with label |

`@/components/common/Button` is a re-export of `components/ui/button.tsx`; there is one button.

### Recipes

**Screen layout.** Every screen reads the same way: a navy header band, then an ivory sheet holding
a stack of white section panels. Group related content in one panel with its title inside it; do not
put bordered cards inside a panel.

**Section panel** (the default container)
```tsx
<View className="gap-3 rounded-3xl bg-card p-4 shadow-sm">
  <Text className="text-lg font-bold tracking-tight text-foreground">Quick Actions</Text>
  …
</View>
```

**Icon-circle shortcut** (grids of features and actions; no card around each item)
```tsx
<PressableScale scaleTo={0.9} onPress={…} accessibilityRole="button">
  <View className="items-center gap-2 py-1.5">
    <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
      <Icon as={Users} size={24} className="text-primary" />
    </View>
    <Text numberOfLines={2} className="text-center text-xs font-semibold leading-4 text-foreground">Visitors</Text>
  </View>
</PressableScale>
```
Lay these out with `AdaptiveGrid` (3 columns on compact phones, 4 on phones, 6 on tablets and in
landscape). A solid `bg-primary` circle marks at most one featured item per grid.

**Buttons and chips are pills.** Every `Button` size is `rounded-full`; chips and segmented controls
follow. Square corners are for panels and inputs only.

**Screen header.** `ScreenShell` draws the header in `bg-navy` with `text-navy-foreground`. Header
actions passed through `headerRight` sit in a white capsule, so any button variant stays legible.
The title wraps to two lines when an action is present. The header stays fixed while content scrolls.
`ScreenShell` sets light status-bar content only while its screen is focused; a screen that draws
its own dark header must do the same (`useIsFocused`) and never mount an unconditional `StatusBar`.

**Card** (a single standalone item, such as a list entry)
```tsx
<View className="rounded-2xl border border-border/60 bg-card p-4 shadow-xs">…</View>   // or <AppCard>
```

**Section header**
```tsx
<View className="mb-3 flex-row items-center justify-between">
  <Text className="text-lg font-bold tracking-tight text-foreground">Recent visitors</Text>
  <Button variant="link" size="sm" onPress={…}>View all</Button>
</View>
```

**Icon tile** (leading icon in rows and cards)
```tsx
<View className="h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
  <Icon as={Users} size={20} className="text-primary" />
</View>
```

**Tinted notice**
```tsx
<View className="flex-row items-center gap-2.5 rounded-xl border border-warning/20 bg-warning-soft p-3">
  <Icon as={AlertTriangle} size={16} className="text-warning" />
  <Text className="flex-1 text-xs font-medium text-foreground">…</Text>
</View>
```

**Field label + value row**
```tsx
<View className="flex-row items-center justify-between py-3">
  <Text className="text-xs font-medium text-muted-foreground">Flat</Text>
  <Text className="text-sm font-semibold text-foreground">A-204</Text>
</View>
```

**Divider:** `<View className="h-px bg-border" />`

**Chip / filter pill:** unselected `rounded-full border border-border bg-card px-3.5 min-h-[36px]` with `text-xs font-semibold text-foreground`; selected `bg-foreground border-foreground` with `text-background` (ink chip), keeping orange for the primary action.

**Custom pressable:** any hand-built touchable needs `accessibilityRole`, an `accessibilityLabel` if it has no text, a 44pt target (size or `hitSlop`), and visible press feedback (`active:opacity-80`, `active:bg-muted`, or `PressableScale`).

### States every data screen handles

| State | Component |
| :--- | :--- |
| Loading | `LoadingState` (skeleton preferred) or `ScreenShell loading` |
| Empty | `EmptyState` with a clear title and, where possible, an action |
| Error | `ErrorState` with `onRetry`, or `ScreenShell error` |
| Success feedback | Existing toast (`SuccessToast` / `burnt`) |

Do not use a bare `ActivityIndicator` for page or section loading.

---

## 8. Motion

All motion comes from `lib/theme/motion.tsx` and `tokens.motion`.

| Token | Value | Use |
| :--- | :--- | :--- |
| `instant` | 90ms | Press-in |
| `fast` | 160ms | Small state changes, fades |
| `base` | 240ms | Content transitions |
| `slow` | 360ms | Entrances, sheets |
| `stagger` | 45ms | Delay between sibling entrances |
| `pressScale` | 0.97 | Press feedback |

- **Entrance:** wrap sections in `<EnterView index={n}>`. Stagger at most the first eight items; never animate every row of a long list.
- **Presets:** `enter.rise(i)` (fade up; sections and sheets), `enter.pop(i)` (spring scale-in; icon circles and small tiles), `enter.drop(i)` (from above; headers), `enter.fade(i)`. Each returns `undefined` when Reanimated layout animations are unavailable, so components render unanimated in tests.
- **Launch:** `components/feedback/AnimatedSplash.tsx` draws the logo mark stroke by stroke, raises the wordmark letter by letter, then opens to the app with an iris reveal. It stays up for at least 1.15s and at most 2.4s, and cross-fades instead when Reduce Motion is on.
- **Home:** the banner carousel scales and fades neighbouring slides and moves its artwork in parallax; pager dots stretch for the active slide; the bottom navigation's active capsule springs between tabs.
- **Press:** buttons already scale. Use `PressableScale` for tappable cards and tiles.
- **Screen transitions:** `src/utils/screenTransitions.ts` presets, applied in stack layouts. Do not define per-screen transitions.
- **Sheets and modals:** use the shared `BottomSheet` / `CustomModal` so presentation is consistent.
- **Loading:** `Skeleton` shimmer and `AppLoader`.
- **Reduce Motion:** the presets honour the system setting (`ReduceMotion.System`, `useReducedMotion`). Any new looping or decorative animation must check `useReducedMotion()` and stop when it is on.
- Animate `transform` and `opacity` only. No layout-property animation in lists.

---

## 9. Accessibility

- Touch targets at least 44×44pt.
- Body text contrast at least 4.5:1; large text and icons at least 3:1. The token pairs in section 3 meet this; arbitrary colours usually do not.
- Every icon-only control has an `accessibilityLabel`. Buttons have `accessibilityRole="button"`; headings `accessibilityRole="header"`; errors `accessibilityRole="alert"`.
- Colour is never the only signal: status has a label, errors have text.
- Validation messages appear next to the field, in `text-danger`, in plain language.
- Text scales with system font size up to 1.35× (`Text` handles this). Do not fix the height of containers that hold text.

---

## 10. Light and dark themes

Dark mode is driven by NativeWind's colour scheme and the `.dark:root` variables in `global.css`. A screen supports dark mode automatically when it uses token classes. Avoid `dark:` variants for colour; they are only needed for the rare non-token case. The user's preference is stored under `theme_preference` and restored in `app/_layout.tsx`.

---

## 11. Changing the design later

| Request | Change |
| :--- | :--- |
| "Change the primary colour" | `--primary`, `--primary-strong`, `--primary-ink`, `--ring` in `global.css` (light and dark blocks), then the matching `primary*` values in `lib/theme/tokens.ts` |
| "Change the app background" | `--background` in `global.css` + `background` in `tokens.ts`. The canvas wash is in `components/ui/AppBackground.tsx` |
| "Change all primary buttons" | The `default` variant (and `buttonTextVariants.default`) in `components/ui/button.tsx` |
| "Make buttons taller / rounder" | `size` variants in `components/ui/button.tsx`; control heights in `tailwind.config.js` → `spacing.control*` |
| "Change card style" | `components/common/Card.tsx` and the base classes in `components/ui/ListCard.tsx` |
| "Rounder / squarer corners everywhere" | `--radius` in `global.css` (the whole `rounded-*` scale derives from it) + `radius` in `tokens.ts` |
| "Softer / stronger shadows" | `boxShadow` in `tailwind.config.js` + `elevation` in `tokens.ts` |
| "Change the font" | Load it in `app/_layout.tsx`, update `fontFamily` in `tailwind.config.js` and `tokens.ts` |
| "Bigger / smaller text" | `fontSize` in `tailwind.config.js` + `tokens.ts` |
| "Change input style" | `components/forms/TextInput.tsx` (and `components/ui/input.tsx`) |
| "Change status colours" | `--success/--warning/--info/--danger` (+ `-soft`) in `global.css`; badge colours in `components/ui/StatusBadge.tsx` |
| "Change the header" | Header block in `components/ui/ScreenShell.tsx` and `components/ds/AppHeader.tsx` |
| "Change bottom navigation" | `components/navigation/BottomNavigationBar.tsx` |
| "Faster / slower animations" | `motion` in `lib/theme/tokens.ts` |
| "Tablet layout rules" | `lib/theme/responsive.ts`, `contentWidth` in `tokens.ts` |

After changing tokens in `tailwind.config.js` or `global.css`, restart Metro with a clean cache (`npm start`, which passes `-c`). Token-contract snapshots live in `components/__tests__/designSystemTokens.test.tsx`; read the diff, then update with `npm test -- -u`.

### Checklist for any new or changed screen

- [ ] Wrapped in `ScreenShell` (or uses `AppHeader` for a custom flow)
- [ ] Only token classes: no hex, no raw palette classes, no arbitrary font sizes or radii
- [ ] Buttons, inputs, cards, badges, sheets from the catalogue
- [ ] Loading, empty, and error states present
- [ ] Works at 340pt width, on a large phone, and on a tablet in both orientations
- [ ] Works in dark mode
- [ ] Touch targets at least 44pt; icon-only controls labelled
- [ ] No change to labels, data, navigation, permissions, validation, or API calls
