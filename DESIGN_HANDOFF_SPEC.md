# Fufaji Store — Complete Design Handoff Spec

> **Generated:** 2026-07-09  
> **Scope:** Full app (Customer, Owner, Employee, Delivery)  
> **Platform:** Flutter (Android-first), responsive web considerations  
> **Focus:** Visual polish, interactive states, edge cases, accessibility, responsive behavior

---

## Table of Contents

1. [Design Tokens](#design-tokens)
2. [Customer App — Home Screen](#customer-app--home-screen)
3. [Components Library](#components-library)
4. [Navigation & Routing](#navigation--routing)
5. [Responsive Behavior](#responsive-behavior)
6. [Edge Cases & Empty States](#edge-cases--empty-states)
7. [Accessibility Guidelines](#accessibility-guidelines)
8. [Animation & Motion](#animation--motion)

---

## Design Tokens

### Color Palette

| Token | Value | Usage | Notes |
|-------|-------|-------|-------|
| `color-primary` | #0066CC | CTAs, links, active states | Primary brand blue |
| `color-primary-dark` | #0052A3 | Hover state on primary | 15% darker |
| `color-primary-light` | #E6F0FF | Light backgrounds, badges | Low contrast for readability |
| `color-success` | #10B981 | Confirmations, success messages | Green for "order confirmed" |
| `color-success-dark` | #059669 | Hover state on success | Darker green |
| `color-warning` | #F59E0B | Alerts, stock warnings | Amber for "low stock" |
| `color-danger` | #EF4444 | Destructive actions, errors | Red for cancel/refund |
| `color-gray-50` | #F9FAFB | Lightest backgrounds | Off-white |
| `color-gray-100` | #F3F4F6 | Card backgrounds, dividers | Very light gray |
| `color-gray-200` | #E5E7EB | Borders, inactive states | Light gray border |
| `color-gray-300` | #D1D5DB | Disabled inputs | Medium-light gray |
| `color-gray-500` | #6B7280 | Secondary text | Medium gray |
| `color-gray-700` | #374151 | Body text | Dark gray |
| `color-gray-900` | #111827 | Headings, primary text | Near black |
| `color-red-50` | #FEF2F2 | Error backgrounds | Light red tint |
| `color-green-50` | #F0FDF4 | Success backgrounds | Light green tint |

### Typography

| Token | Size | Weight | Family | Usage | Line Height |
|-------|------|--------|--------|-------|------------|
| `heading-xxl` | 28px | 600 | Roboto | Page titles | 1.2 |
| `heading-xl` | 24px | 600 | Roboto | Section headers | 1.2 |
| `heading-lg` | 20px | 600 | Roboto | Card titles | 1.3 |
| `heading-md` | 16px | 600 | Roboto | Subheadings | 1.4 |
| `heading-sm` | 14px | 600 | Roboto | Minor titles | 1.4 |
| `body-lg` | 16px | 400 | Roboto | Body text, product names | 1.6 |
| `body-md` | 14px | 400 | Roboto | Secondary text, labels | 1.5 |
| `body-sm` | 12px | 400 | Roboto | Hints, timestamps | 1.4 |
| `caption` | 11px | 400 | Roboto | Smallest text | 1.3 |
| `button` | 14px | 600 | Roboto | Button text | 1.4 |

### Spacing

| Token | Value | Usage |
|-------|-------|-------|
| `spacing-xs` | 4px | Micro gaps |
| `spacing-sm` | 8px | Component padding, small gaps |
| `spacing-md` | 12px | Standard padding, gaps |
| `spacing-lg` | 16px | Section padding, card gaps |
| `spacing-xl` | 20px | Large sections |
| `spacing-2xl` | 24px | Major section spacing |
| `spacing-3xl` | 32px | Screen-level spacing |

### Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `radius-sm` | 4px | Input fields, small buttons |
| `radius-md` | 8px | Cards, chips, standard components |
| `radius-lg` | 12px | Large cards, modals |
| `radius-full` | 999px | Circular elements, pills |

### Shadows

| Token | Value | Usage |
|-------|-------|-------|
| `shadow-sm` | 0 1px 2px rgba(0,0,0,0.08) | Subtle elevation |
| `shadow-md` | 0 4px 6px rgba(0,0,0,0.12) | Standard cards, buttons |
| `shadow-lg` | 0 8px 16px rgba(0,0,0,0.15) | Modals, floating elements |
| `shadow-xl` | 0 20px 25px rgba(0,0,0,0.18) | Dropdowns, high elevation |

---

## Customer App — Home Screen

### Overview

Single-shop grocery storefront. Users browse products, add to cart, and place orders. The screen combines promotional banners with a scrollable product grid. Real-time inventory and pricing updates sync from Firestore.

**Key user goals:**
- Quickly find products
- See promotional offers
- Add items to cart
- Check wallet balance
- Place voice orders

### Layout & Grid

**Safe Area:** Full screen minus status bar (top) and bottom navigation (bottom)  
**Grid System:** 2-column product grid on mobile (width ≥ 375px)  
**Scrollable sections:** banners carousel (horizontal), products grid (vertical)  
**Bottom padding:** 80px (to clear bottom navigation bar, which is position:fixed)

### Screen Sections

#### 1. Header / Top Bar

**Height:** 56px  
**Background:** `color-gray-50`  
**Border:** 1px bottom, `color-gray-200`  
**Padding:** `spacing-md` (12px) left/right, center vertically

| Element | Spec |
|---------|------|
| Location badge (left) | Font: `body-sm`, color: `color-gray-500`, text: "Baran" or location name |
| Search bar (center) | Width: full - 24px (padding), Height: 40px, Radius: `radius-md`, Border: 1px `color-gray-200`, Icon (left): search icon 18px, Placeholder: "Search 'Telecall'" |
| Search bar hover | Background: `color-gray-100`, Border: `color-primary` |
| Search bar active/focus | Border: 2px `color-primary`, shadow: `shadow-sm` |

---

#### 2. Promotional Banners Carousel

**Height:** 120px  
**Padding:** `spacing-lg` horizontal  
**Scroll behavior:** Horizontal snap-scroll (paging)  
**Visible items:** ~1.2 cards (cards peek on right edge to hint scroll)

| Element | Spec |
|---------|------|
| Card dimensions | Width: calc(100vw - 32px), Height: 100% |
| Card background | Solid color (green #10B981, orange #F97316, blue #0066CC) |
| Card radius | `radius-lg` (12px) |
| Card padding | `spacing-lg` (16px) |
| Card shadow | `shadow-md` |
| **Variant: Green (FREE Delivery)** | Background: `#10B981` |
| Icon (top-left) | Truck icon, 24px, white, 40px circle background `rgba(255,255,255,0.2)` |
| Title (top-right) | "FREE Delivery", font: `heading-sm`, color: white, weight: 600 |
| Subtitle | "On all orders above ₹300", font: `body-sm`, color: `rgba(255,255,255,0.9)` |
| **Variant: Orange (First Order OFF)** | Background: `#F97316`, icon: gift, title: "First Order ₹50 OFF" |
| **Variant: Blue (Speak & Shop)** | Background: `#0066CC`, icon: mic, title: "Speak & Shop" |
| Card tap | Navigates to offer details (if clickable) or vibrates (if decorative) |
| Card active state | Scale: 0.98, opacity: 0.9 while pressed |

**Edge case:** If only 1 banner, remove scroll hint (don't show peek). If 0 banners, collapse section entirely.

---

#### 3. Quick Action Tabs

**Layout:** 4 equally-spaced horizontal tabs below banners  
**Height:** 80px (icon + label)  
**Padding:** `spacing-md` top/bottom, tabs evenly distributed  
**Background:** `color-gray-50`

| Tab | Icon | Label | Tap Behavior |
|-----|------|-------|--------------|
| Voice Order | Microphone (24px) | Voice Order | Open voice order sheet |
| Buy Again | Refresh (24px) | Buy Again | Show recent orders |
| Smart Kitchen | Lightbulb (24px) | Smart Kitchen | Recipes feature |
| Wallet | Wallet (24px) | Wallet | Show balance & history |

**Icon + Label Spec:**
- Icon: 24px, color: `color-gray-500`
- Label: `body-sm`, color: `color-gray-700`
- Tap area: full 80px box (minimum 48px touch target, centered)
- Hover state: Icon → `color-primary`, background: transparent (no bg change)
- Active state: Icon → `color-primary`, Label → `color-primary`

---

#### 4. "Essentials" / Product Section Header

**Layout:** Row with title (left) and "See All" link (right)  
**Padding:** `spacing-lg` (16px) left/right, `spacing-md` top/bottom  
**Title:** "Essentials from your area", font: `heading-md`, color: `color-gray-900`  
**See All link:** font: `body-md`, color: `color-primary`, tap navigates to category

---

#### 5. Product Grid

**Columns:** 2 (mobile ≤ 600px)  
**Column spacing:** `spacing-md` (12px)  
**Row spacing:** `spacing-lg` (16px)  
**Padding:** `spacing-lg` (16px) left/right

Each product card is a separate component (see below).

---

### Component: Product Card

**Dimensions:** 100% column width (responsive)  
**Padding:** None (uses grid spacing)  
**Radius:** `radius-lg` (12px)  
**Background:** `color-gray-50`  
**Border:** 1px `color-gray-200`  
**Shadow:** `shadow-sm`

#### Product Card Sections

**1. Image Section**
- Height: 140px
- Background: `color-gray-200` (placeholder)
- Radius: `radius-lg` (top corners only)
- Cover fit: object-fit center
- Low stock overlay: Semi-transparent red band at bottom if stock < 5

**2. Content Section**
- Padding: `spacing-md` (12px)

| Element | Spec |
|---------|------|
| Product name | Font: `body-md`, weight: 600, color: `color-gray-900`, 2-line ellipsis max |
| Weight/qty | Font: `body-sm`, color: `color-gray-500`, e.g., "1 kg" |
| Price (₹) | Font: `heading-sm`, weight: 600, color: `color-primary` |

**3. Action Section**
- Padding: `spacing-md` (12px), top border: 1px `color-gray-200`
- Two variants:

**Variant A: Out of Stock**
| Element | Spec |
|---------|------|
| Button text | "Out of Stock", font: `body-md`, color: `color-gray-500` |
| Button disabled | Background: `color-gray-100`, cursor: not-allowed |

**Variant B: In Stock (Default)**
| Element | Spec |
|---------|------|
| Quantity input (left) | Width: 50px, height: 40px, border: 1px `color-gray-200`, radius: `radius-sm` |
| Input format | Center-aligned number, "-" button (left), "+" button (right) |
| Input hover | Border: `color-primary` |
| Input focus | Border: 2px `color-primary`, shadow: `shadow-sm` |
| Input disabled | Background: `color-gray-100`, color: `color-gray-300` |
| ADD button (right) | Width: calc(100% - 50px - 8px), height: 40px |
| ADD button style | Background: `color-primary`, text: white, font: `button` weight: 600 |
| ADD button hover | Background: `color-primary-dark` |
| ADD button active | Scale: 0.98, shadow: inset `shadow-md` |
| ADD button disabled | Background: `color-gray-300`, cursor: not-allowed |

**Quantity input behavior:**
- Min: 0 (but disables ADD if 0)
- Max: stock quantity (or 999)
- Increment/decrement: ±1 per tap
- Long-press (>500ms): continuous increment/decrement (accessible alternative to swipe)

**Card tap gesture:**
- **Tap on image:** Navigate to product detail
- **Tap on name/price:** Navigate to product detail
- **Tap quantity field:** Focus input (mobile keyboard appears)
- **Tap ± buttons:** Increment/decrement
- **Tap ADD:** Add to cart (no navigation)

**Card states:**

| State | Appearance |
|-------|------------|
| Default | Border: `color-gray-200`, shadow: `shadow-sm` |
| Hover (desktop) | Border: `color-primary`, shadow: `shadow-md`, scale: 1.02 |
| Tap (mobile) | Opacity: 0.8, scale: 0.98 |
| Loading (after ADD tap) | ADD button shows spinner, quantity frozen |
| Success (after ADD) | ADD button blinks green (`color-success`) 500ms, then reverts |
| Error (failed to add) | ADD button shows red error icon, tooltip "Failed to add" |

---

### Component: Bottom Navigation Bar

**Position:** Fixed bottom, z-index: 10  
**Height:** 56px  
**Background:** `color-gray-50`  
**Border:** 1px top, `color-gray-200`  
**Safe area:** +16px bottom padding on devices with home indicator

| Tab | Icon | Label | Active Indicator |
|-----|------|-------|-----------------|
| Home | Home (24px) | Home | Bottom border 3px `color-primary` |
| Search | Search (24px) | Search | Bottom border 3px `color-primary` |
| Orders | Clipboard (24px) | Orders | Bottom border 3px `color-primary` |
| Profile | User (24px) | Profile | Bottom border 3px `color-primary` |

**Tab spec:**
- Width: 25% each
- Height: full (56px)
- Icon color (inactive): `color-gray-500`
- Icon color (active): `color-primary`
- Label: `body-sm`, hidden on mobile (<480px), shown on tablet+
- Tap area: full width (48px min touch target, centered within 25%)

---

## Components Library

### 1. Button Component

#### Variant: Primary (CTA, solid)

| State | Background | Text | Border | Shadow |
|-------|------------|------|--------|--------|
| Default | `color-primary` | white | none | `shadow-md` |
| Hover | `color-primary-dark` | white | none | `shadow-lg` |
| Active/Press | `color-primary-dark` | white | none | inset `shadow-md` |
| Disabled | `color-gray-300` | `color-gray-500` | none | none |
| Loading | `color-primary` | spinner (white) | none | `shadow-md` |

**Sizing:**
- Height: 44px (default), 40px (compact), 48px (large)
- Padding: `spacing-md` left/right (12px)
- Radius: `radius-md` (8px)
- Font: `button` (14px, weight 600)

#### Variant: Secondary (outline)

| State | Background | Text | Border | Shadow |
|-------|------------|------|--------|--------|
| Default | transparent | `color-primary` | 1px `color-primary` | none |
| Hover | `color-primary-light` | `color-primary` | 1px `color-primary` | `shadow-sm` |
| Active | `color-primary-light` | `color-primary` | 1px `color-primary-dark` | inset `shadow-sm` |
| Disabled | transparent | `color-gray-300` | 1px `color-gray-300` | none |

#### Variant: Tertiary (text-only)

| State | Background | Text | Border | Shadow |
|-------|------------|------|--------|--------|
| Default | transparent | `color-primary` | none | none |
| Hover | `color-gray-100` | `color-primary` | none | none |
| Active | `color-gray-200` | `color-primary-dark` | none | none |
| Disabled | transparent | `color-gray-300` | none | none |

#### Variant: Danger (destructive)

| State | Background | Text | Border |
|-------|------------|------|--------|
| Default | transparent | `color-danger` | 1px `color-danger` |
| Hover | `color-red-50` | `color-danger` | 1px `color-danger` |
| Active | `color-red-50` | `color-danger` | 1px `color-danger` |
| Disabled | transparent | `color-gray-300` | 1px `color-gray-300` |

#### Button behavior:
- Tap feedback: Haptic vibration (if supported)
- Minimum tap target: 48×48px
- Disabled state: `opacity: 0.6`, `cursor: not-allowed`, no interaction
- Loading state: Show spinner overlaid on button, disable interaction, preserve width

---

### 2. Input Field Component

**Height:** 44px  
**Padding:** `spacing-md` (12px) left/right  
**Radius:** `radius-sm` (4px)  
**Font:** `body-md`

| State | Background | Text | Border | Cursor |
|-------|-----------|------|--------|--------|
| Default | `color-gray-50` | `color-gray-900` | 1px `color-gray-200` | text |
| Hover | `color-gray-100` | `color-gray-900` | 1px `color-primary` | text |
| Focus | `color-gray-50` | `color-gray-900` | 2px `color-primary` | text |
| Disabled | `color-gray-100` | `color-gray-300` | 1px `color-gray-300` | not-allowed |
| Error | `color-gray-50` | `color-gray-900` | 2px `color-danger` | text |

**Placeholder:** `color-gray-500`, font: `body-md`  
**Focus shadow:** `shadow-sm` in `color-primary` with 0.1 opacity

---

### 3. Chip Component

**Height:** 32px  
**Padding:** `spacing-md` left/right (12px)  
**Radius:** `radius-full` (999px)  
**Font:** `body-sm`

| State | Background | Text | Border |
|-------|-----------|------|--------|
| Default | `color-gray-100` | `color-gray-700` | none |
| Active | `color-primary` | white | none |
| Hover | `color-gray-200` | `color-gray-700` | none |
| Disabled | `color-gray-100` | `color-gray-300` | none |

**With close icon:**
- Icon (right): X, 16px, `color-gray-500`
- Tap close: Remove chip with fade-out animation (200ms)

---

### 4. Badge Component

**Height:** Auto (min 24px)  
**Padding:** `spacing-sm` left/right (8px), `spacing-xs` top/bottom (4px)  
**Radius:** `radius-sm` (4px)  
**Font:** `caption` (11px, weight 600)

| Variant | Background | Text |
|---------|-----------|------|
| Info | `color-primary-light` | `color-primary` |
| Success | `color-green-50` | `color-success` |
| Warning | `#FEF3C7` | `#B45309` (amber-700) |
| Danger | `color-red-50` | `color-danger` |

**Common usage:** Stock status ("Low stock"), order status ("Delivered"), promotions ("New")

---

### 5. Toast / Snackbar Component

**Position:** Bottom center, above navigation bar  
**Dimensions:** Max-width 320px, auto height  
**Padding:** `spacing-md` (12px)  
**Radius:** `radius-md` (8px)  
**Font:** `body-md`  
**Duration:** 3s (auto-dismiss), can be dismissed manually

| Type | Background | Icon | Text Color |
|------|-----------|------|-----------|
| Info | `color-primary` | info icon (16px) | white |
| Success | `color-success` | checkmark (16px) | white |
| Warning | `color-warning` | alert (16px) | white |
| Error | `color-danger` | X (16px) | white |

**Animation:**
- Entry: Slide up + fade in (250ms, ease-out)
- Exit: Slide down + fade out (250ms, ease-in)

---

## Navigation & Routing

### Screen Hierarchy

```
Root
├── Auth (if not logged in)
│   ├── Login
│   ├── Google Sign-In
│   └── OTP Verification
├── Customer App (logged in)
│   ├── Home (default)
│   ├── Search
│   ├── Orders (Order History)
│   ├── Profile
│   ├── Product Detail
│   ├── Cart
│   ├── Checkout
│   └── Order Confirmation
├── Owner App
├── Employee App
└── Delivery App
```

### Navigation Bar Behavior

**Bottom navigation (Customer App):**
- Always visible on Home, Search, Orders, Profile
- Hidden during: Checkout, Payment, Product Detail (full-screen)
- Transitions: Fade in/out (200ms)

**Back button:**
- Always visible on screens other than Home
- Position: Top-left, 24px icon, 48px tap target
- Behavior: Pop to previous route

---

## Responsive Behavior

### Breakpoints

| Breakpoint | Width | Device | Adjustments |
|-----------|-------|--------|------------|
| Mobile | < 480px | Phone (portrait) | Default layout, 1-column product grid |
| Mobile Landscape | 480-768px | Phone (landscape) | 2-column product grid, condensed header |
| Tablet | 768-1024px | iPad (portrait) | 3-column product grid, wider padding |
| Desktop | > 1024px | Web / iPad (landscape) | 4-column grid, centered max-width (1200px) |

### Product Grid Adjustments

| Breakpoint | Columns | Card Width | Gap |
|-----------|---------|-----------|-----|
| < 480px | 2 | calc(50% - 6px) | 12px |
| 480-768px | 2 | calc(50% - 6px) | 12px |
| 768-1024px | 3 | calc(33.33% - 8px) | 12px |
| > 1024px | 4 | calc(25% - 9px) | 12px |

### Header Adjustments

| Breakpoint | Search bar | Location | Style |
|-----------|----------|----------|-------|
| < 480px | 100% width (minus padding) | Small badge | Minimal |
| 480-1024px | 70% width | Side label | Compact |
| > 1024px | Centered, max 400px | Prominent | Full |

### Safe Areas

- **Top:** 44px (status bar) + 12px padding = 56px header total
- **Bottom:** 56px (nav bar) on mobile, hidden on desktop
- **Left/Right:** 16px padding on mobile, 24px on tablet+

---

## Edge Cases & Empty States

### 1. Empty State — No Products

**Scenario:** Category has no products OR search returned no results

**Layout:**
- Center icon (cart with X, 64px, `color-gray-300`)
- Headline: "No products available", font: `heading-md`, color: `color-gray-700`
- Subheading: "Check back soon or try another category", font: `body-md`, color: `color-gray-500`
- CTA button: "Back to home", variant: primary

**Positioning:** Vertical center of scrollable content area

---

### 2. Empty State — Cart

**Scenario:** User cart is empty

**Layout:**
- Icon: Shopping cart (64px, `color-gray-300`)
- Headline: "Your cart is empty", font: `heading-md`
- Subheading: "Add items to get started", font: `body-md`
- CTA: "Start shopping" (primary button)

---

### 3. Empty State — Orders

**Scenario:** User has no order history

**Layout:**
- Icon: Package (64px, `color-gray-300`)
- Headline: "No orders yet", font: `heading-md`
- Subheading: "Your future orders will appear here", font: `body-md`
- CTA: "Continue shopping" (primary button)

---

### 4. Loading State — Product Grid

**Scenario:** Products are fetching

**Layout:** Skeleton loader
- Show 6 skeleton cards (2 × 3 grid)
- Each card: gray placeholder for image (140px height), 2-line title, price bar
- Animation: Pulse opacity 0.5–1.0 over 1.5s (ease-in-out loop)

**Duration:** Show skeletons for 300ms–2s, then replace with real data or error

---

### 5. Loading State — Add to Cart

**Scenario:** User taps ADD button, awaiting backend response

**Behavior:**
- Button text → spinner (animated circle, white 16px)
- Button disabled (no re-taps)
- Quantity input disabled
- Toast appears: "Adding to cart…" (info variant)

**Duration:** 500ms–3s (backend response dependent)

**Success:** Toast → "Added to cart" (success variant, 2s auto-dismiss)  
**Error:** Toast → "Failed to add. Try again." (error variant, persistent until dismissed)

---

### 6. Loading State — Image Lazy Load

**Scenario:** Product image slow to load

**Placeholder:** Gray background (`color-gray-200`)  
**Fade-in animation:** 300ms (ease-out)  
**Fallback (failed):** Icon (broken image, 32px, `color-gray-500`) + placeholder text

---

### 7. Long Text Truncation

**Product name (2-line max):**
- Font: `body-md`
- Line height: 1.5
- Max height: ~45px
- Overflow: Ellipsis on 2nd line
- Example: "Fresh Organic Potatoes from Local Farms" → "Fresh Organic Potatoes from..."

**Price label (should not wrap):**
- Font: `heading-sm`
- Single line, no ellipsis (always fits)

---

### 8. Low Stock Warning

**Condition:** Product quantity < 5 units

**Visual indicator:** Red overlay on bottom of product image
- Height: 24px
- Background: `rgba(239, 68, 68, 0.9)` (red with transparency)
- Text: "Only 3 left", font: `caption`, color: white, centered
- Icon (left): Alert triangle (12px), white

---

### 9. Out of Stock

**Condition:** Product quantity = 0

**Visual:**
- Product card gets `opacity: 0.6`
- Image shows overlay: "Out of Stock" badge centered
- Badge: Background: `color-gray-900`, Text: white, Radius: `radius-md`
- Quantity input hidden
- ADD button replaced with "Out of Stock" (disabled tertiary variant)

---

### 10. Network Error

**Scenario:** Failed to load products OR failed to add to cart

**Layout (inline):**
- Error card in grid position
- Icon: Warning triangle (32px, `color-danger`)
- Text: "Failed to load products", font: `body-md`, color: `color-danger`
- Action: "Retry" button (secondary variant)

**Toast (after action):**
- Type: Error
- Message: "Something went wrong. Check your connection and try again."
- Action: Dismiss button

---

### 11. Promo Banner — Single Item

**Condition:** Only 1 promotional banner available

**Layout:**
- Remove horizontal scroll hint (no peek on right)
- Banner still takes full width
- Auto-disable snap-scroll pagination indicators

---

### 12. No Location Detected

**Scenario:** User location permission denied or unavailable

**Header location badge:**
- Text: "Location" (instead of city name)
- Tap opens location permission settings

---

## Accessibility Guidelines

### 1. Semantic HTML / Widget Roles

| Component | Role | ARIA |
|-----------|------|------|
| Primary button | `button` | `aria-label: "Add {product} to cart"` |
| Quantity increment | `button` | `aria-label: "Increase quantity"` |
| Product card | `article` | `aria-label: "{product name} - ₹{price}"` |
| Input field | `textbox` | `aria-label: "Search products"` |
| Bottom nav tab | `button` / link | `aria-label: "Go to {tab name}"`, `aria-current: "page"` (active) |
| Image | `img` | `alt: "{product name} image"` (never empty) |
| Icon-only | `button` | `aria-label: "Voice order"` (never empty aria-label) |

---

### 2. Focus Management

**Focus order (Home screen):**
1. Search bar
2. Location dropdown (if present)
3. First banner
4. Quick action tabs (in order: Voice, Buy, Kitchen, Wallet)
5. First product card (image, then quantity, then ADD)
6. Next product cards in reading order (left-to-right, top-to-bottom)
7. Bottom navigation tabs

**Focus indicator:**
- Outline: 2px solid `color-primary`
- Offset: 2px from element
- Visible on all interactive elements
- No `:focus { outline: none }`

---

### 3. Color Contrast

| Element | Foreground | Background | Contrast Ratio | WCAG Level |
|---------|-----------|-----------|-----------------|-----------|
| Button text (primary) | white | `color-primary` (#0066CC) | 8.4:1 | AAA |
| Body text | `color-gray-900` (#111827) | `color-gray-50` (#F9FAFB) | 18.5:1 | AAA |
| Secondary text | `color-gray-500` (#6B7280) | `color-gray-50` (#F9FAFB) | 6.8:1 | AA |
| Disabled text | `color-gray-300` (#D1D5DB) | `color-gray-100` (#F3F4F6) | 2.1:1 | Fails |
| Low stock badge | `color-danger` (#EF4444) | `color-red-50` (#FEF2F2) | 4.5:1 | AA |

**Guideline:** Never use disabled text in critical paths. If disabled state is permanent, use lighter variant text or hide the element.

---

### 4. Keyboard Navigation

**Tab key:**
- Tab forward through all interactive elements in logical order
- Shift+Tab backward
- Enter / Space to activate buttons
- Arrow keys (↑ ↓) to navigate product grid (optional but recommended)
- Escape to close modals/bottom sheets

**Mobile screen reader (VoiceOver / TalkBack):**
- All buttons: "Double tap to {action}"
- Product card: Announce as a group: "{Name}, ₹{Price}, Quantity selector, Add button"
- Quantity input: "Quantity input, current value {N}"

---

### 5. Text Sizing & Readability

- Minimum font size: 12px (never smaller)
- Line height: ≥ 1.5 for body text
- Paragraph max-width: 60 characters (optimal reading width)
- No text with low contrast (see Color Contrast table above)

---

### 6. Icons & Images

**Alt text rules:**
- Decorative icons (e.g., cart icon in tab): `alt=""`, `aria-hidden="true"`
- Meaningful images (product photos): `alt: "{product name} - {descriptor}"` (e.g., "Fresh Organic Potatoes - 1kg")
- Button icons (e.g., back, menu): `aria-label` with descriptive text

**Icon sizing:**
- Minimum tap target: 44×44px (iOS), 48×48px (Android)
- Icon visual size: 16–24px within the tap target
- Never size icons < 16px if they're the sole affordance

---

### 7. Motion & Animations

**Respect `prefers-reduced-motion`:**

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0ms !important;
  }
}
```

**Avoid:**
- Parallax scrolling
- Auto-playing videos (without mute)
- Rapid flashing (> 3 flashes per second)
- Infinite animations (always provide a stop/pause option)

---

### 8. Dark Mode Support

**System setting:** Follow device dark mode preference  
**Toggle (optional):** Settings → Dark mode (on/off/system)

**Dark mode color adjustments:**

| Light Mode | Dark Mode Replacement |
|-----------|----------------------|
| `color-gray-50` (#F9FAFB) | #1F2937 |
| `color-gray-900` (#111827) | #F9FAFB |
| `color-gray-100` (#F3F4F6) | #111827 |
| `color-primary` (#0066CC) | #3B82F6 (lighter) |

**Ensure contrast ratios still meet AA/AAA in dark mode.**

---

## Animation & Motion

### Transition Speeds

| Interaction | Duration | Easing | Example |
|------------|----------|--------|---------|
| Micro (UI feedback) | 150ms | ease-out | Button press, icon change |
| Standard (state change) | 250ms | ease-out | Tab switch, modal open |
| Macro (page transition) | 300ms | ease-out | Screen slide-in |
| Slow (emphasis) | 500ms | ease-in-out | Cart confirmation pulse |

### Specific Animations

#### 1. Product Card Tap

**Trigger:** User taps card  
**Effect:** Scale down 0.95, opacity 0.8  
**Duration:** 100ms  
**Easing:** ease-out

**Release:**
- **ADD tapped:** Scale back to 1.0, opacity 1.0, then pulse green (500ms)
- **Other tap:** Scale back to 1.0, opacity 1.0, navigate

---

#### 2. Button Hover (Desktop)

**Trigger:** Mouse hover  
**Effect:** Background lighten, shadow increase, subtle scale (1.02)  
**Duration:** 150ms  
**Easing:** ease-out

**Mobile:** Skip hover, only show on `:active` (tap)

---

#### 3. Add to Cart Success

**Trigger:** ADD button tapped, backend confirms  
**Effect:**
1. Button spinner completes (500ms)
2. Button background pulses green 2× (200ms per pulse)
3. Toast appears: "Added to cart" (slide up 250ms)
4. Button reverts to normal after 1s

---

#### 4. Product Image Fade-In

**Trigger:** Image loaded from network  
**Effect:** Opacity 0 → 1  
**Duration:** 300ms  
**Easing:** ease-out  
**Placeholder:** Gray background visible during load

---

#### 5. Skeleton Pulse (Loading State)

**Trigger:** Products fetching  
**Effect:** Skeleton cards pulse opacity  
**Duration:** 1.5s loop  
**Easing:** ease-in-out  
**Opacity range:** 0.5–1.0

---

#### 6. Modal / Bottom Sheet Slide-Up

**Trigger:** Open cart, settings, etc.  
**Effect:** Slide from bottom, fade-in overlay  
**Duration:** 300ms  
**Easing:** ease-out  
**Overlay:** Background darkens to rgba(0, 0, 0, 0.3)

**Close:** Reverse animation, slide down 250ms

---

#### 7. Quantity Input Increment/Decrement

**Trigger:** Tap + or −  
**Effect:** Number briefly scales up (1.1) then back to 1.0  
**Duration:** 100ms  
**Easing:** ease-out

---

#### 8. Tab Switch (Bottom Navigation)

**Trigger:** Tap different tab  
**Effect:**
- Old tab icon fades out (100ms)
- New tab icon fades in (150ms)
- Bottom border indicator slides to new tab (250ms, ease-out)
- Screen content fades (150ms) or slides (250ms depending on direction)

---

### Accessibility: Motion Alternatives

**For users with `prefers-reduced-motion: reduce`:**
- Remove all scale/translate animations
- Keep fade-in/fade-out opacity changes (essential for visibility)
- Disable parallax, infinite loops
- Keep interactive feedback (button press, tab switch) instantaneous

---

## Implementation Notes

### Flutter Specifics

1. **Safe Areas:** Use `SafeArea` widget to respect status bar and home indicator
2. **Product grid:** Use `GridView.builder()` with `SliverGridDelegateWithFixedCrossAxisCount`
3. **Infinite scroll:** Implement `PageView` for banner carousel with `PageController`
4. **Loading state:** Use `Shimmer` package for skeleton loaders
5. **Local images:** Cache with `CachedNetworkImage` from `cached_network_image` package
6. **Bottom nav:** Use `BottomNavigationBar` or `NavigationBar` (Material 3)
7. **Focus management:** Wrap inputs with `Focus` widget, manage `FocusNode`
8. **Accessibility:** Use `Semantics` widget for screen reader labels

### Figma → Flutter Flow

1. **Export**: Design tokens as JSON (colors, spacing, typography)
2. **Code generation:** Use `flutter_gen` to auto-generate Dart constants
3. **Component mapping:** Each Figma component → Dart widget class
4. **Testing:** Verify responsive breakpoints with `testWidgets()` on emulators/devices

### Performance

- **Image optimization:** Compress to < 100KB per product image
- **Lazy loading:** Load products as user scrolls (pagination or infinite scroll)
- **Caching:** Cache product images locally (7-day expiration)
- **Firestore sync:** Batch updates, use `StreamBuilder` for real-time UI
- **Bundle size:** Keep asset bundle < 50MB

---

## Sign-Off Checklist

Before handing off to development:

- [ ] All color tokens defined and verified for contrast (WCAG AA/AAA)
- [ ] All typography tokens tested on mobile (minimum 12px)
- [ ] All button states (default, hover, active, disabled, loading) specified
- [ ] Edge cases for empty, loading, error states designed
- [ ] Responsive breakpoints tested on 3+ device sizes
- [ ] Focus order and ARIA labels documented for all interactive elements
- [ ] Animation speeds and easings reviewed with team
- [ ] Accessibility manual test passed (keyboard nav, screen reader, color contrast)
- [ ] Dark mode colors verified
- [ ] Designer + Developer sign-off completed

---

**Spec Version:** 1.0  
**Last Updated:** 2026-07-09  
**Next Review:** After Phase 1 launch
