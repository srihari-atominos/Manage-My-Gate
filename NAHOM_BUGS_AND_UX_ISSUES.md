# NAHOM Mobile Bugs, Visual Defects & UX Issues Register

This register details all confirmed visual defects, interaction bugs, performance bottlenecks, and potential risks discovered during the audit.

---

## 1. Confirmed Visual Defects

| Defect ID | Screen / Path | Severity | Description | Fix Required |
| :--- | :--- | :---: | :--- | :--- |
| **VIS-01** | `app/(resident)/dashboard.tsx` | High | FAB overlaps the bottom card of the screen. | Add `paddingBottom: 110` / `pb-28` to the ScrollView content container. |
| **VIS-02** | `app/(resident)/billing/my-dues.tsx` | High | Custom hardcoded shadows and border colors (`#e2e8f0`) mismatch dark theme. | Replace with canonical `<Card>` or `<ListCard>` with `border-border`. |
| **VIS-03** | `app/(auth)/login.tsx` | Medium | Inconsistent button heights (48px) vs form inputs (44px) and mixed radii (12px vs 18px). | Standardize both to 52px height and 16px radius. |
| **VIS-04** | `features/visitor/components/VisitorPassCard.tsx` | Medium | Hardcoded hex colors used for pass expiry text (`#94A3B8`). | Replace with `text-muted-foreground`. |
| **VIS-05** | `app/(resident)/amenities/booking/[id].tsx` | Medium | Booking CTA button uses legacy `#FF7A3D` rather than unified `#FF8A24`. | Update to `bg-primary` design token. |
| **VIS-06** | `app/(resident)/polls/index.jsx` | Low | Progress bar background in voting cards has low contrast in dark mode. | Use `bg-muted` token for track and `bg-primary` for progress. |

---

## 2. Confirmed Usability & UX Flaws

| UX ID | Screen / Path | Severity | Description | Fix Required |
| :--- | :--- | :---: | :--- | :--- |
| **UX-01** | `app/(resident)/dashboard.tsx` (SOS Bar) | Critical | Emergency SOS triggers on immediate tap without confirmation or hold. | Implement a 2-second press-and-hold progress interaction or slide-to-activate. |
| **UX-02** | `app/(resident)/dashboard.tsx` | High | Dashboard renders full activity list instead of 3-item preview. | Enforce `.slice(0, 3)` preview and link "View All" to full history route. |
| **UX-03** | `app/(resident)/visitor/cab-pass.tsx` | Medium | Vehicle plate input does not enforce uppercase or monospaced font. | Add `autoCapitalize="characters"` and `font-mono`. |
| **UX-04** | `app/(resident)/account/index.tsx` | High | Deleting a family member or tenant lacks destructive confirmation modal. | Trigger `<ConfirmationModal variant="danger">` prior to dispatching deletion. |
| **UX-05** | `app/(resident)/notifications.tsx` | Medium | Missing "Mark All as Read" action in navigation header slot. | Implement header right button slot using `<ScreenShell headerRight={...}>`. |
| **UX-06** | `components/forms/OTPInput.tsx` | Medium | OTP input boxes shrink below 44pt on compact screens (iPhone SE). | Set minimum width/height to 48x54pt with responsive layout. |

---

## 3. Confirmed Performance Issues

| Perf ID | Screen / Path | Severity | Description | Evidence / Impact |
| :--- | :--- | :---: | :--- | :--- |
| **PRF-01** | 37 route files across `app/` | High | Unbounded array `.map()` inside `<ScrollView>`. | 37 instances identified via AST search. Leads to frame drops on large lists. Replace with `<PaginatedList>` or `<FlatList>`. |
| **PRF-02** | `amenities/booking/[id].tsx` | Medium | Slot selection grid re-renders entirely on each slot click. | Non-memoized slot buttons. Wrap child item in `React.memo`. |
| **PRF-03** | 130 files across `mobile-app` | Low | Inline style object literals (`style={{...}}`). | Causes frequent GC cycles during scrolling. Migrate to NativeWind `className`. |

---

## 4. Accessibility & Platform Risks

| Risk ID | Screen / Path | Severity | Description | Mitigation |
| :--- | :--- | :---: | :--- | :--- |
| **ACC-01** | Multiple search bars & chips | Medium | Hit targets under 44x44pt. | Add `hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}`. |
| **ACC-02** | 204 files using raw `TouchableOpacity` | High | Missing `accessibilityRole="button"`. | Migrate to canonical `<Button>` which enforces accessibility props by default. |
| **RTL-01** | Several screen titles | Low | Hardcoded `text-left` or `text-right` classes. | Replace with `text-start` and `text-end`. |
