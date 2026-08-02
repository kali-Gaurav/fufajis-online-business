# Fufaji Customer Product Specification v1.0

**Status:** Phase 0 - Source of Truth
**Version:** 1.0
**Updated:** 2026-07-07
**Owner:** Product Design Review

---

## Table of Contents

1. [Overview & Principles](#overview--principles)
2. [Navigation Architecture](#navigation-architecture)
3. [Workflow 1: Product Discovery](#workflow-1-product-discovery)
4. [Workflow 2: Product Card & Quantity Selection](#workflow-2-product-card--quantity-selection)
5. [Workflow 3: Cart Management](#workflow-3-cart-management)
6. [Workflow 4: Checkout Entry](#workflow-4-checkout-entry)
7. [Workflow 5: Address Management](#workflow-5-address-management)
8. [Workflow 6: Delivery Selection](#workflow-6-delivery-selection)
9. [Workflow 7: Payment](#workflow-7-payment)
10. [Workflow 8: Order Success](#workflow-8-order-success)

---

## Overview & Principles

### Product Philosophy
Fufaji is a **simple, honest, fast shopping experience** for a single grocery shop serving a village.

### Core Principles
1. **One Shop** - Single inventory, single pricing
2. **Honest Pricing** - No hidden fees, dynamic pricing, or surge
3. **Simple Shopping** - Minimize decisions, reduce friction
4. **Village Customers** - Support Hindi, support older customers, support offline-awareness
5. **Fast Checkout** - Maximum 4 taps to place order
6. **Trust** - Complete pricing transparency

### Anti-Principles
❌ Gamification
❌ Dark patterns
❌ Artificial urgency ("Only 2 left!")
❌ Forced loyalty programs
❌ Personalization that requires data collection
❌ Recommendations based on tracking

---

## Navigation Architecture

### Top-Level Structure

```
┌─ Home Screen
│  ├─ Categories (Horizontal scroll)
│  ├─ Featured Products
│  ├─ Availability Status
│  └─ Quick Access (Search, Cart, Account)
│
├─ Category Screen
│  ├─ Product List
│  ├─ Filter/Sort
│  └─ Product Card (expandable)
│
├─ Search Screen
│  ├─ Search Input
│  ├─ Recent Searches
│  ├─ Results
│  └─ No Results State
│
├─ Product Expanded View
│  ├─ Large Image
│  ├─ Title, Price, Units
│  ├─ Description
│  ├─ Stock Status
│  ├─ Pack Size Selector (if multiple)
│  ├─ Quantity Selector [-] 1 [+]
│  ├─ Add to Cart / View Cart
│  └─ Close [X]
│
├─ Cart Screen
│  ├─ Cart Items
│  ├─ Quantity Adjustment
│  ├─ Removal
│  ├─ Order Summary (Subtotal, Delivery, Total)
│  └─ Checkout Button
│
├─ Checkout Screen
│  ├─ Order Review
│  ├─ Address Selection/Entry
│  ├─ Delivery Mode Selection
│  ├─ Payment Method Selection
│  └─ Place Order Button
│
├─ Address Screen
│  ├─ Saved Addresses
│  ├─ Add New Address
│  ├─ Map View (optional)
│  └─ Address Confirmation
│
├─ Delivery Screen
│  ├─ Delivery Options (Self-Pickup, Delivery)
│  ├─ Delivery Time
│  ├─ Delivery Charge
│  └─ Continue Button
│
├─ Payment Screen
│  ├─ Payment Methods (Wallet, Online, Credit)
│  ├─ Amount Display
│  ├─ Payment Confirmation
│  └─ Place Order Button
│
├─ Order Success Screen
│  ├─ Order Number
│  ├─ Expected Delivery Time
│  ├─ Shared Receipt
│  └─ Home / Order History Buttons
│
└─ Order Tracking Screen
   ├─ Order Status Timeline
   ├─ Estimated Time
   ├─ Order Details
   └─ Support Contact
```

---

## Workflow 1: Product Discovery

### Purpose
Customer enters the app and browses available products.

### Customer Goal
Find the product I want, understand the price, know if it's available.

### Entry Points
- App launch (Home)
- Tap category from home
- Use search

### Features (Specification)

#### 1.1 Home Screen

**Purpose:** Dashboard showing what's available today and quick navigation.

**Required Features:**
- [ ] Shop name/logo
- [ ] Shop hours and status ("Open now", "Open at 6 AM")
- [ ] Category carousel (horizontal scrollable)
- [ ] Featured products grid (3 per row, swipeable)
- [ ] Search bar (prominent, top position)
- [ ] "See All" link to full product list
- [ ] Cart button (badge with count)
- [ ] Account access (avatar/menu)

**Fields:**
```
Header:
  - Shop Logo
  - Shop Name ("Bhavna's Groceries" or similar)
  - Status: "Open Now" | "Closed - Opens 6 AM"

Categories Carousel:
  - Icon + Label
  - Horizontal scroll
  - Tap → Category Screen

Featured Products Grid:
  - Product Image
  - Product Name
  - Price
  - Add Button

Search Bar:
  - Placeholder: "Search products..."
  - Tap → Search Screen

Navigation:
  - Cart icon (bottom-right or top-right)
  - Account icon
```

**Button Specifications:**

| Button | Visible | Disabled | Click | Navigation | Loading | Success | Failure |
|--------|---------|----------|-------|-----------|---------|---------|---------|
| Category Item | Always | No | Load products | Category Screen | Show spinner | Show products | Show error |
| Add (on card) | When in stock | If out of stock | Expand card | Product View | N/A | Show qty selector | N/A |
| Search Bar | Always | If no internet | Enter search | Search Screen | N/A | Show results | Show "Try again" |
| Cart | Always | If empty | Navigate | Cart Screen | N/A | Show cart items | N/A |

**States:**

```
Loading State:
  - Skeleton loaders for products
  - Shimmer animation
  - Duration: 0-3 seconds

Empty State:
  - "No products available"
  - Check back at [opening time]
  - Image: closed shop
  - Button: Refresh

Offline State:
  - Show cached products if available
  - "Some products may be unavailable"
  - No new categories can load
  - Refresh button

Partial Failure:
  - Load what's available
  - Show "Some items couldn't load"
  - Show what did load
  - Retry button for failed items

Server Slow:
  - Still show cached data
  - "Updating..." indicator
  - No blocking spinners

Success:
  - All products loaded
  - Last updated time (optional)
```

**Validation Rules:**
- [ ] Only show products marked as "Available"
- [ ] Show correct pricing from database
- [ ] Show stock status (in stock / low stock / out of stock)
- [ ] Categories must have > 0 products to display
- [ ] Product images must load within 2 seconds or show placeholder

**Navigation:**
```
Home
  → Tap Category → Category Screen
  → Tap Featured Product → Product Expanded View
  → Tap Search → Search Screen
  → Tap Cart → Cart Screen (if items)
  → Tap Account → Account Screen
```

---

#### 1.2 Category Screen

**Purpose:** Display all products in a category with filtering and sorting.

**Required Features:**
- [ ] Category name (header)
- [ ] Product count
- [ ] Sort options (Price low→high, new, popularity)
- [ ] Filter options (Stock, Price range)
- [ ] Product list
- [ ] Back button
- [ ] Cart access

**Fields:**
```
Header:
  - Back button [<]
  - Category Name
  - Product Count (123 items)

Controls:
  - Sort Dropdown: "Sort by" → Price (Low to High), Price (High to Low), New
  - Filter Button: Opens filter panel
    - Stock: All | In Stock | Low Stock
    - Price: ₹0 - ₹500 | Custom Range
    - Availability: Today | Next 2 Days | All

Product List:
  Per Item:
  - Product Image
  - Product Name
  - Unit (₹42 / kg, ₹50 / L, etc.)
  - Price
  - Stock Status Badge
  - Add Button
```

**Button Specifications:**

| Button | Visible | Disabled | Click | Effect |
|--------|---------|----------|-------|--------|
| Sort Dropdown | Always | No | Select sort | Re-sort product list |
| Filter | Always | No | Tap | Show filter panel |
| Product Card | Always | No | Tap | Expand product view |
| Add | When in stock | Out of stock | Tap | Show qty selector |
| Back [<] | Always | No | Tap | Go to Home |

**Navigation:**
```
Category Screen
  → Tap Product → Product Expanded View
  → Tap Back → Home
  → Tap Cart → Cart Screen
```

---

#### 1.3 Search Screen

**Purpose:** Help customer find a specific product.

**Required Features:**
- [ ] Search input (active, cursor ready)
- [ ] Recent searches (last 5)
- [ ] Search results (as user types)
- [ ] No results state with suggestions
- [ ] Clear search history button
- [ ] Search by category suggestion
- [ ] Back button

**Fields:**
```
Header:
  - Back [<]
  - Search Input (auto-focus)

Recent Searches:
  - "Onion" [x]
  - "Tomato" [x]
  - "Milk" [x]
  - Clear All [x]

Search Results:
  - Product Cards (same as category)
  - Count: "5 results for 'Onion'"

No Results State:
  - Icon: search not found
  - "0 results for 'xyz'"
  - Suggestions: "Did you mean... Onions?"
  - Popular categories to browse
```

**Button Specifications:**

| Button | Visible | Disabled | Click | Effect |
|--------|---------|----------|-------|--------|
| Search Input | Always | No | Type | Real-time results |
| Recent Search Item | When recent exist | No | Tap | Re-search that term |
| Clear All [x] | When recent exist | No | Tap | Delete all recent |
| Product from Results | Always | No | Tap | Expand product |
| Add (from result) | When in stock | Out of stock | Tap | Show qty selector |
| Back | Always | No | Tap | Go to Home |

**Edge Cases:**
- Empty input → show recent searches
- Partial input → show matching results
- No results → suggest alternatives
- Server slow → show cached results + "updating..."
- Special characters in search → handle gracefully (₹, /, -)

**Navigation:**
```
Search Screen
  → Type → Results appear
  → Tap Result → Product Expanded View
  → Tap Back → Home
```

---

#### 1.4 Product Expanded View (Browsing Mode)

**Purpose:** Expanded view of a single product with ability to select quantity and add to cart.

**State 1: Browse State (Clean)**

**Visual:**
```
┌──────────────────────┐
│                      │
│   Product Image      │
│   (Large, tappable)  │
│                      │
├──────────────────────┤
│ Fresh Onion          │
│                      │
│ ₹42 / kg             │
│                      │
│ [ Add to Cart ]      │
│                      │
├──────────────────────┤
│ Stock: 150 kg        │
│ Unit: 500g, 1kg, 2kg │
│                      │
│ Description:         │
│ Fresh, crispy onions │
│ from local farm      │
│                      │
└──────────────────────┘
```

**Fields:**
- Product Image (zoomable?)
- Product Name
- Unit Price (₹42 / kg)
- Stock Status
- Available Units/Packs
- Description (if any)
- "Add to Cart" Button

**Button Action:**

| Button | State | Click Effect |
|--------|-------|--------------|
| [Add to Cart] | Browse | Expand to Quantity Selector |

---

**State 2: Pack Size Selector (If Multiple Packs)**

**Visual:**
```
Fresh Onion

₹42 / kg

Pack Size:
- ( ) 500g - ₹21
- ( ) 1 kg - ₹42
- ( ) 2 kg - ₹84

[Select] [Cancel]
```

**Fields:**
- Pack size option (radio buttons)
- Price per pack (₹21, ₹42, ₹84)
- Selected indicator

**Button Action:**

| Button | Click Effect |
|--------|--------------|
| [Select] | Proceed to Quantity |
| [Cancel] | Return to Browse |

---

**State 3: Quantity Selector**

**Visual:**
```
Fresh Onion

₹42 / kg

Pack: 1 kg

Quantity:
[-] 1 [+]

Total: ₹42

[Add to Cart] [Later]
```

**Fields:**
- Selected pack size
- Quantity controls: `[-] 1 [+]`
- Total price calculation
- "Add to Cart" button
- "Later" or "Cancel" button

**Button Actions:**

| Button | Click | Effect |
|--------|-------|--------|
| [-] | Decrease qty | Qty - 1 (min 1) |
| [+] | Increase qty | Qty + 1 (max available) |
| [Add to Cart] | Tap | Add to cart, show confirmation |
| [Later] | Tap | Close modal, return to browse |
| [X] Close | Tap | Close without adding |

**Quantity Logic:**
- Minimum: 1
- Maximum: Available stock for that pack size
- If only 3 units left: show "Only 3 available"
- Increment/decrement by 1

---

### Workflow 1 Acceptance Criteria

**The Product Discovery workflow is complete when:**

- [ ] All 4 screens load correctly (Home, Category, Search, Product View)
- [ ] Product browsing works on slow 2G connections
- [ ] Search returns results within 2 seconds
- [ ] No products appear out of stock that are actually in stock
- [ ] All prices are current (last sync < 5 min)
- [ ] User can reach "Add to Cart" state without getting stuck
- [ ] UI works on phones as small as 5 inches
- [ ] Hindi language support is complete
- [ ] Offline mode shows cached products (if available)
- [ ] No dead-end screens or navigation broken paths
- [ ] Back button works everywhere
- [ ] Cart is always accessible
- [ ] All images load correctly
- [ ] Code is DRY (no duplicate product card widgets)
- [ ] State management is clean (provider or equivalent)
- [ ] Performance: Home loads in < 3 seconds
- [ ] All edge cases handled (empty results, no internet, server slow)

---

## Workflow 2: Product Card & Quantity Selection

[To be detailed in next phase]

---

## Workflow 3: Cart Management

[To be detailed in next phase]

---

## Workflow 4: Checkout Entry

[To be detailed in next phase]

---

## Workflow 5: Address Management

[To be detailed in next phase]

---

## Workflow 6: Delivery Selection

[To be detailed in next phase]

---

## Workflow 7: Payment

[To be detailed in next phase]

---

## Workflow 8: Order Success

[To be detailed in next phase]

---

## Global Requirements (All Workflows)

### Language Support
- [ ] English
- [ ] Hindi
- [ ] Respect user locale

### Accessibility
- [ ] Font size: 16px minimum for body text
- [ ] Font size: 18px minimum for touch targets
- [ ] Contrast ratio: 4.5:1 for text
- [ ] Touch targets: 48px minimum
- [ ] No text smaller than 12px

### Device Support
- [ ] Works on phones 4.5" - 6.5"
- [ ] Landscape and portrait
- [ ] Works with Android 8+
- [ ] Works with 2G, 3G, 4G connections

### Network Handling
- [ ] Graceful degradation on offline
- [ ] Retry logic with exponential backoff
- [ ] Cached data shown with "may be outdated" indicator
- [ ] Connection status indicator in UI

### Error Handling
- [ ] No silent failures
- [ ] All errors user-friendly
- [ ] Clear "try again" paths
- [ ] Log all errors for debugging

---

## Appendix A: Data Structures

### Product
```json
{
  "id": "prod_001",
  "name": "Fresh Onion",
  "description": "Fresh, crispy onions from local farm",
  "category": "Vegetables",
  "basePrice": 42,
  "baseUnit": "kg",
  "packSizes": [
    { "size": "500g", "price": 21 },
    { "size": "1kg", "price": 42 },
    { "size": "2kg", "price": 84 }
  ],
  "stock": {
    "available": 150,
    "reserved": 10,
    "sold": 240
  },
  "status": "in_stock",
  "image": "url_to_image",
  "lastUpdated": "2026-07-07T10:30:00Z"
}
```

### Cart Item
```json
{
  "productId": "prod_001",
  "productName": "Fresh Onion",
  "packSize": "1kg",
  "quantity": 2,
  "unitPrice": 42,
  "totalPrice": 84
}
```

---

## Appendix B: Constants

### Timeouts
- Product load: 3 seconds
- Search results: 2 seconds
- Image load: 2 seconds

### Limits
- Recent searches: 5
- Featured products: 6-8
- Categories per row: 4
- Products per category screen: 20 (lazy load)
- Max quantity per item: Available stock
- Min quantity: 1

### UI Spacing (Tailwind/Flutter)
- Button padding: 12px horizontal, 8px vertical
- Card padding: 16px
- Screen padding: 16px
- Gap between items: 8px
- Gap between sections: 16px

---

**Document Version:** 1.0
**Last Updated:** 2026-07-07
**Status:** In Development (Workflow 1 Detail Phase)
**Next Update:** After Workflow 1 Audit Complete
