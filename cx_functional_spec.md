# Fufaji Customer App: Functional Specification
## Screen-by-Screen & Feature-by-Feature Blueprint

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec  
**Related**: cx_journey_map.md

---

## 1. Splash Screen

### Purpose
- Display app branding during startup
- Perform session validation & data sync in background

### UI Components
- **Logo**: Fufaji wordmark (centered, large)
- **Loading Indicator**: Simple animated dot sequence (no progress bar, no percentage)
- **Background**: Brand color (TBD in Design System)

### Behavior
- **Duration**: 2-5 seconds (dependent on network & auth check)
- **On Auth Valid**: Auto-navigate to Home Screen
- **On Auth Invalid**: Navigate to Login Screen
- **On Network Timeout**: Show "No Connection. Try Again?" (retry button)

### Data Fetching (Background)
- Validate Firebase Auth token
- Fetch user wallet balance from PostgreSQL (via Supabase Edge Function)
- Sync Firestore product cache from PostgreSQL
- Pre-load home screen data

---

## 2. Login & Registration Screen

### Scenario
- New user installs app
- Returning user session expired
- User explicitly logs out

### UI Components

#### Login Tab
```
┌─────────────────────────────────┐
│        FUFAJI CUSTOMER          │
├─────────────────────────────────┤
│ Login                 Register  │  ← Tabs
├─────────────────────────────────┤
│                                 │
│  [Email/Phone Input]            │
│  [Password Input]               │
│                                 │
│  [← SIGN IN →]                  │  ← Primary button
│                                 │
│  ────────── OR ─────────        │
│                                 │
│  [ ] Sign in with Google        │  ← Secondary button
│                                 │
│  Forgot Password?               │  ← Link
│
└─────────────────────────────────┘
```

**Fields**:
- **Email/Phone**: 
  - Input field, validation: must be valid email OR 10-digit phone
  - Placeholder: "Enter email or phone"
- **Password**: 
  - Password input (masked), show/hide toggle
  - Placeholder: "Password"

**Actions**:
- **Sign In Button**:
  - On click: POST to Render backend
  - Verify email/phone + password against PostgreSQL user table
  - If valid → generate Firebase custom token
  - If invalid → show error toast: "Invalid email/phone or password"
  - On success → navigate to Home
  
- **Sign In with Google**:
  - On click: Trigger Firebase Google Sign-In
  - If new user → auto-create user in PostgreSQL (via backend trigger)
  - If existing user → skip registration
  - Set Firebase Auth token → navigate to Home
  - **Important**: Customer app only (not for operational users like owner/admin)

- **Forgot Password**:
  - Tap → navigate to "Reset Password" screen
  - Enter email/phone → backend sends OTP to email/SMS
  - Verify OTP → set new password

#### Register Tab
```
┌─────────────────────────────────┐
│ Login                 Register   │
├─────────────────────────────────┤
│                                 │
│  [Full Name Input]              │
│  [Email/Phone Input]            │
│  [Password Input]               │
│  [Confirm Password Input]       │
│                                 │
│  ☐ I agree to Terms & Conditions│
│                                 │
│  [← REGISTER →]                 │
│                                 │
│  Already have an account?       │  ← Link to Login
│
└─────────────────────────────────┘
```

**Fields**:
- **Full Name**: Text input, required
- **Email/Phone**: Valid email or 10-digit phone
- **Password**: Min 6 chars, must include uppercase + digit
- **Confirm Password**: Must match password
- **Terms & Conditions**: Checkbox, required

**Actions**:
- **Register Button**:
  - Validate all fields
  - If email/phone already exists → show error: "Email/phone already registered"
  - POST to Render backend → create user in PostgreSQL
  - Auto-generate Firebase custom token
  - Navigate to Home
  - Trigger welcome email/SMS

### Data Sources
- **PostgreSQL**: User credentials, passwords (hashed with bcrypt)
- **Firebase Auth**: Session tokens

---

## 3. Home Screen

### Purpose
- Primary landing screen
- Display "Continue Shopping" for repeat orders
- Provide quick access to search, cart, account

### UI Layout (Top to Bottom)

```
┌─────────────────────────────────┐
│ 🏠  FUFAJI        ₹250  🛒 (2)  │  ← Header (sticky)
├─────────────────────────────────┤
│ 🔍 Search... 🎤 🔲              │  ← Search bar (sticky)
├─────────────────────────────────┤
│ Continue Shopping                │  ← Section header
│ ┌───────────────┬───────────────┐│
│ │               │               ││
│ │ Onion Image   │ Milk Image    ││
│ │ Onion - 1kg   │ Milk - 500ml  ││
│ │ ₹45   [Add]   │ ₹35   [Add]   ││
│ └───────────────┴───────────────┘│
├─────────────────────────────────┤
│ Categories                      │  ← Optional carousel
│ [Vegetables] [Dairy] [Spices]   │
├─────────────────────────────────┤
│ All Products                     │  ← Section header
│ ┌───────────────┬───────────────┐│
│ │ [Image]       │ [Image]       ││
│ │ Product Name  │ Product Name  ││
│ │ ₹Price [Add]  │ ₹Price [Add]  ││
│ └───────────────┴───────────────┘│
│ ┌───────────────┬───────────────┐│
│ │ [Image]       │ [Image]       ││
│ │ Product Name  │ Product Name  ││
│ │ ₹Price [Add]  │ ₹Price [Add]  ││
│ └───────────────┴───────────────┘│
│ [Loading skeleton cards...]      │  ← For pagination
│
└─────────────────────────────────┘
```

### Header (Sticky, Full-Width)
- **Left**: Fufaji logo/text
- **Center**: (empty for spacing)
- **Right**: 
  - Wallet balance (₹250) — tap to open Wallet screen
  - Cart icon with red badge (number of items) — tap to open Cart

### Search Bar (Sticky, Full-Width)
- **Left Icon**: Magnifying glass (decorative)
- **Input**: "Search by name, barcode, or speak..."
- **Right Icons**: 
  - Mic (voice search) — tap to open voice recorder
  - Barcode scanner — tap to open camera + barcode scan

### "Continue Shopping" Section
- **Display**: Last 3 ordered products (from order history)
- **Card Layout** (2-column grid):
  - Product image (60% of card width, 100px height)
  - Below image: Name (1 line, truncate if long)
  - Below name: Price (bold, larger font)
  - Below price: [Add] button (tappable, no quantity selector here)

- **Behavior**:
  - Tap card → open Product Detail with last-ordered variant/size pre-selected
  - Tap [Add] → add 1 unit of last-ordered variant to cart (no detail screen)
  - Swipe left → remove from history (optional)

- **If No History**: Hide section entirely

### Categories Carousel (Optional)
- **Display**: Horizontal scrollable carousel (if ≤ 10 categories)
- **Card Layout**: Category image + count ("8 items")
- **Behavior**: 
  - Tap → filter all products by category
  - Persist selected category (show visual indicator)
  - Reset filter button available

### All Products Grid (Infinite Scroll)
- **Layout**: 2-column grid (1 column on narrow screens <400px)
- **Card Layout** (Same as "Continue Shopping"):
  - Image, Name, Price, [Add] button
  - Out-of-stock: Show "Notify Me" button instead of [Add]
  
- **Pagination**: Load 20 items per batch, load next batch on scroll-to-end
- **Loading State**: Show skeleton loader cards (grey placeholder boxes)
- **Pull-to-Refresh**: Drag down → refresh product list + prices

### Behavior
- **[Add] Button**:
  - Tap → add 1 unit of default variant (usually smallest size) to cart
  - Show toast: "✓ Added to cart"
  - Cart badge increments immediately
  - No navigation away from home screen

- **[Notify Me] Button** (out-of-stock):
  - Tap → show modal: "Get notified when this is back in stock?"
  - Collect email/SMS preference
  - Submit → store in PostgreSQL, backend sends notification when stock replenished

- **Pull to Refresh**:
  - Show spinner at top
  - Refresh: products, prices, availability, cart counts
  - Max wait: 2 seconds, or show timeout message

### Data Sources
- **Firestore**: Product list, images, prices, stock (cached, synced from PostgreSQL every 5 min)
- **PostgreSQL**: Order history (source of truth)
- **User Profile**: Wallet balance, cart count

---

## 4. Search Results Screen

### Trigger
- User types in search bar → debounce 300ms → API call

### UI Layout
```
┌─────────────────────────────────┐
│ ← Search... [X]                 │  ← Search bar (editable, sticky)
├─────────────────────────────────┤
│ Results for "onion" (8)          │  ← Result count
│                                 │
│ Suggestion: "Onion" (if typo)   │  ← AI suggestion (if applicable)
├─────────────────────────────────┤
│ ┌───────────────┬───────────────┐│  ← 2-column grid
│ │ [Image]       │ [Image]       ││
│ │ **Onion** -   │ **Onion** -   ││  ← Highlight matched term
│ │ Red, 1kg      │ White, 1kg    ││
│ │ ₹45 [Add]     │ ₹50 [Add]     ││
│ └───────────────┴───────────────┘│
│ ...                              │
│                                 │
│ No more results.                 │  ← If end of list
│
└─────────────────────────────────┘
```

### Behavior

**Input Field** (Sticky at top):
- Show "X" button to clear search
- Show "Search..." placeholder when empty
- Real-time search as user types (debounce 300ms)

**Query Processing**:
- Backend (Render) queries PostgreSQL with:
  - Fuzzy match (Levenshtein distance ≤ 2)
  - Full-text search on product names + aliases (Hindi names, synonyms)
  - Tag search (organic, fresh, local, etc.)
- Return top 10 results, ranked by relevance + stock availability
- Include product name, image, price, stock status

**Result Display**:
- 2-column grid (same as home)
- Highlight matched search term in product name (bold + different color)
- Show price per unit (e.g., "₹45/kg")
- Show stock status ("In stock", "Low stock (3 left)", "Out of stock")
- [Add] or [Notify Me] buttons

**Recent Searches** (Before user types):
- Show 5 recent searches (cached locally)
- Tap to re-run search
- Long-press to delete individual search

**Popular Searches** (If no user input):
- Show top 5 popular searches (from analytics)
- Tap to run search

**Empty Results**:
- If no matches: "Couldn't find 'onoins'. Did you mean 'Onion'?"
- Show suggested product link

### Voice Search (Tap Mic Icon)
- Request microphone permission (if not granted)
- Record speech → show "Listening..." animation
- Send audio to backend (Render + Deepgram API or similar)
- Backend transcribes to text → runs search query
- Display results same as text search
- If transcription failed: "Couldn't hear you. Please try again."

### Barcode Scanner (Tap Barcode Icon)
- Request camera permission (if not granted)
- Open camera → show barcode scanning overlay
- Auto-detect barcode (QR or EAN/UPC)
- Send barcode to backend → lookup in PostgreSQL SKU table
- If found → open Product Detail with that product
- If not found → show "Barcode not recognized. Try searching by name."

### Data Sources
- **PostgreSQL**: Product names, aliases, tags, barcode mappings (source of truth)
- **Render Backend**: Full-text search, fuzzy matching
- **Firestore Cache**: Popular searches, recent searches (local)

---

## 5. Product Detail Screen

### Trigger
- Tap product card from home, search, or cart

### UI Layout
```
┌─────────────────────────────────┐
│ ← PRODUCT               [Share] │  ← Header (sticky)
│          🛒 (2)                 │     (cart icon top-right)
├─────────────────────────────────┤
│                                 │
│        [Product Image]          │  ← 50% of screen height
│        (tappable → expand)      │
│                                 │
├─────────────────────────────────┤
│ Onion - Red, Fresh              │  ← Product name
│ ⭐⭐⭐⭐⭐ 4.8 (42 reviews)      │  ← Rating
│                                 │
│ Fresh, organic red onions from  │  ← Description (1-2 lines)
│ local farm. Rich in antioxidants│
│                                 │
├─────────────────────────────────┤
│ SELECT SIZE/WEIGHT:             │  ← Section header
│                                 │
│ ☐ 500g   ₹25 (₹50/kg)          │
│ ☑ 1kg    ₹45 (₹45/kg)          │  ← Pre-selected (last ordered)
│ ☐ 2kg    ₹85 (₹42.50/kg) ⭐    │  ← "Best Value" badge
│                                 │
├─────────────────────────────────┤
│ QUANTITY:                        │  ← Section header
│                                 │
│ [-] 1 [+]                       │  ← Quantity control
│ Total: ₹45 × 1 = ₹45           │  ← Real-time calculation
│                                 │
├─────────────────────────────────┤
│ STOCK INFO:                      │
│ Stocked: Today at 7:00 AM       │
│ Availability: 45 units left     │
│                                 │
├─────────────────────────────────┤
│ ┌───────────────────────────────┐│
│ │  [ADD TO CART]                ││  ← Full-width, sticky
│ │  ₹45                          ││
│ └───────────────────────────────┘│
│                                 │
│ REVIEWS:                         │  ← Collapsible section
│ ⭐⭐⭐⭐⭐ (10)                   │
│ ⭐⭐⭐⭐  (2)                    │
│ ⭐⭐⭐    (1)                    │
│ ...                             │
│ [See all reviews]               │
│
└─────────────────────────────────┘
```

### Header (Sticky, Full-Width)
- **Left**: Back button
- **Center**: "PRODUCT" title
- **Right**: Share button, Cart icon with badge count

### Image Section
- **Large Product Image**: Tappable → expands to full-screen carousel (if multiple images exist)
- **Out-of-Stock Overlay**: Semi-transparent overlay + "OUT OF STOCK" text (if applicable)

### Product Info Section
- **Name**: Bold, large, single line (truncate if long)
- **Rating**: Star icon + rating (e.g., "⭐⭐⭐⭐⭐ 4.8") + review count ("(42 reviews)")
- **Description**: 1-2 lines, optional, shows in smaller font

### Variant Selection (CRITICAL)

#### Weight-Based Products (Onion, Potato)
```
SELECT SIZE/WEIGHT:

☐ 500g   ₹25 (₹50/kg)
☑ 1kg    ₹45 (₹45/kg)  ← Selected (radio button checked)
☐ 2kg    ₹85 (₹42.50/kg) ⭐ Best Value
```
- Display: [Checkbox] Weight [Price] ([Price/Unit])
- Radio button behavior: Only one variant selectable at a time
- Show badge "Best Value" on cheapest per-unit price variant
- Tap variant → select it, update total price immediately

#### Pack-Based Products (Milk, Yogurt)
```
SELECT SIZE:

☐ 250ml  ₹20
☑ 500ml  ₹35
☐ 1L     ₹60
```

#### Piece-Based Products (Eggs, Coconut)
```
SELECT QUANTITY:

☐ 6 eggs   ₹30
☑ 12 eggs  ₹55
☐ 30 eggs  ₹125
```

#### Custom Value Products (Herbs like Coriander)
```
SELECT AMOUNT:

☐ ₹25 worth
☑ ₹50 worth
☐ ₹100 worth
```

### Quantity Control
- **Display**: `[-] Quantity [+]` (centered, large tappable areas)
- **Behavior**:
  - Tap [-] → decrement quantity (min 1)
  - Tap [+] → increment quantity (max limited by stock)
  - Long-press to delete (if quantity reaches 0)
- **Real-Time Calculation**: Show "Total: [Selected Variant Price] × [Qty] = [Total Price]"

### Stock Info
- **Display**:
  - "Stocked: [Date] at [Time]" (e.g., "Today at 7:00 AM")
  - "Availability: [Count] units left" (e.g., "45 units left")
- **Update Frequency**: Refresh every 30 seconds

### Add to Cart Button (Sticky at Bottom)
- **Text**: "ADD TO CART"
- **Price Display**: Show total price (e.g., "₹45")
- **Disabled State** (if out of stock): Greyed out, text changes to "OUT OF STOCK"
- **On Click**:
  - Add item to cart (Firebase Firestore locally, sync to backend)
  - Show toast: "✓ Added to cart"
  - Cart badge increments immediately
  - Option: Auto-navigate to cart (optional; prefer staying on screen)

### Reviews Section (Collapsible)
- **Header**: Star rating breakdown
  ```
  ⭐⭐⭐⭐⭐ (10)
  ⭐⭐⭐⭐  (2)
  ⭐⭐⭐    (1)
  ```
- **Recent Reviews** (expandable):
  ```
  ⭐⭐⭐⭐⭐ "Fresh and sweet!"
  Priya | 2 days ago
  
  ⭐⭐⭐⭐  "Good, but bit small"
  Raj | 1 week ago
  ```
- **[See all reviews]** link → navigate to Reviews screen

### Share Button
- Tap → show share menu (SMS, WhatsApp, email, copy link)
- Share includes: product name, price, link to app

### Data Sources
- **PostgreSQL**: Product details, variants, pricing, stock (source of truth)
- **Firestore**: Cached product details, reviews (synced from PostgreSQL)

---

## 6. Cart Screen

### Trigger
- Tap cart icon from home or product detail
- Auto-open if user adds item from home

### UI Layout
```
┌─────────────────────────────────┐
│ ← CART                (3 items) │  ← Header
├─────────────────────────────────┤
│ Onion - 1kg                     │
│ ┌─────────────┬─────────────────┐│
│ │   [Image]   │ ₹45 × 2 = ₹90  ││
│ │   (60px)    │ [-] 2 [+]      ││
│ └─────────────┴─────────────────┘│
│ [Remove]  [Change variant]       │
│                                 │
│ Milk - 500ml                    │
│ ┌─────────────┬─────────────────┐│
│ │   [Image]   │ ₹35 × 1 = ₹35  ││
│ │   (60px)    │ [-] 1 [+]      ││
│ └─────────────┴─────────────────┘│
│                                 │
│ Tomato - 1kg                    │
│ ┌─────────────┬─────────────────┐│
│ │   [Image]   │ ₹30 × 1 = ₹30  ││
│ │   (60px)    │ [-] 1 [+]      ││
│ └─────────────┴─────────────────┘│
│                                 │
├─────────────────────────────────┤
│ SUBTOTAL:          ₹245         │  ← Summary (sticky)
│ DELIVERY:          ₹0 (Free!)   │  (background: light color)
│ TAXES:             ₹24.50       │
│ ────────────────────────────    │
│ TOTAL:             ₹269.50      │
│                                 │
│ ✓ Free delivery unlocked         │  ← Incentive message
│ (Min order ₹200)                │
│                                 │
│ 💰 WALLET:                       │
│    Available: ₹100              │
│    ☐ Use wallet credit          │  ← If wallet balance > 0
│    Amount after wallet: ₹169.50 │
│                                 │
│ 🎟️ PROMO CODE:                   │
│    [Enter code...     ]         │  ← Input field
│    [See available offers]       │  ← Link to coupon list
│                                 │
├─────────────────────────────────┤
│ [PROCEED TO CHECKOUT]           │  ← Primary button
│ ₹269.50                         │
│                                 │
│ [CONTINUE SHOPPING]             │  ← Secondary link
│
└─────────────────────────────────┘
```

### Header (Sticky)
- **Left**: Back button
- **Center**: "CART" title
- **Right**: Item count ("3 items")

### Cart Items Section (Scrollable)

**Per Item**:
- **Layout**:
  - Product image (left, 60x60 px, rounded corners)
  - Product info (middle):
    - Product name + variant (e.g., "Onion - 1kg")
    - Price × quantity = total (e.g., "₹45 × 2 = ₹90")
  - Quantity control (right):
    - `[-] [Qty] [+]` (large tappable areas)
    - Max quantity limited by current stock

- **Actions**:
  - Tap [-] → decrement quantity (remove item if qty reaches 0)
  - Tap [+] → increment quantity
  - Tap product card → open Product Detail (allow variant change)
  - Swipe left → show "Remove" button
  - Tap "Remove" → show confirmation modal, delete item if confirmed
  - Tap "Change variant" → open Product Detail with edit mode

**Real-Time Validation** (Automatic):
- **Stock Check**: 
  - On screen load → verify each item's current stock
  - If any item out of stock → show modal: "Onion (1kg) is now out of stock. Remove it?" [Remove] [Keep]
- **Price Check**:
  - If product price changed → show inline notification: "Price updated: ₹45 → ₹48" [Accept] [Remove]
- **Delivery Threshold**:
  - If subtotal < ₹200 → show "Add ₹XX more for free delivery"
  - If subtotal ≥ ₹200 → show "✓ Free delivery unlocked!"

### Cart Summary Section (Sticky, below items, white background)

**Itemized Breakdown**:
```
SUBTOTAL (3 items):       ₹245
DELIVERY:                 ₹0 (Free! Min order ₹200)
TAXES:                    ₹24.50
─────────────────────────────
TOTAL:                    ₹269.50
```

**Delivery Threshold Message** (Conditional):
- If subtotal < ₹200: "Add ₹[amount] more for free delivery (Min order ₹200)"
- If subtotal ≥ ₹200: "✓ Free delivery unlocked! (Min order ₹200)"

**Wallet Application** (If wallet balance > 0):
```
💰 WALLET:
   Available: ₹100
   ☐ Use wallet credit
   Amount after wallet: ₹169.50
```
- Checkbox to enable/disable wallet usage
- Shows real-time calculation of new total

**Promo Code** (Optional):
```
🎟️ PROMO CODE:
   [Enter code...     ]
   [See available offers]
```
- Input field for promo code
- Link to show available coupons (modal with coupon list)
- On code apply: show new total with discount applied
- Show "Coupon applied: SUMMER20 (-₹30)"

### Checkout Button (Full-Width, Primary Color, Sticky at Bottom)
- **Text**: "PROCEED TO CHECKOUT"
- **Price Display**: Show total prominently (e.g., "₹269.50")
- **Disabled State** (if cart empty): Greyed out, text "CART IS EMPTY"
- **On Click**: Navigate to Checkout Flow

### Continue Shopping Link
- **Text**: "Continue Shopping" or "[Browse More Products]"
- **On Click**: Navigate back to Home Screen (cart persists)

### Empty Cart State
- **Message**: "Your cart is empty. Let's shop!"
- **CTA**: "Start Shopping" button → navigate to Home

### Data Sources
- **Firestore**: Cart items (local cache via Provider)
- **PostgreSQL**: Stock levels, pricing, delivery rules, taxes (source of truth)
- **Real-time Sync**: Cart summary refreshed every 10s via Firestore listener

---

## 7. Checkout Flow

### Step 1: Delivery Address

```
┌─────────────────────────────────┐
│ ← CHECKOUT                      │
│ Step 1 of 3: Delivery Address   │  ← Progress indicator
├─────────────────────────────────┤
│                                 │
│ ┌─────────────────────────────┐│
│ │ Deliver to:                 ││
│ │ Gaurav Nagar                ││
│ │ 123 MG Road, Apt 5B         ││
│ │ Bangalore, 560001           ││
│ │ +91 98765-43210            ││
│ └─────────────────────────────┘│
│ [✓] Use this address            │  ← Radio button
│                                 │
│ [CHANGE ADDRESS]                │  ← Button
│                                 │
├─────────────────────────────────┤
│ [NEXT]                          │  ← Full-width button
│
└─────────────────────────────────┘
```

**If No Saved Address or User Taps "Change Address"**:
```
┌─────────────────────────────────┐
│ ← CHECKOUT                      │
│ Step 1 of 3: Delivery Address   │
├─────────────────────────────────┤
│                                 │
│ Full Name:                      │
│ [Gaurav Nagar________________]  │
│                                 │
│ Phone:                          │
│ [+91 98765-43210________________]│
│                                 │
│ Address (Google Autocomplete):  │
│ [123 MG Road, Bangalore_______] │  ← Auto-complete enabled
│                                 │
│ Landmark (Optional):            │
│ [Near City Hospital___________] │
│                                 │
│ ☐ Save as home address          │
│                                 │
├─────────────────────────────────┤
│ [NEXT]                          │
│
└─────────────────────────────────┘
```

**Behavior**:
- **Auto-save Address**: PIN backend location check (Render)
  - If outside delivery zone → show error: "We don't deliver to this area yet."
  - If inside zone → proceed to next step
- **Google Maps Integration**: Address field has autocomplete
- **Save for Future**: Checkbox to store address in PostgreSQL

**Data Flow**:
- POST address to Render backend
- Backend validates address (Google Maps API, custom zone check)
- Return: valid/invalid + delivery zone confirmation
- If valid → save to PostgreSQL → proceed

---

### Step 2: Delivery Time Slot Selection

```
┌─────────────────────────────────┐
│ ← CHECKOUT                      │
│ Step 2 of 3: Delivery Time      │  ← Progress indicator
├─────────────────────────────────┤
│ SELECT DELIVERY TIME:            │
│                                 │
│ ○ 6:00 AM - 8:00 AM (Earliest) │
│ ○ 8:00 AM - 10:00 AM           │
│ ● 7:00 PM - 9:00 PM (Next) ⏰ │  ← Pre-selected
│ ○ 9:00 PM - 11:00 PM           │
│                                 │
│ ℹ️ No morning slots available.   │  ← Info message
│    (Refresh tomorrow at 12:00 AM)│
│                                 │
├─────────────────────────────────┤
│ [NEXT]                          │
│
└─────────────────────────────────┘
```

**Behavior**:
- **Slot Availability**: Backend (Render) calculates based on:
  - Current time
  - Inventory readiness (product packing time)
  - Rider capacity + current load
  - Order density (peak vs. off-peak)
- **Pre-selection**: Highlight "Next available" slot
- **Refresh Message**: If no slots, show "Refresh tomorrow at 12:00 AM" with manual refresh button
- **On Selection**: Tap radio button → slot selected

---

### Step 3: Payment Method Selection

```
┌─────────────────────────────────┐
│ ← CHECKOUT                      │
│ Step 3 of 3: Payment & Confirm  │  ← Progress indicator
├─────────────────────────────────┤
│ PAYMENT METHOD:                  │
│                                 │
│ ◉ UPI (Recommended, fastest)    │
│ ○ Debit/Credit Card             │
│ ○ Net Banking                   │
│ ○ Razorpay Wallet               │
│                                 │
├─────────────────────────────────┤
│ ORDER SUMMARY (Read-only):      │
│                                 │
│ Subtotal:          ₹245         │
│ Delivery:          ₹0 (Free)    │
│ Taxes:             ₹24.50       │
│ Wallet Applied:    -₹0          │
│ ─────────────────────────────   │
│ TOTAL:             ₹269.50      │
│                                 │
│ Delivery Address: [Saved]       │
│ Delivery Time: 7:00 PM - 9:00 PM│
│                                 │
├─────────────────────────────────┤
│ [CANCEL ORDER]  [CONFIRM & PAY] │  ← Buttons
│
└─────────────────────────────────┘
```

**Payment Methods**:
- **UPI** (Default, recommended): Fastest, instant confirmation
- **Debit/Credit Card**: Via Razorpay gateway
- **Net Banking**: Via Razorpay gateway
- **Razorpay Wallet**: Prepaid wallet balance

**Order Summary** (Read-only):
- Show itemized breakdown
- Show delivery address
- Show delivery time slot
- Show total

**On "Confirm & Pay"**:
- Disable button (prevent double-click)
- Open Razorpay payment gateway (UPI app, card entry, etc.)
- Show "Processing payment..." overlay

---

### Step 4: Payment Processing & Result

**On Payment Success**:
- Show celebration animation (Lottie: confetti, checkmark)
- Display: "✅ Payment Successful!"
- Backend webhook:
  - Razorpay → Render backend → PostgreSQL transaction
  - Insert order record (status: `confirmed`)
  - Deduct inventory (reserved → sold)
  - Apply wallet credit (if used)
  - Sync to Firestore
- Auto-navigate to Order Confirmation screen (1s delay)

**On Payment Failure**:
- Show error modal: "Payment failed: [Reason]"
- Options: "Try Again" (retry payment), "Use Different Method" (back to payment selection)
- Cart persists; order not created

**Webhooks Triggered on Success**:
- Push notification: "Order confirmed! Delivery at 7:30 PM"
- Email: Order receipt + tracking link
- SMS (optional): Order ID + delivery time
- WhatsApp (optional): Order summary + tracking link

---

### Step 5: Order Confirmation Screen

```
┌─────────────────────────────────┐
│ ✅ ORDER CONFIRMED              │
├─────────────────────────────────┤
│ Order #ORD-20260709-12345       │
│                                 │
│ Status: Confirmed ✓             │
│ Total: ₹269.50                  │
│                                 │
│ DELIVERY ADDRESS:               │
│ Gaurav Nagar                    │
│ 123 MG Road, Apt 5B             │
│ Bangalore, 560001               │
│                                 │
│ EXPECTED DELIVERY:              │
│ 7:30 PM (Estimated)             │
│ Your delivery partner will call  │
│ 15 min before arrival.          │
│                                 │
│ ────────────────────────────    │
│ ORDER ITEMS:                    │
│ ✓ Onion (1kg) × 2 = ₹90        │
│ ✓ Milk (500ml) × 1 = ₹35       │
│ ✓ Tomato (1kg) × 1 = ₹30       │
│                                 │
│ ────────────────────────────    │
│ ORDER SUMMARY:                  │
│ Subtotal:        ₹245           │
│ Delivery:        ₹0 (Free)      │
│ Taxes:           ₹24.50         │
│ ─────────────────────────────   │
│ TOTAL:           ₹269.50        │
│                                 │
├─────────────────────────────────┤
│ [TRACK ORDER]   [DOWNLOAD RECEIPT]
│                                 │
│ [← CONTINUE SHOPPING]           │
│
└─────────────────────────────────┘
```

**Data Displayed** (All read-only):
- Order ID (unique, database-generated)
- Order status ("Confirmed")
- Total amount
- Full delivery address
- Expected delivery time (estimated, in human-readable format)
- Itemized order items (product name, variant, quantity, price)
- Order summary (subtotal, delivery, taxes, total)

**Buttons**:
- **[TRACK ORDER]**: Navigate to Order Tracking screen
- **[DOWNLOAD RECEIPT]**: Generate PDF receipt, offer download/share/print
- **[← CONTINUE SHOPPING]**: Navigate back to Home screen

**Notifications Triggered**:
- Push: Order confirmation
- Email: Receipt + tracking link
- SMS/WhatsApp: Summary (optional, configurable)

---

## 8. Order Tracking Screen

### Trigger
- Tap "Track Order" from confirmation screen
- Tap order from Order History

### UI Layout
```
┌─────────────────────────────────┐
│ ← ORDER #ORD-20260709-12345     │  ← Order ID (sticky)
├─────────────────────────────────┤
│ ORDER STATUS TIMELINE:          │
│ ✓ Order Placed                  │
│ ✓ Being Prepared                │
│ ✓ Ready for Pickup              │
│ ⏳ On the Way  ← CURRENT        │
│ ○ Delivered (Pending)           │
│                                 │
├─────────────────────────────────┤
│ RIDER DETAILS (Real-time):      │
│ Raj Kumar                        │
│ ⭐ 4.9 (128 deliveries)         │
│ 📞 +91 98765-12345 [Call]       │
│ 💬 [Message]                     │
│ 🚗 Red Activa, KA-05-XY-1234    │
│                                 │
│ 📍 Rider is 2 minutes away      │
│                                 │
├─────────────────────────────────┤
│ LIVE MAP:                        │  ← Google Maps embed
│ [Map showing rider + address]    │
│ Distance: 2 km                   │
│                                 │
├─────────────────────────────────┤
│ DELIVERY INSTRUCTIONS:          │
│ ☐ Leave at door                 │
│ ☐ Leave at gate                 │
│ ☑ Call before arrival (default) │
│ ☐ Avoid ringing bell            │
│                                 │
│ Additional notes:               │
│ "Leave package in shade"        │
│                                 │
├─────────────────────────────────┤
│ CONFIRM RECEIPT:                │
│ [Confirm Receipt]               │  ← Once rider arrives
│
└─────────────────────────────────┘
```

**Status Timeline**:
- Show ordered list of status steps
- Completed steps: ✓ (green checkmark)
- Current step: ⏳ (animated icon)
- Pending steps: ○ (grey circle)
- Show timestamps for completed steps (e.g., "✓ Order Placed at 6:45 PM")

**Rider Details** (Real-time, from Firestore):
- Name, rating, delivery count
- Phone number (tap to call)
- Message button (tap to open SMS/WhatsApp)
- Vehicle details (color, type, plate number)
- Time to arrival (e.g., "2 minutes away")

**Live Map**:
- Embed Google Maps
- Show rider's approximate location (not exact; updates every 30s)
- Show delivery address marker
- Show distance to destination

**Delivery Instructions** (Editable, until rider arrives):
- Checkboxes for common instructions
- Text field for custom notes
- Show current selections

**On Rider Arrival**:
- Rider taps "Arrived" in their app
- App shows "Rider has arrived. Confirm receipt?"
- Customer taps "Confirm Receipt"
- Show OTP field (backend generates OTP, sends to customer phone)

**Delivery Verification** (OTP):
```
Enter OTP sent to +91 98765-43210:

[__][__][__][__][__][__]  ← 6-digit input

[VERIFY]
```
- Backend sends 4-6 digit OTP to customer phone/email
- Customer enters OTP
- Rider enters OTP in their app
- On match: Order status → `delivered`
- Rider takes photo (optional) of delivered package

**Post-Delivery Feedback** (Auto-opens 30s after confirmation):
```
How was your delivery experience?

⭐⭐⭐⭐⭐ (tap to rate)

[Feedback text area]

[Submit]  [Skip]
```
- Show star rating selector
- Optional text feedback
- Submit → store in PostgreSQL + Firestore (for rider rating)

### Data Sources
- **Firestore**: Real-time rider location, order status, delivery details
- **PostgreSQL**: Order metadata, rider assignments, delivery history (source of truth)
- **Render Backend**: Rider location updates, OTP generation & verification

---

## 9. Order History Screen

### Trigger
- Tap account menu → "Order History"
- Tap user profile icon from home

### UI Layout
```
┌─────────────────────────────────┐
│ ← ORDER HISTORY                 │  ← Header
├─────────────────────────────────┤
│ [RECENT] [ARCHIVED]             │  ← Tabs
├─────────────────────────────────┤
│ Order #ORD-20260708-12340       │
│ Today, 7:45 PM | ₹267.50 | ✓    │  ← Summary line
│ 3 items                         │
│ [Quick Reorder]  [View Details] │
│                                 │
│ ─────────────────────────────   │
│ Order #ORD-20260707-12338       │
│ Yesterday, 8:00 PM | ₹245 | ✓   │
│ 4 items                         │
│ [Quick Reorder]  [View Details] │
│                                 │
│ ─────────────────────────────   │
│ Order #ORD-20260701-12320       │
│ 1 week ago | ₹189.75 | ✓        │
│ 2 items                         │
│ [Quick Reorder]  [View Details] │
│                                 │
│ [Load More...]                  │  ← Pagination
│
└─────────────────────────────────┘
```

**Per Order**:
- **Order ID** (bold, dark text)
- **Summary Line**: Date/time, total price, delivery status (✓ = delivered, ⏳ = pending, ✗ = cancelled)
- **Item Count**: "X items"
- **[Quick Reorder]** Button: One-tap add to cart
- **[View Details]** Link: Open detailed order view

**Quick Reorder Behavior**:
- Tap → add all items from order to cart (same quantities, same variants)
- Show toast: "✓ 3 items added to cart"
- Cart badge updates immediately

**View Details**:
- Navigate to order detail screen showing:
  - Full itemized list (product names, variants, quantities, prices)
  - Delivery address
  - Delivery time + status
  - Total breakdown
  - Rider feedback (if delivered)
  - Receipt download option

**Tabs**:
- **[RECENT]**: Orders from last 90 days (default view)
- **[ARCHIVED]**: Orders older than 90 days

**Pagination**: Load 10 orders per batch, show "[Load More...]" button

### Order Frequency Insights (Optional, below history)
```
You usually order:
─────────────────────────────────
🧅 Onion: Every 7 days (Last ordered 3 days ago)
   [Remind Me on Day 6] ← Set reminder
   
🥛 Milk: Every 2 days (Last ordered today)

🍅 Tomato: 3 times per month
   [Remind Me] ← Set reminder
```
- Show products with frequency + last order date
- Option to set automatic reminders (push notification on specified day)
- Backend (Render) runs nightly cron job to send reminders

### Data Sources
- **PostgreSQL**: Order history, items, delivery status (source of truth)
- **Firestore**: Cached order summaries (for fast load)

---

## 10. Wallet Screen

### Trigger
- Tap wallet balance from home header
- Tap account menu → "Wallet"

### UI Layout
```
┌─────────────────────────────────┐
│ ← WALLET                        │  ← Header
├─────────────────────────────────┤
│ YOUR BALANCE:                   │
│                                 │
│         ₹250                    │  ← Large, prominent
│                                 │
│ [ADD MONEY]  [VIEW HISTORY]     │  ← Buttons
│                                 │
├─────────────────────────────────┤
│ RECENT TRANSACTIONS:            │
│                                 │
│ - ₹50 (Cashback on Onion order) │
│   2 days ago                    │
│                                 │
│ + ₹100 (Added via Razorpay)     │
│   5 days ago                    │
│                                 │
│ - ₹30 (Used on Milk order)      │
│   1 week ago                    │
│                                 │
│ [View Full History...]          │
│
└─────────────────────────────────┘
```

**Balance Display** (Large, prominent):
- Show ₹[amount] in bold, large font
- Below: "Available wallet credit"

**[ADD MONEY]** Button:
- Tap → open Razorpay gateway to add money to wallet
- After payment → credit wallet balance + show confirmation

**[VIEW HISTORY]** Button:
- Navigate to Wallet Transaction History (paginated list of all transactions)

**Recent Transactions** (5 most recent):
- Show: amount (+ for credit, - for debit), reason, date
- Tap transaction → show details (order ID, if applicable)

**Full History** (If viewing history):
- Paginated list of all transactions
- Filters: All, Credits (cashback, refunds), Debits (purchases)
- Tap transaction → show details

### Data Sources
- **PostgreSQL**: Wallet balance, transaction ledger (source of truth)
- **Firestore**: Cached wallet balance (for quick access)

---

## 11. Account & Settings Screen

### Trigger
- Tap account icon from home header

### UI Layout
```
┌─────────────────────────────────┐
│ ← ACCOUNT                       │  ← Header
├─────────────────────────────────┤
│ PROFILE:                        │
│ Gaurav Nagar                    │
│ +91 98765-43210                 │
│ [Edit Profile]                  │
│                                 │
├─────────────────────────────────┤
│ ☰ MENU:                         │
│                                 │
│ 💵 Wallet                       │
│ 📦 Order History                │
│ 📍 Saved Addresses              │
│ ❤️ Favorites                    │
│ 🎟️ My Coupons                   │
│ ⭐ Ratings & Reviews            │
│ ⚙️ Settings                     │
│ ❓ Help & Support               │
│ 🚪 Logout                       │
│
└─────────────────────────────────┘
```

**Profile Section**:
- Show name, phone
- [Edit Profile] button → open edit screen (name, email, phone)

**Menu Options**:
- Each option navigates to respective screen
- [Logout] → clear Firebase Auth + local data, navigate to Login

---

## Data Validation & Error Handling

### Real-Time Validation Rules

**Cart Items**:
- Stock check every 10s (against PostgreSQL)
- Price check every 10s (show update if changed)
- Delivery threshold check on any quantity change

**Checkout**:
- Address validation (Google Maps API + custom zone check)
- Slot availability validation (Render backend calculation)
- Payment validation (Razorpay gateway)

**Order Tracking**:
- Real-time status updates via Firestore listeners
- Rider location updates every 30s

### Error Messages

| Scenario | Message | Action |
|----------|---------|--------|
| Network timeout | "No connection. Try again?" | Retry button |
| Out of stock | "Onion (1kg) is now out of stock. Remove it?" | Remove / Keep |
| Price change | "Price updated: ₹45 → ₹48. Accept?" | Accept / Remove |
| Address outside zone | "We don't deliver to this area yet." | Change address |
| No delivery slots | "Slots full. Refresh tomorrow at 12:00 AM." | Retry / Browse |
| Payment failed | "Payment failed: [Reason]. Try again?" | Retry / Different method |
| Barcode not found | "Barcode not recognized. Search by name?" | Search / Scan again |
| Search no results | "Couldn't find 'onoins'. Did you mean 'Onion'?" | Suggested product link |

---

## Loading States

**Global**:
- Skeleton loaders for product cards (never circular progress spinners)
- "Loading..." text overlays for screens
- Max wait: 5 seconds (timeout with error message)

**Per Component**:
- Product images: Placeholder grey box → fade in image
- Cart summary: Show previous totals until refresh completes
- Rider location: Show last-known location until update arrives

---

## Summary of Screens

| Screen | Purpose | Data Source |
|--------|---------|-------------|
| Splash | Startup, session check | Firebase Auth + PostgreSQL |
| Login/Register | Authentication | PostgreSQL + Firebase Auth |
| Home | Discovery, Continue Shopping | Firestore + PostgreSQL |
| Search | Find products by name/barcode/voice | PostgreSQL + Render full-text |
| Product Detail | View variants, price, reviews | PostgreSQL + Firestore |
| Cart | Review items, apply wallet/coupon | Firestore (local) + PostgreSQL |
| Checkout | Address → Slot → Payment | PostgreSQL + Render + Razorpay |
| Order Tracking | Live tracking, rider details | Firestore (real-time) + PostgreSQL |
| Order History | View past orders, quick reorder | PostgreSQL + Firestore |
| Wallet | View balance, transaction history | PostgreSQL |
| Account | Profile, settings, menu | PostgreSQL + Firebase Auth |

---

## End of Functional Specification

All screens, features, validations, and data flows are documented above. This spec is the foundation for implementation by parallel agent teams.
