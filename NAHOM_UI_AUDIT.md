# NAHOM Mobile — UI/UX Audit

Audit of the mobile app in `mobile/mobile-app` as it stood at commit `3fdfb719`, before the
"Residence" redesign. It records what was found, why it mattered, and the plan that the redesign
followed. The design rules that came out of it live in `NAHOM_DESIGN_SYSTEM.md`; what was actually
changed and tested is in `NAHOM_UI_IMPLEMENTATION_REPORT.md`.

All counts below were measured with `git grep` against that commit, over `app/`, `components/`
and `src/` (tests excluded where noted).

---

## 1. Scope and stack

| Item | Value |
| --- | --- |
| Framework | Expo SDK 58, React Native 0.88, expo-router, run in Expo Go |
| Styling | NativeWind v4 on Tailwind 3; colours as CSS variables in `global.css` |
| UI libraries | class-variance-authority, tailwind-merge, Reanimated 4, react-native-svg, lucide-react-native, @gorhom/bottom-sheet |
| State and forms | Redux Toolkit, react-hook-form, yup (none of this was in scope to change) |
| Route files | 123 under `app/` |
| Shared components | 164 under `components/` (13 folders) |
| Feature modules | 27 under `src/features/`, about 400 component and screen files |
| Source files with UI | 691 `.tsx`/`.jsx` |
| Test files | 151 |

### Routes by area

| Area | Path | Route files |
| --- | --- | --- |
| Sign-in and onboarding | `app/(auth)`, `app/invite*`, `app/accept-invite.tsx` | 15 |
| Home, notifications, shell | `app/(resident)` root | 7 |
| Visitors and gate | `app/(resident)/visitor`, `visitor/admin`, `app/(visitor)` | 21 |
| Amenities | `app/(resident)/amenities/**` | 18 |
| Complaints | `app/(resident)/complaints` | 9 |
| Billing (resident) | `app/(resident)/billing/**` | 8 |
| Billing and staff (admin) | `app/(resident)/admin/**` | 21 |
| Expense manager | `app/(resident)/expense-manager/**` | 9 |
| Community (notices, polls, engagement, directory, notes) | several | 8 |
| Staff | `app/(resident)/staff` | 3 |
| Profile, account, settings | several | 4 |

### Shared component folders

`ui` (33), `common` (26), `settings` (15), `forms` (13), `feedback` (11), `navigation` (10),
`auth` (9), `layout` (9), `hardware` (9), `dashboard` (9), `data` (9), `analytics` (5).

---

## 2. Summary of findings

The app is functionally rich and already had the right foundations: a token file, a class-based
styling layer, a component catalogue. The problem was drift. Most screens had stopped using those
foundations, so the product looked like several apps stitched together.

| # | Finding | Measure at baseline | Severity |
| --- | --- | --- | --- |
| 1 | Text sizes written in code did not render on most phones | every `Text` on phones 390pt and wider | Critical |
| 2 | Custom text-size classes were silently dropped when merged | `text-micro`, `text-caption`, `text-2xs` | Critical |
| 3 | Hardcoded hex colours | 1,309 literals in 219 files | High |
| 4 | Raw Tailwind palette classes instead of tokens | 234 files | High |
| 5 | Arbitrary pixel font sizes | 260 files; 831 uses below 12px | High |
| 6 | Brand palette did not match the brand | primary was `#FF7A3D`, several modules still on an old navy theme | High |
| 7 | Two parallel Button implementations | `components/common/Button` and `components/ui/button` | High |
| 8 | Hand-built pressables instead of shared buttons | `TouchableOpacity` in 207 files | Medium |
| 9 | Dark mode maintained by hand | 773 `dark:` variants, many screens with none | Medium |
| 10 | Little tablet adaptation | `useWindowDimensions` in 23 files; most screens stretch | Medium |
| 11 | Low-contrast text on orange | white on `#FF8A24` is about 2.3:1 | Medium |
| 12 | Cards nested in cards, heavy borders, decorative gradients | widespread | Medium |
| 13 | Inconsistent motion, not all honouring Reduce Motion | per-screen ad hoc animation | Low |

---

## 3. Findings in detail

### 3.1 Typography did not render as written (critical)

Two defects in shared code meant the type hierarchy designers and developers wrote was not the one
users saw.

1. **`components/ui/text.tsx`** applied `phone-md:text-base` in its base style. On any phone 390pt
   wide or more (most current iPhones and Android devices) that responsive class outranked the size
   passed by the caller. A caption written as `text-xs` rendered at about 17px, the same as body
   text and many headings. Screens looked flat and crowded, and text clipped in tight layouts.
2. **`lib/utils.ts`** used the stock `tailwind-merge`, which does not know the app's custom sizes
   (`text-micro`, `text-caption`, `text-2xs`). When one of those appeared next to a colour class
   such as `text-muted-foreground`, the merge treated both as the same kind of class and dropped
   the size.

Because of these two, the 831 uses of 8 to 11px text were largely masked on big phones and painfully
small on small ones. Fixing the defects made every written size real, which is why the redesign
also had to raise the sub-12px sizes.

### 3.2 Colour

- `global.css` carried one active theme and several commented-out alternatives. The active primary
  was `#FF7A3D`; the brand primary is `#FF8A24`.
- 1,309 hex literals in 219 files bypassed the tokens. Common ones: `#172B70`, `#0B1437` (an older
  navy theme), `#64748B`, `#94A3B8`, `#E2E8F0` (Tailwind slate), `#10B981`, `#EF4444`.
- 234 files used raw palette classes (`bg-slate-50`, `text-gray-500`, `border-emerald-200`). These
  do not change in dark mode unless each one has a hand-written `dark:` partner.
- Status colours (success, warning, info, danger) had no tokens, so every module picked its own
  green, amber and red.
- Orange buttons carried white labels. White on `#FF8A24` measures about 2.3:1, below the 4.5:1
  needed for normal text.

### 3.3 Components

- Two Buttons with different variants, sizes and loading behaviour. Screens imported either one.
- 207 files built their own buttons from `TouchableOpacity`, each with its own height, radius and
  pressed state. Button heights ranged from 32 to 56pt.
- Status pills, empty states, loading states and error states were rebuilt per module. There was no
  shared loading or error state at all.
- Card styling varied: radii from 8 to 28px, borders from none to 2px, five or more shadow recipes.
- Cards were commonly nested inside bordered cards, which adds visual weight without adding
  structure.
- Icon sizes and stroke widths varied within single screens.

### 3.4 Layout and responsiveness

- Screen gutters varied between 12, 16, 20 and 24pt, sometimes within one flow.
- Only 23 files read the window size. On iPad most screens stretched a phone layout edge to edge:
  full-width form fields over 1,000pt wide, single-column lists, bottom sheets spanning the screen.
- On 340pt-wide phones, side-by-side controls and stat rows overflowed or truncated.
- Several headers positioned content with fixed top padding instead of safe-area insets.
- The sign-in screen used a fixed-height layout that left little room for the keyboard on small
  devices.

### 3.5 Accessibility

- Touch targets under 44pt were common on icon buttons, chips, checkboxes and header actions.
- `accessibilityLabel` appeared 711 times across 691 files; many icon-only controls had none, and
  custom pressables frequently lacked `accessibilityRole`.
- Contrast: white on orange (above), light-grey captions on white, and coloured text on tinted
  chips often fell under 4.5:1.
- Text below 12px was widespread.
- Errors were sometimes shown only as a toast, not next to the field.

### 3.6 Motion

- Animation was added per screen with different durations and easings.
- Some looping decorative animations ran regardless of the OS Reduce Motion setting.
- Press feedback was inconsistent: opacity on some controls, scale on others, none on many.

### 3.7 Dark mode

- Dark mode depended on 773 hand-written `dark:` variants. Screens without them showed white cards
  or dark text on dark backgrounds.
- Colours passed as props (`color="#64748B"` on icons, `placeholderTextColor`, SVG fills) never
  changed with the theme.

---

## 4. Architecture notes

What was sound and was kept:

- NativeWind with CSS-variable tokens is the right base. Changing a variable re-themes every class
  that uses it, in both light and dark.
- expo-router file structure, feature folders under `src/features`, and the `ScreenShell` /
  `ListCard` pattern.
- The component catalogue in `components/`.

What was missing:

- Token values usable from TypeScript (for icon colours, SVG, charts, native props).
- A single source for breakpoints and tablet rules.
- A single source for motion.
- Status-colour tokens, an elevation scale, control-height tokens.
- One Button.

---

## 5. Plan that the redesign followed

1. **Foundations.** One token set in `global.css` (light and dark) built on the brand palette;
   mirror it in `lib/theme/tokens.ts`; add `useTheme`, `useResponsive` and motion helpers; extend
   `tailwind.config.js` with status colours, elevation, control sizes and tablet breakpoints.
2. **Fix the two typography defects** so written sizes render, then raise all sub-12px text.
3. **One Button**, with `components/common/Button` re-exporting it so no import had to change.
4. **Shared primitives**: cards, inputs, sheets, modals, badges, empty/loading/error states, header,
   responsive container and adaptive grid.
5. **Screens, module by module**: replace literals and raw palette classes with tokens, apply the
   type scale, flatten nested cards, swap hand-built controls for shared ones where behaviour is
   identical, add tablet layouts, fix touch targets and labels.
6. **Contrast decision**: labels on orange are navy (about 7:1). Orange used as text takes a darker
   ink shade.
7. **Verify**: type-check, the existing Jest suite, web rendering at phone and tablet sizes, iOS
   simulator, light and dark.

Constraints held throughout: no change to content, labels, features, navigation, permissions,
validation, state, API calls or the backend.
