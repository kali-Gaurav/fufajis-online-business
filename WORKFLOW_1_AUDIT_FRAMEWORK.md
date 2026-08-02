# Workflow 1: Product Discovery - Complete Audit Framework

**Workflow:** Product Discovery (Home, Categories, Search, Product View)
**Status:** Ready for Audit
**Version:** 1.0
**Updated:** 2026-07-07

---

## Executive Summary

This document guides 8 parallel audit teams through a comprehensive review of the Product Discovery workflow. Each team focuses on a specific dimension of quality.

**Workflow Scope:**
```
Open Home Screen
    ↓
Load Categories
    ↓
Load Products
    ↓
Browse/Search
    ↓
Select Product
    ↓
Choose Quantity
    ↓
Add to Cart ← WORKFLOW ENDS HERE
```

---

## Team A: Product Experience

### Objective
Ensure the customer journey is obvious, intuitive, and friction-free.

### Questions to Answer

1. **Discovery Clarity**
   - Is it obvious how to find products?
   - Can a first-time user understand the categories?
   - Is search discoverable?
   - [ ] Document your answers

2. **Navigation Flow**
   - Can user go: Home → Category → Product → Cart without getting lost?
   - Are back buttons present everywhere?
   - Is there any dead-end screen?
   - [ ] List any dead ends found

3. **First-Time User Journey**
   - Simulate first app use
   - Can a 65-year-old understand it?
   - Where would they get stuck?
   - Can they add an item in < 2 minutes?
   - [ ] Document friction points

4. **Common Tasks**
   - Browse all products: _____ taps required
   - Search for onion: _____ taps required
   - Add item to cart: _____ taps required
   - [ ] Count taps for each

5. **Hesitation Points**
   - Where might a user hesitate?
   - What questions would they ask?
   - Examples: "Is this in stock?", "What's the total price?", "Can I modify later?"
   - [ ] List hesitations and solutions

### Deliverables

**A1. Current User Journey Map**
Create a visual/textual map showing actual user path from Home to Cart.

```
Example Format:

Screen → Next Screen → Action → Problem (if any)

Home
  → Tap "Vegetables"
  → Category Screen loads
  → User sees onion
  → Tap onion
  → Product View expands
  → Tap [Add to Cart]
  → Confirmation appears
  → Tap [Continue Shopping]
  → Returns to Home
  → Tap Cart
  → Cart shows 1 item ✓
```

**A2. Friction Audit**
Rate each screen for friction:

| Screen | Friction (1-5) | Issue | Solution |
|--------|----------------|-------|----------|
| Home | 2 | Categories unclear | Add category descriptions |
| Search | 3 | No empty state msg | Add "Try searching 'onion'" |
| Product View | 1 | Clear interface | No changes |

**A3. Hesitation Map**
Map where users hesitate and why:

| Hesitation | Location | Root Cause | Fix |
|------------|----------|-----------|-----|
| Is this really in stock? | Product card | No stock indicator | Add "In Stock" badge |
| What's the price for 1 kg? | Product view | Multiple units confusing | Show ₹42/kg clearly |

**A4. Taps Analysis**
Document exact tap count for critical tasks:

```
Task: Browse all products and add 1 onion to cart

1. App launch → Home (1 tap, automatic)
2. Scroll down to see categories (1 gesture)
3. Tap "Vegetables" (1 tap)
4. Category loads → scroll to find onion (1 gesture)
5. Tap onion card (1 tap)
6. Product expands → see "Add to Cart" (0 taps, automatic)
7. Tap [Add to Cart] (1 tap)
8. Cart shows confirmation (0 taps, automatic)

TOTAL: 5 taps ✓ (Target: < 6 taps)
```

**A5. Comparison to Best-in-Class**
How does this compare to grocery apps you've used?

| Feature | Fufaji | Amazon Fresh | Local App | Rating |
|---------|--------|--------------|-----------|--------|
| Browse time to add item | 5 taps | 6 taps | 4 taps | Good |
| Search speed | 2 sec | 1 sec | 2 sec | Acceptable |
| Stock clarity | Clear | Very Clear | Vague | Good |

---

## Team B: UI/UX Design

### Objective
Ensure the interface is clean, accessible, and visually consistent.

### Audit Checklist

**B1. Visual Hierarchy**

- [ ] Most important element (Add button) is prominent
- [ ] Secondary elements (description) are smaller
- [ ] Least important elements (SKU, dates) are minimal
- [ ] Color contrast is sufficient (4.5:1)
- [ ] Icons are consistent throughout

**Screenshot:** Attach images and annotate hierarchy

```
┌────────────────────────┐
│ [BIGGEST] Product Name │ ← Primary
│                        │
│ [LARGE] Price          │ ← Primary
│                        │
│ [MEDIUM] Description   │ ← Secondary
│                        │
│ [SMALL] Unit: 1kg      │ ← Tertiary
│                        │
│ [BIGGEST] [Add Button] │ ← Call-to-Action
└────────────────────────┘
```

**B2. Spacing Analysis**

Measure actual padding/margins:

| Element | Top | Right | Bottom | Left | Ideal | Status |
|---------|-----|-------|--------|------|-------|--------|
| Card padding | 16px | 16px | 16px | 16px | 16px | ✓ |
| Title margin | 8px | 0 | 4px | 0 | 8px below | ? |
| Button margin | 8px | 0 | 0 | 0 | 16px top | ? |

**B3. Typography Analysis**

| Element | Font | Size | Weight | Color | Line Height |
|---------|------|------|--------|-------|-------------|
| Product Name | Inter | 18px | 600 | #1a1a1a | 1.4 |
| Price | Inter | 20px | 700 | #228B22 | 1.2 |
| Description | Inter | 14px | 400 | #666 | 1.5 |
| Unit | Inter | 12px | 400 | #999 | 1.4 |

**Requirements:**
- [ ] Body text: 16px minimum
- [ ] Touch targets: 18px minimum
- [ ] Headings: 20px+ 
- [ ] Line height: 1.4-1.6 for body
- [ ] No text smaller than 12px

**B4. Color Consistency**

Create a color palette audit:

| Color | Hex | Usage | App Consistency |
|-------|-----|-------|------------------|
| Primary Green | #228B22 | Price, Add button | ✓ |
| Dark Gray | #1a1a1a | Text | ✓ |
| Light Gray | #f5f5f5 | Backgrounds | ✓ |
| Error Red | #dc2626 | Out of stock | ? |
| Success | #16a34a | Order confirmed | ? |

**B5. Layout Consistency**

- [ ] All product cards have same dimensions
- [ ] All buttons have same height (48px)
- [ ] All inputs have same styling
- [ ] All modals center vertically
- [ ] All screens have consistent header/footer

**B6. Information Density**

Product Card Audit:

```
CURRENT:
┌──────────────────┐
│    [Image]       │ ← Good
├──────────────────┤
│ Fresh Onion      │ ← Name (necessary)
│ ₹42 / kg         │ ← Price (necessary)
│ In Stock: 150kg  │ ← Stock (necessary)
│ 500g / 1kg / 2kg │ ← Sizes (necessary)
│ [ Add ]          │ ← Action (necessary)
└──────────────────┘

RATING: Clean ✓
No unnecessary elements.
```

**B7. One-Hand Usability**

- [ ] All interactive elements reachable with thumb
- [ ] For 5" phone, is [Add] button bottom-right or center? ✓
- [ ] Back button [<] positioned consistently (top-left or swipe)
- [ ] No elements requiring bimanual interaction

**B8. Responsive Design**

Test on multiple screen sizes:

| Device | Size | Home | Category | Search | Product View |
|--------|------|------|----------|--------|--------------|
| iPhone 12 Mini | 5.4" | ✓ | ✓ | ✓ | ✓ |
| iPhone 14 | 6.1" | ✓ | ✓ | ✓ | ✓ |
| Galaxy A12 | 6.5" | ✓ | ✓ | ✓ | ✓ |
| Landscape | Varies | ? | ? | ? | ? |

### Deliverables

**B1. Visual Hierarchy Document**
Document every element's visual weight with screenshots.

**B2. Style Guide Audit**
Export/screenshot current style guide. Note gaps.

**B3. Design System Check**
- [ ] Do we have a consistent design system?
- [ ] Spacing scale defined?
- [ ] Typography scale defined?
- [ ] Component library defined?

**B4. Issues & Improvements**

```
Issue 1: Product cards too dense
  Location: Category Screen
  Severity: Medium
  Fix: Increase card padding from 12px to 16px
  Estimated impact: Better readability

Issue 2: Search bar not obvious
  Location: Home Screen
  Severity: Medium  
  Fix: Add "Search" icon and label
  Estimated impact: Better discoverability
```

---

## Team C: Functional Audit

### Objective
Verify every button works, every state is handled, and all flows complete successfully.

### Audit Checklist

**C1. Home Screen - Button Functionality**

| Button/Element | Action | Expected Behavior | Status |
|----------------|--------|-------------------|--------|
| Category item | Tap | Navigate to Category Screen, load products | ✓ / ✗ |
| Featured product | Tap | Show expanded product view | ✓ / ✗ |
| Search bar | Tap | Open Search Screen, focus input | ✓ / ✗ |
| Cart icon | Tap | Open Cart Screen (if items) or show "empty" | ✓ / ✗ |
| Account icon | Tap | Open Account/Settings | ✓ / ✗ |
| [Refresh] | Tap | Reload products, show spinner | ✓ / ✗ |

**Test**: Tap each button 5 times, verify consistency.

**C2. Category Screen - Button Functionality**

| Button/Element | Action | Expected Behavior | Status |
|----------------|--------|-------------------|--------|
| Back [<] | Tap | Return to Home, preserve scroll position (optional) | ✓ / ✗ |
| Product card | Tap | Expand product view, show quantity selector | ✓ / ✗ |
| [Add] button | Tap | Show quantity selector (or pack size first) | ✓ / ✗ |
| Sort dropdown | Select | Re-sort entire list, maintain state | ✓ / ✗ |
| Filter button | Tap | Open filter panel | ✓ / ✗ |
| Apply filters | Tap | Update product list, show count | ✓ / ✗ |

**C3. Search Screen - Button Functionality**

| Button/Element | Action | Expected Behavior | Status |
|----------------|--------|-------------------|--------|
| Search input | Type | Real-time results appear below | ✓ / ✗ |
| Recent search | Tap | Execute that search, show results | ✓ / ✗ |
| Clear [x] on recent | Tap | Remove that item from recent list | ✓ / ✗ |
| Clear All | Tap | Delete all recent searches | ✓ / ✗ |
| Product in results | Tap | Show expanded product view | ✓ / ✗ |
| [Add] from results | Tap | Show quantity selector | ✓ / ✗ |
| Back [<] | Tap | Return to Home, clear search | ✓ / ✗ |

**C4. Product View - State Testing**

**Pack Size Selector (if multiple packs)**

| Scenario | Current Behavior | Expected Behavior | Status |
|----------|------------------|-------------------|--------|
| No pack selected | ? | Show radio buttons, all unselected | ✓ / ✗ |
| Select pack 1kg | ? | Show 1kg selected, price updates | ✓ / ✗ |
| Cancel | ? | Return to browse, pack deselected | ✓ / ✗ |
| Select pack 2kg | ? | Show 2kg selected, price updates | ✓ / ✗ |

**Quantity Selector**

| Scenario | Current Behavior | Expected Behavior | Status |
|----------|------------------|-------------------|--------|
| QTY = 1 | ? | Show [-] 1 [+], [-] is gray/disabled | ✓ / ✗ |
| Tap [-] | ? | No change (already min) | ✓ / ✗ |
| Tap [+] | ? | QTY = 2, total price updates | ✓ / ✗ |
| QTY = Max | ? | Show [-] Max [+], [+] is gray/disabled | ✓ / ✗ |
| Tap [+] | ? | No change (at max) | ✓ / ✗ |
| [Add to Cart] | ? | Item added, show confirmation | ✓ / ✗ |

**C5. State Transitions**

Map every possible state:

```
Home Screen States:
  - Loading (spinner)
  - Loaded (products shown)
  - Empty (no products)
  - Offline (cached shown + "may be outdated")
  - Error (retry button)

Category Screen States:
  - Loading (skeleton loaders)
  - Loaded (products shown)
  - Empty (no products in category)
  - Filter Applied (X products match filters)
  - Sort Applied (sorted by: Price Low-High)

Search Screen States:
  - Empty (initial, show recent)
  - Typing (show live results)
  - No Results (show "0 results for 'xyz'")
  - Results Found (show products)
  - Offline (search cached recent only?)

Product View States:
  - Pack Size Selection (if needed)
  - Quantity Selection ([-] 1 [+])
  - Adding (spinner)
  - Success (show confirmation)
  - Error (show retry)
```

**C6. Error Handling**

Test each error scenario:

| Error | Trigger | Current Behavior | Expected Behavior | Status |
|-------|---------|------------------|-------------------|--------|
| Network timeout | Unplug internet | ? | Show error, offer retry | ✓ / ✗ |
| Server error (500) | Misconfigure API | ? | Show "Try again later", log error | ✓ / ✗ |
| Invalid response | Corrupt data | ? | Show error, don't crash | ✓ / ✗ |
| No products | Category empty | ? | Show "No products in this category" | ✓ / ✗ |
| Search no results | Search "xyz" | ? | Show "0 results, try 'abc'" | ✓ / ✗ |
| Out of stock | Item unavailable | ? | Show [Add] as disabled | ✓ / ✗ |

**C7. Navigation Paths**

Map all possible paths from each screen:

```
Home Screen →
  - Tap Category → Category Screen ✓
  - Tap Featured → Product View ✓
  - Tap Search → Search Screen ✓
  - Tap Cart → Cart Screen ✓
  - Tap Account → Account Screen ✓
  - Pull to refresh → Reload ✓

Category Screen →
  - Tap Product → Product View ✓
  - Tap Back → Home ✓
  - Tap Cart → Cart Screen ✓
  - Tap Sort → Reorder ✓
  - Tap Filter → Filter panel ✓
  - No dead ends ✓

Search Screen →
  - Type → Results ✓
  - Tap Result → Product View ✓
  - Tap Recent → Search again ✓
  - Tap Back → Home ✓
  - No dead ends ✓

Product View →
  - Select Qty → [Add] enabled ✓
  - Tap [Add] → Go to Cart or confirmation ✓
  - Tap Close/Cancel → Back to previous ✓
  - No dead ends ✓
```

### Deliverables

**C1. Functionality Matrix**
Create table showing every button and its current status.

**C2. Test Results Log**
Document results of testing each scenario.

**C3. Bug Report**
List every bug found, severity, and reproduction steps.

Example:
```
Bug #1: Sort dropdown doesn't update
  Severity: High
  Steps:
    1. Open Category Screen
    2. Tap "Sort by"
    3. Select "Price High to Low"
    4. Observe: Products still in original order
  Expected: Products sorted by price descending
  Actual: No change
  Fix: Check sort logic in bloc/provider
```

**C4. Missing Features Log**
List everything required but absent.

---

## Team D: Customer Psychology

### Objective
Understand customer decision-making and reduce friction.

### Questions to Answer

1. **Decision Points**
   - How many decisions must a customer make to add 1 item?
   - Can we reduce this?
   - Example: "Which product? Which pack size? How many?"
   - [ ] List all decisions

2. **Cognitive Load**
   - Is the screen showing too much information?
   - Can we hide less-critical info?
   - Example: Should we show "SKU: 12345" or just product name?
   - [ ] Identify info to hide

3. **Action Clarity**
   - Is it obvious what to do next?
   - Does every screen have a primary action?
   - Example: "Primary action: [Add to Cart]"
   - [ ] Verify primary actions on all screens

4. **Default Behaviors**
   - What's the most common action?
   - Should it be the default?
   - Example: Most customers add 1 unit, so start with Qty=1
   - [ ] List defaults to verify

5. **Progressive Disclosure**
   - Can we hide advanced options?
   - Example: Show basic [Add], hide pack sizes until needed
   - [ ] Identify what to hide initially

6. **Consistency**
   - Does similar action require same number of taps everywhere?
   - Example: "Add to Cart" should always be 1 tap
   - [ ] Verify consistency

### Deliverables

**D1. Decision Tree**
Map all decisions customer must make:

```
Customer opens app
  ↓
"What do I want to buy?"
  ↓ Decision 1: Browse vs Search
    ↓ Browse: Tap Category
    ↓ Search: Tap Search
  ↓
"Which product?"
  ↓ Decision 2: Product selection
  ↓
"How much do I need?"
  ↓ Decision 3a (if multiple packs): Which size?
  ↓ Decision 3b: Quantity
  ↓
"Add to cart?"
  ↓ Decision 4: Confirm
  ↓
✓ Item added
```

**Count**: 4 major decisions

**Goal**: Reduce to 2-3 if possible.

**D2. Cognitive Load Audit**

Rate each screen:

| Screen | Load (1-5) | Issue | Solution |
|--------|-----------|-------|----------|
| Home | 2 | Clean, just categories | Good |
| Category | 3 | Many products visible | Add pagination |
| Product View | 2 | Clear hierarchy | Good |

**D3. Friction to Remove**

```
Friction 1: Customer doesn't know if available
  Location: Product card
  Impact: Adds hesitation
  Solution: Show "In Stock" badge prominently

Friction 2: Pack size selection feels complicated
  Location: Product View
  Impact: Takes extra taps
  Solution: Default to most popular pack size, make selector secondary
```

**D4. Default Actions**

```
Product Card Default: Qty = 1 (most common)
Pack Size Default: 1kg (most popular)
Sort Default: Most Popular
Filter Default: In Stock only
```

---

## Team E: Business Rules

### Objective
Ensure the workflow supports Fufaji's business model and values.

### Checklist

**E1. One Shop Principle**
- [ ] Only products from this shop appear
- [ ] No marketplace view
- [ ] No competing products
- [ ] Single pricing (not personalized)

**E2. Honest Pricing**
- [ ] Price displayed = final price (no hidden fees until checkout)
- [ ] Unit pricing is clear (₹42 / kg)
- [ ] No price ambiguity
- [ ] No surge pricing displayed
- [ ] No limited-time pricing tricks

**Example:**
```
✓ Fresh Onion - ₹42 / kg
✗ Fresh Onion - ₹42 / kg (Usually ₹50!) ← Misleading urgency
```

**E3. Simple Shopping**
- [ ] Customer can find what they want in < 2 minutes
- [ ] No gamification
- [ ] No loyalty program manipulation
- [ ] No "Complete your profile" upsell
- [ ] Just... simple shopping

**E4. Village Customers**
- [ ] Works on 2G (slow image loading acceptable)
- [ ] Works for older customers (large fonts, clear buttons)
- [ ] Hindi language support
- [ ] Doesn't require advanced gestures (3D touch, edge swipe)
- [ ] Works offline (shows cached)

**E5. Fast Checkout**
- [ ] Can add 1 item and go to checkout in 5 taps
- [ ] No forced "Save item for later" after adding
- [ ] No "Related items" upsell on product view
- [ ] Direct path: Browse → Add → Checkout

**Verify:**
```
Home → [Tap Vegetables] → Category → [Tap Onion] → Product → [Tap Add] → Qty selector → [Tap +1] → [Tap Add to Cart]

Count: 7 taps to add 1 item
Goal: < 8 taps ✓
```

**E6. Trust Building**
- [ ] Show inventory status (so customer knows availability)
- [ ] Show pricing clearly (no surprises at checkout)
- [ ] Show delivery time estimate (manage expectations)
- [ ] Show customer can modify cart (not forced to checkout)
- [ ] Show real shop info (hours, location, contact)

### Deliverables

**E1. Business Rules Compliance**

| Rule | Fufaji Principle | Workflow Compliance | Issue | Fix |
|------|-----------------|-------------------|-------|-----|
| One Shop | Only this shop's products | ✓ | None | None |
| Honest Pricing | Clear unit pricing | ✓ | None | None |
| Simple Shopping | No gamification | ? | Unknown | Review for dark patterns |
| Village Customers | Works offline, Hindi | ? | Unknown | Test on 2G, Hindi locale |
| Fast Checkout | Browse to add < 8 taps | ✓ | None | None |
| Trust | Transparent pricing/inventory | ✓ | None | None |

**E2. Trust Audit**

Document what builds/breaks trust:

```
Trust Builders:
  ✓ Clear "In Stock" badge
  ✓ Honest unit price (₹42 / kg)
  ✓ No "Only 2 left!" urgency
  ✓ Easy to modify cart later
  ✓ Shop contact always visible

Trust Breakers:
  ✗ "Usually ₹50!" fake discounts
  ✗ Forced loyalty program signup
  ✗ "Recommended for you" tracking
  ✗ Can't modify cart after adding
```

---

## Team F: Accessibility

### Objective
Ensure the workflow is usable by all customers: older adults, non-English speakers, and people with disabilities.

### Audit Checklist

**F1. Visual**

- [ ] Font sizes (minimum 16px for body)
- [ ] Color contrast (4.5:1 for text on background)
- [ ] Icons meaningful and labeled
- [ ] Images have alt text
- [ ] No text-only critical info (must have visual too)

**Measurements:**

| Element | Font Size | Target | Status |
|---------|-----------|--------|--------|
| Product Name | 18px | 16px+ | ✓ |
| Price | 20px | 16px+ | ✓ |
| Description | 14px | 16px+ | ✗ Too small |
| Unit/SKU | 12px | 14px+ | ✗ Too small |
| Button | 16px | 16px+ | ✓ |

**Color Contrast:**

| Text | Background | Ratio | Target | Status |
|------|-----------|-------|--------|--------|
| Dark Gray #1a1a1a | White #fff | 13:1 | 4.5:1 | ✓ |
| Price Green #228B22 | White #fff | 5.2:1 | 4.5:1 | ✓ |
| Out of Stock Gray | White | 2.8:1 | 4.5:1 | ✗ Fail |

**F2. Touch**

- [ ] Touch targets at least 48px x 48px
- [ ] At least 8px spacing between targets
- [ ] No targets requiring long-press
- [ ] No hover-dependent actions (mobile)

**Measurements:**

| Button | Width | Height | Status |
|--------|-------|--------|--------|
| [Add to Cart] | 120px | 48px | ✓ |
| [+] quantity | 40px | 40px | ✗ Too small |
| Category card | 100px | 100px | ✓ |

**F3. Language**

- [ ] English labels and text
- [ ] Hindi labels and text
- [ ] Right-to-left support (if needed)
- [ ] All static text translated
- [ ] All error messages translated
- [ ] Numbers formatted by locale (₹ vs $)

**Translation Checklist:**

| Text | English | Hindi | Status |
|------|---------|-------|--------|
| "Fresh Onion" | Fresh Onion | ताज़ा प्याज़ | ✓ |
| "Add to Cart" | Add to Cart | कार्ट में जोड़ें | ✓ |
| "In Stock" | In Stock | स्टॉक में है | ? |
| "Out of Stock" | Out of Stock | स्टॉक ख़त्म | ? |
| "₹42 / kg" | ₹42 / kg | ₹42 / किग्रा | ? |

**F4. Older Customers (65+)**

- [ ] Can tap buttons without tremor (large, spaced)
- [ ] Can read text (16px+, good contrast)
- [ ] Can understand UI (clear icons, labels)
- [ ] No double-tap required (outdated gesture)
- [ ] No swipe-heavy interface (confusing)
- [ ] Clear error messages (jargon-free)

**F5. Offline Awareness**

- [ ] Connection status visible
- [ ] Works with cached data
- [ ] Clear when data is stale ("May be outdated")
- [ ] Doesn't silently fail
- [ ] Offers retry when back online

**F6. Accessibility Testing**

- [ ] Test with screen reader (if applicable)
- [ ] Test with one hand (thumb only)
- [ ] Test on 5.4" phone (small)
- [ ] Test on 6.5" phone (large)
- [ ] Test at 125% font size (system settings)
- [ ] Test at 150% font size

### Deliverables

**F1. Accessibility Audit Report**

| Category | Issue | Severity | Fix |
|----------|-------|----------|-----|
| Typography | Description text 14px (too small) | High | Increase to 16px |
| Color Contrast | "Out of Stock" gray too light | High | Increase contrast ratio |
| Touch Targets | [+] button only 40px | Medium | Increase to 48px |
| Language | Some strings untranslated | Medium | Complete Hindi translation |

**F2. Recommendations**

```
High Priority:
  1. Increase all body text to 16px minimum
  2. Complete Hindi translation
  3. Ensure all touch targets are 48px+
  4. Fix color contrast ratios

Medium Priority:
  5. Add visual connection status indicator
  6. Test with real older users (65+)
  7. Verify screen reader compatibility (if supported)
```

---

## Team G: Edge Cases

### Objective
Handle real-world scenarios that break typical flows.

### Edge Case Scenarios

**G1. Network Issues**

Scenario: User has 2G connection, Home loads

```
Current Behavior: ?
Expected Behavior:
  1. Show skeleton loaders immediately
  2. Images load slowly (acceptable)
  3. Show "Updated just now" timestamp
  4. If timeout > 5 sec, offer "Use cached" option
  5. Never hang or freeze
```

**Test Plan:**
- [ ] Slow 2G: Can home load?
- [ ] Network drop during scroll: What happens?
- [ ] Network drop during search: Clear error shown?
- [ ] Network drop on [Add]: Clear error shown?
- [ ] Reconnect: Does app recover?

**G2. No Products in Category**

Scenario: Shop is closed, no products available

```
Current Behavior: ?
Expected Behavior:
  - Home shows "Currently Closed - Opens 6 AM"
  - No categories displayed OR categories disabled
  - Large message: "Check back soon!"
  - Shop hours displayed clearly
  - Email signup optional (not forced)
```

**G3. Search Returns No Results**

Scenario: User searches "xyz" which doesn't match anything

```
Current Behavior: ?
Expected Behavior:
  - Show "0 results for 'xyz'"
  - Suggest: "Did you mean 'onion'?"
  - Suggest: "Browse Vegetables"
  - Show popular items
  - Never blank screen
```

**G4. Product Out of Stock**

Scenario: Onion is out of stock

```
Current Behavior: ?
Expected Behavior:
  - Home: Don't show onion (or show as "Out of Stock")
  - Category: Show onion with [Add] disabled
  - Product card: Show red "Out of Stock" badge
  - [Add] button: Disabled, shows "Out of Stock"
  - Hovering over disabled [Add]: Show "Available again on Monday"
  - User can't tap to add
```

**G5. Slow Server Response**

Scenario: Server takes 10 seconds to respond

```
Current Behavior: ?
Expected Behavior:
  - Show spinner for 3 seconds
  - At 5 seconds: Show "Still loading... (optional: tap to cancel)"
  - At 10 seconds: Show "Taking longer than expected (retry)"
  - Never hang indefinitely
  - Always respond to cancel tap
```

**G6. User Leaves App Mid-Flow**

Scenario: Customer taps Home → Category → Product, then gets call and reopens app

```
Current Behavior: ?
Expected Behavior:
  - Restore to last screen (Product View)
  - Restore scroll position (if in list)
  - Restore search query (if in search)
  - Data is fresh (re-sync if > 5 min)
  - No lost items (cart persisted)
```

**G7. Very Large Stock Numbers**

Scenario: Product shows "999999 in stock" or large quantities

```
Current Behavior: ?
Expected Behavior:
  - Show "In Stock" (don't show exact number)
  - OR show "999+ in stock"
  - Quantity selector allows 1-100 maximum
  - Don't overwhelm user with huge numbers
```

**G8. Very Long Product Names**

Scenario: Product name is "Extra Virgin Organic Cold-Pressed Coconut Oil - 500ml"

```
Current Behavior: ?
Expected Behavior:
  - Truncate with ellipsis: "Extra Virgin Organic Cold-..."
  - Full name visible on tap
  - Doesn't overflow card width
  - No broken layout
```

**G9. Many Categories**

Scenario: Shop has 50 categories

```
Current Behavior: ?
Expected Behavior:
  - Category carousel scrollable
  - Show 4-5 at a time, scroll reveals more
  - No "Category 1, 2, 3... 50" mega-list
  - Optional: "See all categories" link
  - Search can find categories too
```

**G10. Special Characters in Search**

Scenario: User searches "₹" or "½ kg" or "Oil/Ghee"

```
Current Behavior: ?
Expected Behavior:
  - Search handles special characters gracefully
  - Shows relevant results
  - Doesn't crash
  - Doesn't show garbage
```

### Deliverables

**G1. Edge Case Test Plan**

Document all edge cases and test results:

| Edge Case | Trigger | Current Behavior | Expected | Status |
|-----------|---------|------------------|----------|--------|
| 2G network | Disable 4G | ? | Load with spinner | ? |
| No products | All out of stock | ? | Show "Closed" message | ? |
| Search empty | Search "xyz" | ? | Show "0 results" | ? |
| Out of stock | Check availability | ? | Disable [Add] | ? |

**G2. Failure Scenarios Report**

Document all failure cases found:

```
Issue #1: App crashes when search returns > 500 results
  Trigger: Search "a" (matches many)
  Severity: High
  Fix: Implement pagination, load 20 results per page

Issue #2: Quantity selector shows "123" but max is 50
  Trigger: Manual URL attack
  Severity: Low (frontend only)
  Fix: Validate max quantity on selection
```

---

## Team H: Code Audit

### Objective
Review implementation quality and maintainability.

### Code Checklist

**H1. Widget Reusability**

- [ ] No duplicate product card widgets
- [ ] No copy-paste UI code
- [ ] Buttons are consistent (standard Button widget)
- [ ] Inputs are consistent (standard TextField)
- [ ] Loading states (spinners) are consistent

**Audit:**

```
Product Cards:
  - Home: ProductCard widget ✓
  - Category: ProductCard widget ✓
  - Search Results: ProductCard widget ✓
  Total: 1 widget reused 3 places ✓

Buttons:
  - [Add to Cart]: Custom widget or Material Button? ?
  - [Add]: Custom widget or Material Button? ?
  - [Continue]: Custom widget or Material Button? ?
  - Action items: All use same button component? ?
```

**H2. State Management**

Check state management consistency:

```
Provider used: ? (Provider / GetX / Bloc / Riverpod / Other)

Product State:
  - Home products state: provider: home_provider.dart
  - Category products state: provider: category_provider.dart
  - Search products state: provider: search_provider.dart
  - Are these separate or could they be unified? ? 

Cart State:
  - Cart items: provider: cart_provider.dart
  - Cart total: computed or separate state?
  - Modification: add/remove/update operations

Is state consistent and predictable? ? 
```

**H3. Performance**

- [ ] Home loads products in < 3 seconds
- [ ] Category products lazy load (not all at once)
- [ ] Search results load in < 2 seconds
- [ ] Images load asynchronously (don't block UI)
- [ ] List scrolling is smooth (60fps)

**Measurements:**

```
Benchmark: Load time on average 4G

Home Screen:
  - Cold start: 3.2 sec (target: < 3 sec) ✗ Slow
  - Warm cache: 0.8 sec (target: < 1 sec) ✓
  - Image load: 1.5 sec (target: < 2 sec) ✓

Category Screen:
  - Load 20 products: 1.2 sec ✓
  - Scroll 100 items: Smooth? Yes ✓
  - Load next page: 0.8 sec ✓

Search Screen:
  - Type → Results: 0.5 sec ✓
  - 500 results load: 2 sec ✓
```

**H4. Navigation Consistency**

- [ ] Navigator used consistently (named routes or direct?)
- [ ] Back button implemented everywhere
- [ ] No hardcoded navigation paths
- [ ] Routes defined centrally

**Audit:**

```
Navigation Approach: ? (Named routes / Direct navigation / Router delegate)

Routes defined in:
  - main.dart
  - routes.dart
  - Navigation class
  - Scattered in widgets (bad)

Back button implementation:
  - AppBar leading: back [<] everywhere? ?
  - Gesture: swipe back supported? ?
  - Logic: WillPopScope or onWillPop hooks? ?
```

**H5. Error Handling**

- [ ] All API calls have try-catch
- [ ] All errors logged (for debugging)
- [ ] All errors shown to user (never silent)
- [ ] Retry logic implemented
- [ ] No error messages with API details (e.g., 500 error visible)

**Audit:**

```
Error Handling Pattern:

try {
  products = await productService.getProducts();
} catch (e) {
  logger.error('Product load failed', e);
  showUserError('Unable to load products. Try again?');
}

Is this pattern used everywhere? ?
Are error messages user-friendly? ?
```

**H6. Code Organization**

```
lib/
  screens/
    customer/
      home_screen.dart
      category_screen.dart
      search_screen.dart
      product_view.dart
      ✓ Clear structure
      
  widgets/
    product_card.dart
    product_quantity_selector.dart
    ✓ Reusable components
    
  providers/
    product_provider.dart
    search_provider.dart
    ✓ State management
    
  services/
    product_service.dart
    ✓ API calls
    
  models/
    product.dart
    ✓ Data models

Structure clear? ✓
Separation of concerns? ?
```

**H7. Testing**

- [ ] Unit tests for services
- [ ] Widget tests for UI components
- [ ] Integration tests for full workflows
- [ ] Test coverage > 50%?

**Audit:**

```
Tests present for:
  - ProductService.getProducts()? ?
  - ProductCard widget? ?
  - Search flow? ?
  
Test coverage:
  - Overall coverage: ? %
  - Target: > 50%

Can workflow be tested end-to-end? ?
```

### Deliverables

**H1. Code Quality Report**

```
Metric | Current | Target | Status
-------|---------|---------|---------
Reusable widgets | ? | 95% | ?
Duplicate code | ? | < 5% | ?
Test coverage | ? | > 50% | ?
Average function length | ? | < 50 lines | ?
```

**H2. Technical Debt Audit**

```
High Priority:
  1. Refactor duplicate product card code (3 instances)
     Effort: 2 hours
     Impact: 30% code reduction

Medium Priority:
  2. Add error handling to [10] unprotected API calls
     Effort: 4 hours
     Impact: Better stability
```

**H3. Architecture Review**

```
Current State:
  - State management: Provider
  - Navigation: Named routes
  - API layer: Service pattern
  - Architecture: Clean (screens → providers → services)

Recommendations:
  1. Consolidate product state (home/category/search unified)
  2. Extract product display logic to separate widget
  3. Add caching layer to services
```

**H4. Refactoring Plan**

Priority 1 (Week 1):
  - Unify product state management
  - Add error handling to all API calls

Priority 2 (Week 2):
  - Extract reusable button component
  - Add unit tests for services

---

## Audit Timeline & Roles

### Phase 1: Parallel Audits (Days 1-3)

Each team works independently:
- Team A: Product Experience (Mon)
- Team B: UI/UX (Mon)
- Team C: Functional (Mon)
- Team D: Psychology (Tue)
- Team E: Business Rules (Tue)
- Team F: Accessibility (Tue)
- Team G: Edge Cases (Wed)
- Team H: Code Audit (Wed)

### Phase 2: Integration (Day 4)

All teams meet to:
- Share findings
- Identify common issues
- Prioritize fixes
- Create unified action plan

### Phase 3: Sign-Off (Day 5)

After fixes:
- Re-audit critical items
- Verify all acceptance criteria
- Sign off on workflow completeness

---

## Acceptance Criteria for Workflow 1

### Workflow is production-ready when:

**Product Experience (Team A)**
- [ ] Journey is obvious for first-time user
- [ ] Zero dead-end screens
- [ ] All navigation works
- [ ] No hesitation points

**UI/UX (Team B)**
- [ ] Visual hierarchy is clear
- [ ] Spacing is consistent
- [ ] Typography is readable
- [ ] One-hand usable on 5.4" phone

**Functional (Team C)**
- [ ] All buttons work
- [ ] All states handled
- [ ] All navigation works
- [ ] Zero bugs critical or high severity

**Psychology (Team D)**
- [ ] Decisions reduced to 2-3 per task
- [ ] Default actions set sensibly
- [ ] Friction minimized

**Business Rules (Team E)**
- [ ] One shop principle maintained
- [ ] Honest pricing displayed
- [ ] No dark patterns
- [ ] Supports village customers (offline, Hindi, 2G)

**Accessibility (Team F)**
- [ ] All text 16px+
- [ ] Color contrast 4.5:1+
- [ ] Touch targets 48px+
- [ ] Hindi translation complete

**Edge Cases (Team G)**
- [ ] No scenarios cause crash
- [ ] All network states handled
- [ ] All error states handled
- [ ] No silent failures

**Code (Team H)**
- [ ] DRY principle (no duplication)
- [ ] Consistent state management
- [ ] Error handling complete
- [ ] Performance targets met

---

## Submit Your Audit

**By each team:**

1. Create a markdown file: `WORKFLOW_1_TEAM_[A-H]_AUDIT.md`
2. Include your section's deliverables
3. List all issues found (prioritized)
4. Recommend fixes
5. List what's working well

**Example Filename:** `WORKFLOW_1_TEAM_B_AUDIT_UI_UX.md`

**Submit to:** Project root directory

---

**Document Version:** 1.0
**Last Updated:** 2026-07-07
**Framework Complete:** Ready for team assignments
