# NAHOM Mobile Design System

**Version:** 3.4 — "Residence Pro", flat + glass  
**Updated:** 2026-12-25  
**Branch:** Nahom-Modified-UI

---

## 1. Brand Identity

NAHOM is a **premium gated community management platform**. The design language is:
- **Warm paper, ink and one accent** — a calm off-white canvas, near-black ink
  surfaces for anything that should feel like an object, and NAHOM orange as the
  single accent. Nothing else is a brand colour.
- **Image-led where it earns it** — real photography behind an ink scrim on hub
  banners and facility cards; drawn ink-and-orange art as the fallback, never a
  blank rectangle.
- **Generous shape** — 24px cards, 28px hero panels, pills and circles for every
  control and glyph tile.
- **Native-first** — iOS Liquid Glass, Android Material 3, iPad adaptive sidebar.
  Android's own bottom navigation bar is never restyled.
- **Accessible** — 4.5:1 contrast minimums, reduced-motion support, 44pt touch targets.

---

## 2. Color System

### Brand Constants (never change with theme)

| Token | Hex | Usage |
|---|---|---|
| `brand.orange` | `#FF8A24` | Primary CTA fills, active nav, accent glyphs |
| `brand.orangeStrong` | `#FF7A3D` | Pressed state, gradient partner |
| `brand.ink` | `#14161A` | Hero panels, glyph tiles, selected chips |
| `brand.white` | `#FFFFFF` | App canvas (light) |

### The canvas is plain

The app is **pure white in light and near-black in dark, with nothing drawn on
it** — no wash, no gradient, no texture. `AppBackground` is a single filled
view. Content is grouped by **typography and hairlines**, not by floating white
rectangles, so `--card` deliberately *equals* `--background` in both themes.

Only four things are allowed to read as objects above the canvas:

1. the near-black **ink panels** (`bg-card-ink`) — heroes, glyph tiles, chips;
2. **photography** (banners, amenity covers);
3. the **floating dock**, sheets, dialogs and menus (`--elevated`);
4. a **sunken well** (`bg-sunken`) for stat tiles and input fills.

Everything else is flat. `shadow-2xs`, `shadow-xs` and `shadow-sm` all resolve
to `none`, and `elevation.card` / `elevation.raised` are `{}`, so the hundreds
of existing call sites simply stopped casting instead of being hunted down.
`elevation.floating` and `elevation.modal` are still real.

### Light Mode Palette (`palette.light` in tokens.ts, `:root` in global.css)

| Token | Value | CSS Variable | Usage |
|---|---|---|---|
| `background` | `#FFFFFF` | `--background: 0 0% 100%` | Plain white canvas |
| `card` | `#FFFFFF` | `--card` | **Equals background** — groups are flat |
| `elevated` | `#FFFFFF` | `--elevated` | Things that genuinely float |
| `sunken` | `#F7F8F9` | `--surface-sunken` | Stat wells, input fills, tracks |
| `cardInk` | `#14161A` | `--card-ink` | Hero panels, glyph tiles |
| `cardInkSoft` | `#1E232B` | `--card-ink-soft` | Raised block inside an ink panel |
| `onCardInk` | `#FFFFFF` | `--card-ink-foreground` | Text / glyphs on ink |
| `chip` | `#14161A` | `--chip` | Selected chip or segment |
| `chipTrack` | `#FFFFFF` | `--chip-track` | The rail a segment sits on |
| `primary` | `#FF8A24` | `--primary: 28 100% 57%` | Brand orange |
| `primaryInk` | `#B0510A` | `--primary-ink` | **Orange text on a light surface** |
| `foreground` | `#171C26` | `--foreground` | Primary text |
| `mutedForeground` | `#59616F` | `--muted-foreground: 218 12% 40%` | Secondary text |
| `border` | `#E1E4E9` | `--border: 220 13% 90%` | Hairlines — the main grouping device |
| `borderStrong` | `#CFD4DC` | `--border-strong` | Outer boundary of a group |
| `input` | `#D3D8DE` | `--input` | Control outline |
| `danger` / `destructive` | `#B42424` | `--danger: 0 65% 43%` | Error / danger |

### Dark Mode Palette (`palette.dark`, `.dark:root`)

Same roles on a neutral (not blue) near-black: canvas and card both `#0E0F11`,
`elevated` `#1B1D21`, `sunken` `#16181B`, `border` `#2C2E33`. **`cardInk`
inverts to `#2E3135` — lighter than the canvas**, because in dark the ink tile
has to be the lighter of the two or the glyph disc disappears. `chip` inverts to
near-white with ink text.

---

## 2a. Semantic colour rules

These are the rules that keep ~120 screens looking like one app. Breaking one is
how the app drifts back into a crayon box of pastels.

1. **Orange means "act" or "you are here" in the dock.** Buttons, CTAs, the
   active dock tab, the one accent glyph. Nothing decorative is orange.
2. **Ink means "a panel", not "an icon".** Hero banners, the wallet and dues
   panels, amenity covers, and the **selected** state of any chip, filter or
   segment (`bg-chip` / `text-chip-foreground`). Unselected chips are
   `bg-card border border-border shadow-2xs`. Feature and quick-action glyphs
   are **not** ink: a grid of black discs read as a page of holes, so they take
   the warm brand wash instead (rule 3).
3. **A soft orange circle is the default glyph surface.**
   `bg-primary/10` + `colors.primaryInk` for list rows, quick actions, feature
   tiles and avatar fallbacks alike; `PremiumIconTile`'s `mono` variant is the
   same thing and is the default. Ink discs survive only where the glyph sits
   **on** an ink panel already (`HeroBanner`, `FeatureBannerCard`,
   `WalletHeroCard`, `AmenityCatalogCard`, `KPICard` accent).
4. **Semantic colour is only for semantics.** `success` / `warning` / `danger` /
   `info` are allowed when the colour *is* the information (a status badge, an
   overdue invoice, an SOS button). A grid of navigation destinations is not
   semantic: give every tile the brand wash and let the icon carry identity.
   `status.*` Tailwind classes resolve to the same tokens — they are not a
   second palette.
5. **An arrow is not a tone.** `KPICard`'s `trend` takes `direction` (which way
   the arrow points) and `tone` (`positive` / `negative`, which colours the
   chip) separately, because a falling number is often the good news.
6. **On an ink surface, the secondary button is `variant="on-ink"`**, never
   `secondary` — `secondary` is white and turns into a grey slab that reads as
   disabled.
7. **Badge tiers:** `critical` is a deeper red than `danger` (the most urgent
   thing on a screen that already has failures); `gold` is the ink
   "distinguished tier" badge (owner roles, society staff), not a second accent.
8. **No raw Tailwind palette colours.** `bg-emerald-500`, `text-purple-600`
   and friends are banned; every colour comes from a semantic token. The
   mapping is emerald/green/lime → `success`, amber/yellow → `warning`,
   rose/red/pink → `danger`, teal/cyan/sky/blue/indigo → `info`,
   purple/violet/fuchsia → `primary`; a `-50`/`-100`/`-900`/`-950` shade
   becomes the `-soft` variant (or `primary/10`).
9. **Orange is never body text on white.** `#FF8A24` on white is 2.4:1. Use
   `text-primary-ink` for orange text on a light surface. As a safety net,
   Tailwind maps `text-primary` to the same readable ink; `bg-primary` stays
   bright. Orange fills take a dark label, never white.
10. **A surface that is always dark needs a pinned colour.** Camera overlays
   and video feeds are black whatever the app theme is, so a theme-aware token
   resolves to a near-black tint on near-black there. Pin the literal
   (`text-[#FFB4B4]` for error text on a feed).
11. **One hairline.** `border-border`, never `border-border/60`. Fractional
   opacities disappear on a pure-white canvas.
12. **One divider inset.** Dividers inside a group are `mx-4 h-px bg-border`,
   never keyed to whether the row has an icon — in a mixed group that makes the
   rule jump left and right down the list.
13. **Icons resolve through `components/ui/iconRegistry.ts`.** A name missing
   from the registry silently renders an empty `Circle`. Add the import *and*
   the map entry when you introduce a new `leftIcon`/`iconName` string.
14. **A sheet is capped and scrolls.** Any `Modal` that slides up from the
    bottom needs a `maxHeight` (85% of the window) *and* a scroll container
    around its body, or it grows past the screen and the last rows cannot be
    reached — which reads to a user as "the menu only opened half-way". Prefer
    `components/ui/BottomSheet.tsx`, which already does both (88% cap,
    `scrollable` defaults to true); pass `scrollable={false}` only when the
    body brings its own `ScrollView`/`FlatList`.
15. **A centred column still scrolls.** `flex-1 justify-center` clips on a
    short phone. Use a `ScrollView` with
    `contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}` so the
    content centres while it fits and scrolls once it does not.
16. **A decorative wash is a backdrop, not a sibling.** Give it
    `position: absolute` + `inset: 0` and `pointerEvents="none"`. Laid out in
    the flow it takes the whole surface and pushes the real content past the
    clipped edge.
17. **Text on a solid semantic fill uses that fill's `-foreground`.** Never
    hard-code white on `bg-success`, `bg-warning` or `bg-info`: those tokens
    invert between themes, and the dark-mode success green is a pale mint where
    white measures 1.9:1. `--success-foreground` is white in light and ink in
    dark; `colors.successForeground` is the JS mirror for `color=` props on
    icons and `ActivityIndicator`. `Button variant="success"` already resolves
    it, and `AppLoader tone="onSuccess"` matches.
18. **Text that is the user's own identifier never truncates.** A unit code, a
    ticket number, an amount: size the container to the content
    (`shrink-0`) and let the long free-text neighbour give way instead. Where a
    name must fit a fixed chip, `adjustsFontSizeToFit` with a
    `minimumFontScale` floor beats an ellipsis.

### 2b. The resident look (residents only)

`useResidentLook()` (`src/features/persona/residentLook.tsx`) is true only for someone
who just lives in the community. Admin, staff and security never see any of this, and a
shared component must keep its old look when it is false.

- **Orange is the header action and the one main button of a page.** Every other filled
  button takes `purpose="pay | code | view | explore | book | vote | accept | review |
  message | like | switch | remind"` on `<Button>`, which sets its colour, icon and a
  short icon movement (once when it appears, once per press). Table: `components/ui/buttonPurpose.tsx`.
- **`CallButton` has no purpose.** It is green everywhere and is not restyled.
- **Things to open are raised cards** (`RESIDENT_CARD` + `residentCardShadow`,
  `ResidentFeatureCard`). This is the exception to "there are no cards".
  Quick actions are the opposite: `plain`, an icon with its name under it and no box.
- **A chosen chip, tab or amount is ink; a switch that is on is green; a settings icon is blue.**
- **A pass is a ticket** (`ResidentPassTicket`): navy while it opens the gate, grey once it is over.
- **An invite is one page** (`wizard/InviteForm.tsx`): the pass type dropdown decides the
  questions. Other roles keep the step wizard.

### The scanner strip light (security)

`components/hardware/LightStrip.tsx` runs two orange lights round a scan frame while it is
looking for a code or a face. It stands still when Reduce Motion is on.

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
**Screen gutter:** 16px — `px-screen`, and the same 16px that `px-4` gives.
The token and the literal agree on purpose: chrome (headers, sheets, the nav)
used to sit at 20px while screen bodies sat at 16px, so every shell screen was
4px out between its title and its content. One number now.  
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
| sm | 10px | Small elements |
| md | 14px | Inputs, small cards |
| lg | 18px | Medium cards, modals |
| xl | 22px | Standard cards, bottom sheets |
| 2xl | 26px | Feature tiles, large cards |
| 3xl | 30px | Hero banners, full-width cards |
| 4xl | 34px | Oversized panels |
| full | 9999 | Pills, circles, every glyph tile |

Base: `--radius: 1.25rem`. Cards are `rounded-3xl`; every control, chip and
glyph tile is `rounded-full`.

---

## 6. Motion & Animation

**All animations must respect `useReducedMotion()`.**

### Spring Configurations (`motion.spring.*`)

| Config | Value | Use |
|---|---|---|
| `snappy` | damping 18, stiffness 320, mass 0.6 | Press feedback, small controls |
| `gentle` | damping 22, stiffness 180, mass 0.9 | Sheets, cards, the tab indicator |

### Duration Tokens (`motion.duration.*`)

| Token | Value | Use |
|---|---|---|
| `instant` | 80ms | Micro-interactions |
| `fast` | 120ms | Press feedback |
| `base` | 170ms | Standard transitions |
| `slow` | 220ms | Page entrances |
| `stagger` | 16ms | Per-item delay in a staggered list |

### The motion primitives (`lib/theme/motion.tsx`)

Every animation comes from here, so Reduce Motion is honoured in one place.

- `enter.rise(index)` / `enter.fade(index)` / `enter.drop(index)` /
  `enter.pop(index)` / `enter.sheet(index)` — entrance presets; `index`
  staggers siblings.
- Build entrances from these, never from a raw Reanimated builder: `safePreset`
  swallows the chained-builder gaps in partial Reanimated mocks, so a direct
  `FadeIn.duration(...).reduceMotion(...)` passes typecheck and then throws
  under Jest.
- `<EnterView index={n}>` — wrapper that plays an entrance once on mount.
- `<PressableScale>` / `usePressScale()` — spring press feedback. Buttons
  already include it.

### The selected segment moves

`TabBar`'s pill variant renders **one** indicator that springs from slot to
slot (`SlidingIndicator`) rather than repainting a different segment. It only
slides where every slot is the same width and no segment paints its own status
colour; elsewhere the per-item fill is the fallback.

### Haptics (`lib/theme/haptics.ts`)

One vocabulary, so the phone never feels chatty. Every call is
fire-and-forget and silently does nothing on web or with haptics off.

| Call | When |
|---|---|
| `haptics.tap()` | An ordinary button or row press (fired on press-*in*, with the scale) |
| `haptics.select()` | Moving between tabs, chips, segments |
| `haptics.commit()` | Submit, pay, confirm, send; also `destructive` buttons |
| `haptics.heavy()` | Irreversible or emergency actions |
| `haptics.success/warning/error()` | Outcomes |

### Press Scale
`motion.pressScale = 0.97` — applied via `PressableScale` or `PRESSED_STYLE`

---

## 7. Navigation Architecture

### Bottom Navigation Bar

Four tabs, defined once in `components/navigation/tabConfig.ts`: Home, View All,
Directory (permission-gated), Settings.

Security guards get their own bar and Home: Gate, Walk-ins, Logs (with
`visitor:security_logs`) and More. `src/features/persona/persona.ts` decides who
that is and `TABS_BY_PERSONA` lists the tabs. This is layout only: it never
grants access. Guards have no Settings or Directory tab, so `safeRouter` sends
those links to copies: `/more-settings` in the Gate tab, opened from the header,
and `/more-directory` inside More. The guard's header has a language switch where
other roles have the theme toggle, and Settings where they have the profile.

Text in the guard's own components sets a looser line height (`leading-7` with
`text-base`, `leading-6` with `text-sm`, `leading-5` with `text-xs`); the default
one cuts the lower marks off Telugu and Tamil. Guard wording that the main
dictionaries lack is in `src/utils/i18n/guardPhrases.ts`, keyed by its English text.

A guard reads waiting time in words, its two largest parts (`waitingTime`): "12 min 5 sec", "6 days
1 hr", never total minutes. A time from another day carries its date.

Calling somebody is always `CallButton` (`components/ui/CallButton.tsx`), for every role: a solid
`success` circle with a ringing phone, never a word on it. When it is not obvious who is called,
their name goes beside the button; screen readers get the label.

The guard's Home, top to bottom: the SOS bar (only while an SOS is open), `GuardHero`
(one short band: name left, live time and date right), one row of three short boxes (`GateTile`, 112 high: QR on ink, face
on white, Walk in on real navy `#1B3160`), code entry, four figures
(active, today's entries, last entry, pending), the gate queue and the three newest logs. The two
scanners are pictures only; Walk in carries a label. Walk in has a hard-edged orange corner,
never a navy-to-orange blend. Every box moves (`ScanMotion.tsx`): scan lines sweep and the face
blinks, a person walks in and gets a plus. The loops
stop off-page and with Reduce Motion. Blacklist is not on Home: like every feature it shows in More once
its Role Builder checkbox is ticked. Hold-for-SOS is in Settings, for guards only. The Walk in page is one
form whose questions follow the pass type (`utils/walkInTypes.ts` holds every list, rule and
payload); every list ends in "Other", which opens a text field. Service staff get a
duration instead of a visit date (`PassDurationField`); approval makes a real pass, and its card (`StaffIdCardView`, one SVG,
54 x 86 mm, no community name) is shared as a picture from Walk-ins. The Walk-ins
header holds the date filter and CSV export. A request that is unanswered or denied shows Retry (locked for 30
seconds after each ask, `utils/askAgain.ts`) and the list
reloads every 30 seconds. Each card has one call button, at the end of the name (`WalkInCallButton`): the resident
while the answer is missing or no, otherwise the visitor. With no resident number it says so and offers the
Directory; it never dials the visitor for an approval. Retry is soft orange, not solid: one sits on every card. In More, guards get two large raised cards
(`bg-card`, border, `shadow-sm`) a row and no Gate Console. Their amenity scanner is the camera alone
(`AmenityPassScanner`), and Amenity Security Logs has a CSV export button in the header. Their fields are 64pt tall with `text-base`; while the keyboard is up
the Walk in page swaps Send for a slim Done. With no connection every role gets a full
white page (`src/features/network/ConnectionNotice.tsx`): Retry, which shows Home in shimmering grey
boxes while it checks, and Continue offline (after which roles other than guards see the pill at the top). When only face matching
is down, the scanner shows `FaceScanUnavailable` and the app stays online. Guards read "delete" where others read
"revoke" (`usePassWording`): wording only, the status stays `REVOKED`.

- **iPhone on iOS 26+:** the system tab bar, through expo-router `NativeTabs`
  (`components/navigation/MainTabs.tsx`). UIKit draws the glass and the
  highlight; do not paint anything behind or over it.
- **Security guards on Android:** the system's Material tab bar, through the same
  `NativeTabs` (`hasNativeTabBar` in `tabConfig.ts`).
- **Everyone else on Android, iPad, older iOS:** the floating translucent pill in
  `BottomNavigationBar.tsx`. iPad uses it because iPadOS puts a native tab bar
  at the top, over the page header. Android has no live blur, so its fill is
  stronger. The Android *system* navigation bar is never restyled.
- **Colour:** active icon and label are orange on a neutral highlight; inactive
  icons are filled, in the page's ink.
- **Content scrolls behind the bar.** Pages clear it with
  `sizes.bottomNavClearance`; the tab stack layout hands them the device's real
  insets so the bar is not counted twice.
- **Each tab has its own stack.** Feature routes live in
  `app/(resident)/(home,menu,people,preferences)/` and are shared by all four;
  a page stays in the tab it was opened from. URLs do not contain group names.
  Tapping a tab opens that tab's own page.
- **Visibility** follows `useBottomNavClaim`; wizards, scanners and checkout hide it.

### Header actions
File: `components/ui/HeaderActionButton.tsx`. Every `ScreenShell` `headerRight`
slot uses it, so the action in a screen's header looks the same everywhere.

- **Labelled** = the screen's main action (New Invite, Add Staff, Create Rule):
  solid `bg-primary` with a `text-primary-foreground` label, 40pt high. `quiet`
  turns it into an outline for a labelled action repeated down a list.
- The `headerRight` slot in `ScreenShell` is layout only. It must not draw a
  surface of its own, or every action becomes a button inside a button.
- **One action, one button.** If the header has it, the empty state, a tile and
  a floating button do not repeat it. Screens do not use floating add buttons:
  they collide with the assistant orb. Bulk tools go in a row in the page.
- **Icon-only** = a secondary control (filter, refresh, more): neutral quiet
  glass, so it does not compete with the labelled action beside it.
- A header action that carries its own meaning keeps it: the SOS console's
  Silence and the staff portal's sign-out stay as they are.

### Money headlines
File: `components/ui/AmountHeroPanel.tsx`. The panel that carries a screen's
headline figure — outstanding dues, wallet balance. It takes the same
ink-to-ember wash as the hero banners; a flat `bg-navy` slab read as a hole
punched in a white page. Its corner chip uses a **pinned** dark fill, because a
translucent one disappears against the bright end of the wash.

### Search and filter controls are pinned
A `SearchFilterBar` goes in `PaginatedList`'s `stickyHeader` (or, for a raw
`FlatList`, in a sibling band above it) — never in `ListHeaderComponent`. In
the list header it scrolls away with the first rows, so on a long list there is
no way to search without scrolling back to the top. The band sits outside the
scroll and carries the screen gutter itself.

### The floating AI button
File: `components/ai/FloatingAiButton.tsx`, mounted by `GlobalBottomNav`.

The assistant is **not** a dock tab. It is a compact 48pt draggable orb — the supplied
artwork at `assets/images/ai-assistant-orb.png`, clipped to a circle, which
carries its own glow so the button only needs a cast shadow — that
rides over the page, settles to the nearest edge on release, remembers where it
was put across tab switches, and clears the dock by `DOCK_CLEARANCE` (94pt) so
it never sits on the nav. A drag past `DRAG_SLOP` (6pt) suppresses the tap, so
moving it never opens it. It renders `null` for roles that cannot use the
assistant, and shares the dock's visibility so it never floats over a screen
that deliberately hid its chrome.

### Mobile Header
- Transparent over dashboard scrollable content
- Navy solid background for `ScreenShell`-wrapped sub-screens
- Community / role / villa switchers

### ScreenShell Pattern
- **The header is pinned.** `collapsibleHeader` defaults to `false`: collapsing
  the title row on scroll took the screen name and the back button away
  mid-page, so a screen you had scrolled into showed half a header and no way
  back without scrolling up first.
- **The header shows the title only.** `subtitle` is carried for accessibility
  and never rendered, so nothing reserves space for it.
- `lightHeader` (the default) makes the band the same colour as the content, so
  there is no sheet to overlap: `SHEET_OVERLAP` and the padding that
  compensated for it apply **only** to the navy band. On a light header the
  band ends 10pt under the title.
- Navy header band + content sheet rising with `borderTopLeftRadius: 24,
  borderTopRightRadius: 24`, overlapping by `SHEET_OVERLAP = 20`.
- Status bar: `light` on navy header, `dark` on light header.

### Every screen has a back button, top-left

The back affordance lives in the top-left of the header and is **pinned**, on
every screen that is not one of the four dock destinations (Home, View All,
Directory, Settings). There are no exceptions to earn:

- It is `components/ui/BackButton.tsx`: a 40pt round card disc with a chevron.
  Custom headers and wizards use that component and the same line: 4pt under the
  safe-area inset, centred in a 44pt row. On step 1 of a wizard, Back leaves the
  flow and there is no X; the X appears from step 2.
- **Header titles are one size (18pt) and wrap to two lines.** Shrink-to-fit gave
  every screen a different title size.
- Custom handlers call `goBackToPrevious(router)` before `router.back()`.
  `src/utils/navTrail.ts` leaves out pages that replaced themselves (`/billing`
  redirects to `/admin/billing`), otherwise Back lands on the redirect and
  bounces forward. Dock tabs stay in the trail although they use `replace`.
- `ScreenShell` renders it by default. Do not pass `showBackButton={false}`.
  A screen with nowhere obvious to go still has somewhere: `executeBackNavigation`
  falls through history → parent navigator → the nearest section home → the
  dashboard, so the button always resolves.
- A screen opened by deep link has no history. Give it an explicit destination
  with `onBackPress`, rather than hiding the button
  (`app/invite/handoff/[handoffId].tsx` does this).
- A **terminal/confirmation view is still a screen**: the submitted-report view
  and the generated visitor pass each keep a header back, not just an in-content
  "Done" at the foot of a long scroll.
- A screen with its own custom header (wizards, full-screen flows) renders its
  own back in the same place: `VisitorPassFlowHeader`,
  `CommunityEngagementFlowHeader`, `GeneratedPassView`.
- **Never wrap a header that contains the back button in `CollapsibleHeader`.**
  That is the same defect the `ScreenShell` pinning fixed: scroll down and the
  only way out of the screen leaves with it.

### States

- **Empty** — `components/feedback/EmptyState.tsx`. Glyph is `text-primary-ink`
  on `bg-primary/10`: raw `text-primary` on that wash is the one glyph pairing
  that misses AA in light mode. Offline overrides the copy, because an empty
  list while offline is a failure to load, not an absence of data.
- **Loading** — `ScreenShell`'s `loading` renders `Skeleton variant="listItem"`
  only when the screen has no children of its own; a screen that can render
  partial content keeps rendering it.
- **Error** — `ScreenShell`'s `error` banner is `accessibilityRole="alert"` and
  wraps to **4 lines**. Two lines cut most server messages mid-sentence, which
  is exactly when the wording matters. Icon aligns to the first line, not the
  centre, once the text wraps.
- **Long text** — nothing truncates silently. One-line labels that must stay on
  one line (`StatusBadge`, `TabBar`, sheet titles, header titles) carry
  `adjustsFontSizeToFit` with a `minimumFontScale` of 0.7–0.8 so they shrink
  instead of clipping. `minimumFontScale` without `adjustsFontSizeToFit` does
  nothing — a silent no-op that reads as correct. Where a second line is
  affordable (action-sheet options) allow two lines instead of shrinking.

### Sheets slide, backdrops fade

`components/ui/BottomSheet.tsx` sets the modal to `animationType="none"` and
animates its two parts separately:

- backdrop: `entering={enter.fade()}`
- sheet: `entering={enter.sheet()}` (SlideInDown spring)

`animationType="slide"` on a transparent modal drags the **backdrop** up with
the sheet, so the dimming arrives as a grey rectangle sliding in from the
bottom edge. The backdrop must already be covering the screen while the sheet
travels.

A pinned band over a scrolling list needs its **own full-width backdrop**, not
glass under its controls only: with glass only on the search pill and the back
button, content passes between them at full strength
(`app/(resident)/all-features.tsx`).

### Vertical rhythm
The header already supplies the gap under the title, so a screen's own first
container starts at `pt-2`. Sections are `gap-4` (16pt) and `pt-4` between
blocks; `pt-6` between two ordinary sections is too much on a phone. Never
stack a `pb-N` container directly above a `pt-M` one — pick one.

---

## 8. Component Library

### Button
File: `components/ui/button.tsx`

Always `rounded-full`, minimum `44pt` touch target, haptic on press-in
(`commit` for destructive, `tap` otherwise, silent for `link`).

There are **two families**, and the choice is about weight, not colour:

| Family | Looks like | Variants | When |
|---|---|---|---|
| **Solid** | An opaque flat fill, no glow or shadow | `default`/`primary`, `navy`, `destructive`, `stop`, `success`, `warning-solid`, `info-solid` | The one action the screen is for |
| **Quiet glass** | A hairline plus a wash of its own hue over the canvas (`bg-<tone>/[0.10]`), so it adopts whatever is behind it | `outline`, `secondary`, `continue`, `ghost`, `destructive-outline`, `stop-outline`, `edit`, `warning`, `info` | Everything else |

**A glass button only works on the app canvas.** It takes its apparent colour
from what is underneath, so on a coloured tile, an ink panel or a camera feed
it vanishes. On ink use `variant="on-ink"`; on a selected/coloured surface or a
camera overlay use a solid variant with a pinned label colour. This rule cost
two contrast regressions to learn (`SlotAvailabilityGrid`'s Book button at
2.0:1 on orange, `ReceiptCameraCaptureModal`'s Retake at 1.2:1 on black).

### Groups (there are no cards)

Content is grouped, not boxed. Pick the lightest treatment that works:

| Treatment | What it is | Use |
|---|---|---|
| `SectionGroup variant="plain"` | Eyebrow header + rows divided by hairlines, directly on the canvas | The default |
| `SectionGroup variant="inset"` | The same, on a `bg-sunken` well | A form block or summary that must feel contained |
| `SectionGroup variant="bounded"` | A `border-border` outline, no fill | A group that must be visibly finite next to another |
| `bg-sunken rounded-3xl` | A faint recess | Legacy `KPICard` tiles; new figures use `StatStrip` |
| `bg-card-ink rounded-3xl` | A near-black panel | Hero and summary panels — a real object |
| `bg-primary/10 rounded-full` | A warm brand disc | Every glyph that is not already on ink |

- **`ListCard` is a row, not a card.** Consecutive rows read as one section and
  `border-b border-border` does the separating; `isLastItem` drops the final
  hairline. A row with `backgroundImage` is genuinely an object and keeps its
  rounded surface.
- **`DetailSection` is a section, not a card**: an uppercase eyebrow header with
  a `border-t` marking where the previous section ended.
- **Never nest a bounded group inside a bounded group.** Box-in-box is the
  failure mode this system exists to remove: if the rows inside already carry
  their own outline, the wrapper must be `plain`.
- Large radius: `rounded-3xl` for panels and wells, `rounded-full` for every
  control and chip.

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
- `PremiumIconTile`: `mono` (the default) is a warm brand wash with an
  orange-ink glyph; `navy` is an alias of it, kept so existing call sites work.
- `ActionTile`: standard tile with customizable icon background and label.
- **The tiles sit straight on the canvas.** Boxing a category drew a full-width
  rectangle around one or two features, so most of the page was empty card.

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
  → HeroBanner (one photo banner + Explore per feature the role can open; hand-swiped, no autoplay)
  → NeedsYouToday (dues / tickets / visitors + latest notice)
  → QuickActionsGrid (2 large + N compact)
BottomNavigationBar
```

**Feature banners first, then status.** Pinned notices follow the feature
banners, on a photo. Under them `components/dashboard/NeedsYouToday.tsx` answers
"is anything waiting for me?" with a bento grid (`TodayBento.tsx`, Home only):
Amount Due large on the left in an orange tint with Pay now, Tickets and Visitors
stacked on the right on `bg-muted`; 16pt corners, 12pt gaps, no borders. One
latest-notice line follows. Every tile is
gated with the same `isFeatureAllowedForUser` call the quick actions use and is
simply **not rendered** when the role cannot open it — never greyed or empty,
which would advertise a screen that is not theirs.

**`Text` translates its own children.** A string passed through `t(key, 'Some
Label')` is translated *again* by the `Text` that renders it, by normalising the
English words to a snake_case key. So a literal label can come out as an
unrelated dictionary entry — `'Open tickets'` renders as `REPORTED`, because
`open_tickets` is bound to the complaints dashboard's column header. Check a new
label against `src/utils/i18n/en.ts` before shipping it, and reword rather than
rebinding a key another screen depends on.

### A feed collapses its repeats
`app/(resident)/notifications.tsx` is the reference. A machine-generated feed
emits the same sentence several times for one real event, and ten rows carrying
four facts is what teaches people to stop reading the list. Rules:

- Fold rows whose **title, body and calendar day** all match. Never fold rows
  that are actionable and personal (invitations keep their own key).
- The surviving row keeps the **newest** timestamp, is **unread if any** member
  was unread, and carries **every member's id** — delete, mark-read and
  select-all act on the whole stack, or the fold leaves orphans that reappear
  on the next fetch.
- Show the stack size (`×2`) on the row. A hidden fold under-reports.
- Counts in tabs and headers above a folded list count **rows shown**, not raw
  records.
- Timestamps are relative while that is the useful reading — `2h ago`,
  `Yesterday`, `3 days ago`, `Last week` — and become a date past a month.
- Destructive is never the only action: an unread row offers mark-read beside
  the trash can.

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

The one role that does **not** simply darken is `cardInk`: in light it is darker
than the card, in dark it is lighter. Check any new ink surface in both themes —
a disc that reads in light can vanish in dark.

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
| Motion utilities | `lib/theme/motion.tsx` |
| Haptics | `lib/theme/haptics.ts` |
| Section group | `components/ui/SectionGroup.tsx` |
| Tab bar / sliding indicator | `components/ui/TabBar.tsx` |
| Settings group + rows | `components/settings/SettingsCard.tsx`, `SettingsRow.tsx` |
| Visitor panels / stat tiles | `src/features/visitor/components/shared/VisitorPanels.tsx` |
| Responsive utilities | `lib/theme/responsive.ts` |
| Bottom nav | `components/navigation/BottomNavigationBar.tsx` |
| Mobile header | `components/navigation/MobileHeader.tsx` |
| Screen shell | `components/ui/ScreenShell.tsx` |
| App background | `components/ui/AppBackground.tsx` |
| Dashboard background | `components/dashboard/DashboardBackground.tsx` |
| Button | `components/ui/button.tsx` |
| Quick action card | `components/dashboard/QuickActionCard.tsx` |
| Hero banner (dashboard carousel) | `components/dashboard/HeroBanner.tsx` |
| Feature-hub banner (billing, complaints, notices, directory, staff) | `components/ui/FeatureBannerCard.tsx` |
| Banner art / photo scrim | `components/dashboard/BannerArt.tsx` |
| Icon name registry | `components/ui/iconRegistry.ts` |
| Status badge palette | `components/ui/StatusBadge.tsx` |
| List card | `components/ui/ListCard.tsx` |
| KPI card | `components/ui/KPICard.tsx` |
| Amenity cover art | `src/features/amenities/utils/amenityCover.ts` |
| Splash | `components/feedback/AnimatedSplash.tsx` |

### Figures, icons and initials
- **Figures use `components/ui/StatStrip.tsx`**: numbers on the page divided by
  hairlines, not a row of cards. `KPIDashboardStrip`, `KPIRow` and
  `VisitorStatStrip` are built on it.
- **Colour a Lucide icon with `<Icon as={X} className="…" />`** or a `color`
  prop. `className` on a raw Lucide icon is unreliable: some render black or
  not at all. `Button`'s `leftIcon`/`rightIcon` already go through `Icon`.
- Do not combine `font-sans` with a weight class. It resets the family to
  Regular and the bold is lost.
- Avatar initials take `skipTranslate`. Without it "AR" renders as "Arabic".
- A pinned `SearchFilterBar` inside a padded band needs `px-0 py-0 border-0`.
