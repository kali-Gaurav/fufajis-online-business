# Spec: Multi-Screen Refinement — Fufaji Customer App (8 Screens)

## Problem / Goal
The Fufaji Customer App has 85-90% feature parity with specifications but lacks design refinements identified in comprehensive critique: accessibility issues (WCAG AA contrast, 48px touch targets), real-time feedback polish, mobile edge-case handling, cross-screen consistency, and error-handling UX.

**Goal**: Refine all 8 screens (Home, Search, Product Detail, Cart, Checkout, Order Tracking, Account/Wallet, Consistency) end-to-end with design improvements, UX copy refinement, and code implementation.

---

## Scope

### Screens & Refinements

**Screen 1: Home**
- Enforce 1:1 aspect ratio on product card images
- Add hairline divider above section headers
- Fix skeleton loader height matching (prevent layout shift)
- Test scroll-to-top UX on <5" phones
- WCAG AA contrast audit on text overlays

**Screen 2: Search**
- Make recent/popular search pills clickable with hover state
- Add tooltips to voice/barcode icons
- Add [X] clear button in search input (on focus, returns to home)
- Visual feedback <200ms after search input
- Voice timeout <5s

**Screen 3: Product Detail**
- Add variant type icons (⚖️ weight, 📦 pack, 🥚 piece, 💰 value, 📦 bundle)
- Use var(--text-secondary) for per-unit price
- Quantity control tap feedback (ripple + scale 100%→102%→100%)
- Add to Cart button responsive (left-aligned, price inline or 2-line on mobile)
- Review count link to full reviews
- Keyboard nav: ← → arrows on carousel, screen reader support

**Screen 4: Cart**
- Handle Android soft keyboard: collapse summary to single line on <5" phones
- Touch targets ≥48px on quantity controls
- "Free delivery unlocked!" persistent badge when cart > ₹200
- Price change detection: toast + row highlight (yellow fade 200ms)
- Swipe-to-delete with iOS/Android sensitivity testing
- Wallet checkbox visually distinct when checked

**Screen 5: Checkout**
- Address dropdown capped at 5 items + scrollable
- Delivery slot names abbreviated in radio ("6-8 AM"), full on focus
- Payment processing state: spinner + "Processing payment..." text
- Error handling: inline modals + "Back to Cart" link (cart preserved)
- Required fields marked with * or "required" label
- All 4 steps responsive on 360px + landscape
- WCAG AA contrast on all fields

**Screen 6: Order Tracking**
- Timeline contrast: add icons (✓ ⏰ ◯) + labels
- Live map shows timestamp ("Updated 2 min ago")
- Rider avatar: 32px circular with initials/photo
- Rider arrival notification: push + inline dismissible banner
- OTP input: auto-focus between fields, auto-submit on last digit
- Delivery instructions: countdown timer when rider <10 min away
- Screen reader: announce "Rider location updated" on map refresh

**Screen 7: Account & Wallet**
- Wallet balance: ₹ prefix always, format large amounts (₹1.2K)
- Add Money button: 1s spinner → Razorpay sheet from bottom
- Transaction history: "Show older" pagination (10 per load, not infinite)
- Profile edits: explicit [Save] button + "Saved" toast (no auto-save)
- Logout: confirmation modal before session clear
- Settings: visible section, grouped by category
- Form labels: associated with inputs

**Screen 8: Cross-Screen Consistency**
- All CTA buttons: 48px height
- All card shadows: `0 1px 2px rgba(0,0,0,0.08)`
- All spacing: `var(--pad-sm/md/lg/xl)` (8, 12, 16, 20, 24, 32px grid)
- All typography: H1=22px, H2=18px, H3=16px, Body=14px, Caption=12px
- Empty states: Single unified widget pattern
- Colors: All CSS variables, NO hardcoded hex

### Execution Strategy
- **8 atomic refinement cycles**, one per screen
- Each cycle creates a feature branch: `refine/<screen-name>`
- **Parallel logical flow**: cycles run sequentially but each branch is independent (no conflicts)
- Final screen (consistency) validates all 7 preceding branches
- All 8 branches merged into single consolidated PR

### Non-Goals
- New feature development
- Performance optimization
- Backend API changes
- Internationalization/localization
- Dark mode support (future phase)

---

## Exit Criteria

1. ✅ **Home Screen**: 1:1 aspect ratio locked, dividers visible, skeleton loader heights match final cards, scroll-to-top verified on <5" viewports, WCAG contrast pass
2. ✅ **Search Screen**: Recent/popular pills clickable with hover, tooltips visible, clear button [X] works on focus, visual feedback <200ms, voice timeout <5s, contrast passes
3. ✅ **Product Detail**: Variant icons visible per type (⚖️📦🥚💰📦), secondary text color correct, quantity tap feedback smooth, button alignment responsive, keyboard nav works, a11y semantics present
4. ✅ **Cart Screen**: Keyboard collapse responsive on <5" phones, 48px+ touch targets verified, free-delivery badge persistent, price changes show toast + highlight (200ms fade), swipe tested on iOS/Android
5. ✅ **Checkout**: Dropdown capped 5 items, slots abbreviated in radio, payment state shows spinner + text, error modals + back-to-cart link, required fields marked, all 4 steps responsive on 360px + landscape, WCAG AA contrast
6. ✅ **Order Tracking**: Timeline contrast passes, map shows timestamp, rider avatar visible, notification works, OTP auto-advances, delivery timer works, a11y announces location updates
7. ✅ **Account & Wallet**: Wallet format ₹1.2K visible, add-money spinner → Razorpay sheet, transactions paginated (show-older), profile saves explicit + toast, logout confirms, settings grouped
8. ✅ **Consistency**: All buttons 48px, shadows consistent, spacing follows grid, typography unified, empty states use single widget, zero hardcoded hex colors

---

## Verification Plan

- **Mode**: In-browser static + screenshots (Flutter app runs on device simulator or desktop)
- **Per-screen verification**:
  - 1-7: Screenshot before/after, manual interaction testing, WCAG contrast audit (axe-core or manual check), mobile device viewport testing (360px, 5" phones, landscape)
  - 8: Consistency audit via grep (zero hardcoded values) + side-by-side screenshots of all 8 screens
- **Evidence**: Save to `.loop/multi-screen-refinement/evidence/` per screen
- **Acceptance**: All 8 screens meet their exit criteria + no blocking findings from code review

---

## Files to Modify (8 Screens)

### Screen 1: Home
- `lib/screens/customer/home_screen.dart`
- `lib/widgets/product_card.dart`
- `lib/widgets/product_card_skeleton.dart`
- `lib/theme/constants.dart`

### Screen 2: Search
- `lib/screens/customer/search_screen.dart`
- `lib/widgets/search_bar.dart`
- `lib/services/voice_search_service.dart`

### Screen 3: Product Detail
- `lib/screens/customer/product_detail_screen.dart`
- `lib/widgets/variant_selector.dart`
- `lib/widgets/quantity_control.dart`
- `lib/theme/colors.dart`

### Screen 4: Cart
- `lib/screens/customer/cart_screen.dart`
- `lib/widgets/cart_item_card.dart`
- `lib/widgets/cart_summary.dart`
- `lib/theme/animations.dart`

### Screen 5: Checkout
- `lib/screens/customer/checkout/address_step.dart`
- `lib/screens/customer/checkout/slot_step.dart`
- `lib/screens/customer/checkout/payment_step.dart`
- `lib/screens/customer/checkout/confirm_step.dart`
- `lib/theme/colors.dart`

### Screen 6: Order Tracking
- `lib/screens/customer/order_tracking_screen.dart`
- `lib/widgets/order_timeline.dart`
- `lib/widgets/rider_card.dart`
- `lib/widgets/otp_input.dart`
- `lib/theme/colors.dart`

### Screen 7: Account & Wallet
- `lib/screens/customer/wallet_screen.dart`
- `lib/screens/customer/account_screen.dart`
- `lib/screens/customer/settings_screen.dart`
- `lib/theme/formats.dart`

### Screen 8: Consistency
- `lib/theme/dimensions.dart` (new)
- `lib/theme/typography.dart` (new)
- `lib/widgets/empty_state.dart` (new)
- All screen files (refactor to use constants)
