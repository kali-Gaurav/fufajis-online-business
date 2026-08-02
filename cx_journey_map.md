# Fufaji Customer Journey Map
## The Psychological & Behavioral Path

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec

---

## Overview

This document maps the customer's **emotional journey** through the Fufaji app, from first interaction to repeat ordering. Each stage aligns UX decisions with the customer's psychological state and behavioral intent.

---

## Stage 1: App Launch & Session Restore
### Emotional State: *Anticipation → Familiarity*

**Scenario**: Customer opens the app.
- **First-time user**: App is fresh; they may have just installed from Play Store.
- **Returning user**: App has cached session; they expect to pick up where they left off.

### Key Behaviors
- **First-Time (New Session)**
  - No cart data
  - No order history
  - Firebase Auth is empty or shows login screen
  
- **Returning (Warm Session)**
  - Firebase Auth token is valid
  - Firestore cache shows last viewed products / cart state
  - Render backend re-syncs inventory in background

### UX Decision
- **Splash screen** (2s): Fufaji logo + brief loading animation (no progress bar; just indicator of "loading").
- **Session Check**: 
  - If authenticated → restore cart + show home screen with "Continue Shopping"
  - If not authenticated → show login/register screen
  
- **Data Flow**:
  - Check Firebase Auth token validity
  - Fetch user wallet balance from PostgreSQL (via Supabase Edge Function)
  - Sync Firestore product cache from latest PostgreSQL state
  - Show home screen once wallet + products are ready (5s max)

**Emotional Outcome**: Customer feels the app "remembers them" and is ready to serve.

---

## Stage 2: Discovery & "Continue Shopping"
### Emotional State: *Curiosity → Focused Intent*

**Scenario**: Customer lands on home screen. They want to know: *"What's available? What did I buy last time?"*

### Key Behaviors
- **Habitual Purchasing**: 70% of orders repeat from last 5 purchases.
- **Seasonal Awareness**: Some items (onions, rice) are staples; others (mango, watermelon) are seasonal.
- **Browse Inertia**: Customers avoid scrolling through full catalog for repeated items.

### UX Decision

**Home Screen Layout (Top to Bottom)**:

1. **Header** (Sticky)
   - Fufaji logo (left)
   - Wallet balance (right, clickable → wallet screen)
   - Cart icon with badge count (right, clickable → cart)

2. **"Continue Shopping" Section** (Hero area, ~25% of screen height)
   - **Display**: Last 3 ordered products (high-confidence re-purchases)
   - **Cards**: Ultra-minimal → Image (60% of card), Name (1 line), Price (below), Add button
   - **Behavior**: Tap → opens Product Detail with last-ordered size/weight selected
   - **Psychology**: "You bought this before. Want it again?" → Reduces friction

3. **Search Bar** (Full-width, sticky below header)
   - Placeholder: "Search by name, barcode, or speak..."
   - Icons: Search (left), Mic (right for voice), Barcode scanner icon
   - Psychology: "Quick access to what you need"

4. **Category Carousel** (Optional; only if categories are stable)
   - Horizontal scroll: Vegetables, Dairy, Spices, etc.
   - Shows category image + count ("8 items")
   - Tap → filters products by category

5. **All Products Grid** (Below search)
   - 2-column grid (or 1 column on narrow devices)
   - Infinite scroll (pagination: 20 items per batch)
   - Cards show: Image, Name, Price, Quick-Add button
   - Out-of-stock items show "Notify Me" button instead

6. **Loading Placeholder**
   - Skeleton loaders for product cards (no spinners)
   - Gives perception of data loading smoothly

### Data Sources
- **Firestore Cache**: Products, availability, prices (synced from PostgreSQL every 5 min)
- **PostgreSQL Source of Truth**: Actual inventory, pricing, product metadata
- **User Profile**: Last 5 orders (cached in Firestore, source in PostgreSQL)

**Emotional Outcome**: Customer sees familiar items first, reducing decision fatigue. Search is immediately accessible.

---

## Stage 3: Search & Discovery
### Emotional State: *Focused Intent → Confident Selection*

**Scenario**: Customer doesn't see what they want in "Continue Shopping" → uses search.

### Key Behaviors
- **Typo Tolerance**: "Onion" might be typed as "onoins", "oinon", "onin"
- **Multi-lingual**: Customers may search in Hindi (प्याज़), English (Onion), or mixed
- **Synonyms**: "Tomato" = "Tamatar" (Hindi); "Coriander" = "Cilantro" = "Dhania"
- **Barcode Scanning**: For bulk/branded items, customers may scan rather than search
- **Voice Search**: Hands-free for busy kitchens

### UX Decision

**Search Flow**:

1. **Input Phase**
   - Tap search bar → keyboard opens (auto-focus)
   - Display recent searches (5 items, cached locally)
   - Display popular searches (top 5, from analytics)

2. **Query Processing**
   - User types → debounce 300ms → API call to backend search function
   - Search API queries PostgreSQL with:
     - Fuzzy match on product name (Levenshtein distance ≤ 2)
     - Full-text search on aliases (Hindi names, synonyms)
     - Tag search (e.g., "organic", "fresh", "local")
   - Return: Top 10 results, ranked by relevance + stock availability

3. **Results Display**
   - Show matching products in 2-column grid
   - Highlight matched term in product name (e.g., "**Onion** - Red, 1kg")
   - Show price + availability ("In stock", "Low stock", "Out of stock")
   - If no results → show "Couldn't find 'onoins'. Did you mean 'Onion'?" with suggestion link

4. **Voice Search**
   - Tap mic icon → permission check (audio recording)
   - Record speech → send to backend (Render service with Deepgram API or similar)
   - Transcribe to text
   - Return results same as text search

5. **Barcode Scanner**
   - Tap barcode icon → camera permission check
   - Scan barcode → send to backend (barcode lookup against PostgreSQL SKU table)
   - If found → open Product Detail with that product
   - If not found → show "Barcode not recognized. Try searching by name."

### Data Sources
- **PostgreSQL**: Product names, aliases, tags, barcode mappings (source of truth)
- **Elasticsearch or Render Full-Text Service**: Fuzzy search index (rebuilt daily)
- **Firestore Cache**: Popular searches, recent searches (updated locally)

**Emotional Outcome**: Customer finds what they need quickly, regardless of how they search. Language & typo tolerance feel smart.

---

## Stage 4: Product Detail & Variant Selection
### Emotional State: *Confident Selection → Value Assessment*

**Scenario**: Customer taps a product → wants to see options (sizes, weights, prices), understand value.

### Key Behaviors
- **Price Sensitivity**: "Is this good value? What's the price per kg?"
- **Weight/Size Options**: "I want 500g, not 1kg" → need variant clarity
- **Freshness Assurance**: Customers want to know when the product was stocked
- **Reviews/Ratings**: Social proof (other customers' feedback)
- **Quick Decisions**: Most customers decide within 10 seconds

### UX Decision

**Product Detail Screen**:

1. **Header** (Fixed at top)
   - Back button (left)
   - Share button (right)
   - Cart icon with count (far right)

2. **Image Section** (50% of screen on portrait)
   - Large product image (tappable → expand to full-screen carousel if multiple images exist)
   - Out-of-stock overlay if applicable

3. **Product Info Section** (Below image)
   - Product Name (bold, large)
   - Rating + Review count (e.g., "4.8 ⭐ (42 reviews)")
   - Brief description (1-2 lines, e.g., "Fresh, organic red onions from local farm")

4. **Variant Selection** (Critical UX)
   - **For Weight-Based Products** (Onion, Potato):
     ```
     Available sizes:
     [ ] 500g   ₹25  (₹50/kg) 
     [✓] 1kg    ₹45  (₹45/kg)  ← Selected
     [ ] 2kg    ₹85  (₹42.50/kg)
     ```
     - Show price per unit (e.g., ₹45/kg) for easy comparison
     - Highlight best value visually (e.g., 2kg with "Best Value" badge)
   
   - **For Pack-Based Products** (Milk, Yogurt):
     ```
     [ ] 250ml  ₹20
     [✓] 500ml  ₹35  ← Selected
     [ ] 1L     ₹60
     ```
   
   - **For Piece-Based Products** (Eggs, Coconut):
     ```
     [ ] 6 eggs    ₹30
     [✓] 12 eggs   ₹55  ← Selected
     [ ] 30 eggs   ₹125
     ```
   
   - **For Custom Value** (Herbs like Coriander):
     ```
     Available quantities (by value):
     [ ] ₹25 worth
     [✓] ₹50 worth  ← Selected
     [ ] ₹100 worth
     ```

5. **Quantity Control** (Below variants)
   - Quantity selector: `[-] 1 [+]` (disabled if out of stock)
   - Shows selected total price (e.g., "₹45 × 2 = ₹90")

6. **Add to Cart Button** (Full-width, primary color, sticky below content)
   - Large, tappable, with ripple effect
   - Text: "Add to Cart"
   - Disabled state if out of stock (greyed out, shows "Out of Stock")

7. **Stockings & Freshness Info**
   - "Stocked: Today at 7:00 AM"
   - "Availability: 45 units left"

8. **Customer Reviews Section** (Below, collapsible)
   - Star rating breakdown (e.g., "10 × ⭐⭐⭐⭐⭐, 2 × ⭐⭐⭐⭐")
   - Recent reviews (e.g., "Fresh and sweet! - Priya, 2 days ago")
   - "See all reviews" link

### Data Sources
- **PostgreSQL**: Product metadata, variants, pricing, stock, reviews (source of truth)
- **Firestore Cache**: Product details, reviews (synced from PostgreSQL)

**Emotional Outcome**: Customer confidently selects the right variant based on value, sees social proof, and knows freshness.

---

## Stage 5: Cart & Real-Time Recalculation
### Emotional State: *Accumulating Confidence → Tactical Review*

**Scenario**: Customer has added 3-5 items → reviews cart, sees total, notices delivery fee.

### Key Behaviors
- **Minimum Order Check**: "Is my cart ≥ ₹500 for free delivery?"
- **Price Anxiety**: Wants to see exact breakdown (product + delivery + taxes)
- **Wallet Awareness**: "Can I use my wallet credit?"
- **Last-Minute Removals**: May remove items if cart exceeds budget

### UX Decision

**Cart Screen**:

1. **Header** (Sticky)
   - Back button (left)
   - "Cart" title (center)
   - Empty cart icon / text (if no items)

2. **Cart Items Section** (Scrollable)
   - Each item shows:
     - Product image (left, 60x60 px)
     - Product name + variant (e.g., "Onion - 1kg", "Milk - 500ml")
     - Price × quantity (e.g., "₹45 × 2 = ₹90")
     - Quantity control: `[-] 2 [+]` (tap ± to adjust, or long-press to delete)
   - Item-level actions:
     - Swipe left → "Remove" button (confirmation)
     - Tap product → re-open Product Detail (allow variant change)

3. **Cart Summary Section** (Sticky, below items, white background)
   - **Itemized Breakdown**:
     ```
     Subtotal (3 items)     ₹245
     Delivery Fee           ₹0 (Free! Min order ₹200)
     Taxes                  ₹24.50
     ──────────────────────────
     Total                  ₹269.50
     ```
   - **Wallet Application**:
     - Show available wallet balance (e.g., "Wallet: ₹100")
     - Checkbox: "Apply wallet credit"
     - If checked → show "Amount after wallet: ₹169.50"
   
   - **Promo Code Field**:
     - Input field: "Enter promo code or tap to see available offers"
     - Tap → show list of active coupons (e.g., "SUMMER20: 20% off on vegetables")

4. **Checkout Button** (Full-width, primary color, sticky at bottom)
   - Text: "Proceed to Checkout"
   - Disabled if cart is empty
   - Shows total prominently (e.g., "Checkout • ₹269.50")

5. **Real-Time Validation** (Automatic, no user action needed)
   - **Delivery Threshold Check**: 
     - If subtotal < ₹200 → show "Add ₹XX more for free delivery"
     - If subtotal ≥ ₹200 → show "Free delivery unlocked!"
   - **Stock Check**:
     - On cart load → query PostgreSQL for current stock of each item
     - If any item now out of stock → show modal "Onion (1kg) is now out of stock. Remove it?" with Remove/Keep buttons
   - **Price Check**:
     - If product price changed since added → show "Price updated: ₹45 → ₹48" with accept/reject option

6. **Continue Shopping Link**
   - "Browse More Products" link at top (or bottom, depending on space)
   - Tap → return to home screen, cart persists

### Data Sources
- **PostgreSQL**: Stock levels, pricing, delivery rules, taxes (source of truth)
- **Firestore Cache**: Cart items (cached locally in app via Provider)
- **Real-time Sync**: Cart summary refreshed every 10s to catch price/stock changes

**Emotional Outcome**: Customer sees exact cost, feels in control, motivated by free delivery threshold, and can apply wallet credit.

---

## Stage 6: Checkout Flow
### Emotional State: *Tactical Review → Confidence → Trust*

**Scenario**: Customer taps "Proceed to Checkout" → provides address, selects delivery, pays.

### Key Behaviors
- **Address Reuse**: 80% of customers use saved address; only new customers or special orders change it
- **Delivery Time Preference**: Morning delivery (6-9 AM) is most preferred; evening (7-10 PM) is second
- **Payment Method**: Razorpay offers card, UPI, NetBanking, wallet—UPI is fastest
- **Confirmation Trust**: Customer wants to see order confirmation immediately

### UX Decision

**Checkout Flow** (Multi-step, but seamless):

1. **Delivery Address Step**
   - Show last-used address (if exists):
     ```
     Delivery to:
     ┌─────────────────────────────┐
     │ Gaurav Nagar                │
     │ 123 MG Road, Apt 5B         │
     │ Bangalore, 560001           │
     │ +91 98765-43210            │
     └─────────────────────────────┘
     [ ] Use this address
     ```
   - If no saved address or customer taps "Change Address":
     - Google Maps auto-complete address input
     - Collect: Full Name, Phone, Full Address, Landmark
     - Option to save for future ("Save as home address")
   - **Validation**:
     - Ping backend → check if address is within delivery zone
     - If outside zone → show "We don't deliver to this area yet"
     - If inside zone → proceed

2. **Delivery Time Step**
   - Show available delivery slots (based on current time + inventory readiness):
     ```
     Select delivery time:
     
     ○ 6:00 AM - 8:00 AM (Earliest) ⏰
     ○ 8:00 AM - 10:00 AM
     ● 7:00 PM - 9:00 PM (Next available, pre-selected)
     ○ 9:00 PM - 11:00 PM
     ```
   - If no slots available → show "Slots full. Try again tomorrow at 12:00 AM" (refresh at midnight)
   - **Dynamic Slot Calculation**:
     - Backend (Render) calculates based on:
       - Current inventory availability
       - Rider capacity + current load
       - Traffic patterns (peak vs. off-peak)

3. **Payment Method Step**
   - Show payment options:
     ```
     Payment Method
     
     ◉ UPI (Recommended, fastest)
     ○ Debit/Credit Card
     ○ Net Banking
     ○ Razorpay Wallet
     ```
   - Display order summary (read-only):
     ```
     Subtotal        ₹245
     Delivery        ₹0
     Taxes           ₹24.50
     Wallet Applied  -₹0
     ────────────────────
     Total           ₹269.50
     ```

4. **Confirmation Step** (Before payment)
   - Show final confirmation:
     ```
     Order Summary
     ─────────────────────────────
     ✓ Items:
       - Onion (1kg) × 2 = ₹90
       - Milk (500ml) × 1 = ₹35
       - ... (3 items total)
     ✓ Deliver to: [Address]
     ✓ Delivery Time: 7:00 PM - 9:00 PM
     ✓ Payment: UPI
     ─────────────────────────────
     Total: ₹269.50
     
     [Cancel Order]  [Confirm & Pay]
     ```

5. **Payment Processing**
   - Tap "Confirm & Pay" → Razorpay gateway opens (UPI app or card entry)
   - **On Success**:
     - Razorpay webhook → Render backend → PostgreSQL transaction:
       - Insert order record (status: `pending_payment` → `confirmed`)
       - Deduct from inventory (reserved → sold)
       - Apply wallet credit (if used)
       - Sync to Firestore for real-time updates
     - Show celebration animation (Lottie) + "Payment Successful!"
     - Auto-navigate to Order Confirmation screen (1s delay)
   - **On Failure**:
     - Show error modal: "Payment failed. Try again or use a different method."
     - Return to Payment Method step (cart preserved)

6. **Order Confirmation Screen**
   - Show:
     ```
     ✅ Order #ORD-20260709-12345
     
     Status: Confirmed ✓
     Total: ₹269.50
     
     Delivery Address:
     Gaurav Nagar, 123 MG Road, Apt 5B, Bangalore
     
     Expected Delivery: 7:30 PM (Estimated)
     Your delivery partner will call 15 min before arrival.
     
     [Track Order]  [Download Receipt]
     ```
   - **Notifications Triggered**:
     - Push: "Order confirmed! Delivery at 7:30 PM"
     - Email: Order receipt + tracking link
     - SMS (optional): Order ID + delivery time
     - WhatsApp (optional): Order summary + tracking link

### Data Sources
- **PostgreSQL**: Addresses (saved), delivery zones, slots, order records, inventory (source of truth)
- **Firestore**: Real-time order status updates
- **Razorpay**: Payment processing & webhooks
- **Render Backend**: Address validation, slot calculation, webhook handling

**Emotional Outcome**: Customer feels secure, sees clear confirmation, and trusts the order is locked in.

---

## Stage 7: Order Fulfillment & Delivery
### Emotional State: *Trust → Anticipation → Satisfaction*

**Scenario**: Order is confirmed → customer tracks delivery → receives order.

### Key Behaviors
- **Real-Time Tracking**: Customer wants to know rider location (not exact, but "5 min away")
- **Rider Communication**: Wants to know rider name, phone number, vehicle details
- **Flexible Delivery**: May allow rider to leave package at door or gate
- **Completion Feedback**: Wants to rate delivery experience

### UX Decision

**Order Tracking Screen** (Live, updated via Firestore):

1. **Order Status Timeline** (Visual, top of screen)
   ```
   Order Placed (✓ Completed)
   ↓
   Being Prepared (✓ Completed)
   ↓
   Ready for Pickup (✓ Completed)
   ↓
   On the Way (⏳ In Progress)  ← Current
   ↓
   Delivered (Pending)
   ```

2. **Rider Details** (Real-time, from Firestore)
   ```
   Rider: Raj Kumar
   ⭐ 4.9 (128 deliveries)
   📞 +91 98765-12345
   🚗 Red Activa, KA-05-XY-1234
   
   📍 Rider is 2 minutes away
   [Call Rider]  [Message]
   ```

3. **Live Map** (Below rider details)
   - Show rider's approximate location (not exact; updates every 30s)
   - Show delivery address marker
   - Distance indicator (e.g., "2 km away")

4. **Delivery Instructions** (Editable until rider arrives)
   ```
   Special Instructions:
   ☐ Leave at door
   ☐ Leave at gate
   ☐ Call before arrival (default)
   ☐ Avoid ringing bell
   
   Additional notes: "Leave package in shade"
   ```

5. **On Delivery**
   - Rider taps "Arrived" → sends push notification to customer
   - Customer taps "Confirm Receipt" in app → order status → `delivered`
   - **Delivery Verification** (Optional OTP):
     - Backend sends OTP to customer phone
     - Customer provides OTP to rider
     - Rider enters OTP in their app → confirms delivery
     - Adds photo (rider takes quick photo of delivered package)

6. **Post-Delivery Feedback** (Auto-opens 30s after confirmation)
   ```
   How was your delivery experience?
   
   ⭐⭐⭐⭐⭐ (tap to rate)
   
   [Feedback text area]
   
   [Submit]  [Skip]
   ```

### Data Sources
- **Firestore**: Real-time rider location, order status, delivery details
- **PostgreSQL**: Source of truth for order status, rider assignments
- **Render Backend**: Rider location updates (from rider app), OTP generation & verification

**Emotional Outcome**: Customer feels tracked, secure, and in control. Post-delivery feedback strengthens trust for future orders.

---

## Stage 8: Reorder & History
### Emotional State: *Satisfaction → Habitual Intent*

**Scenario**: Order delivered → customer checks order history → wants to reorder similar items.

### Key Behaviors
- **Habitual Repurchasing**: Same items on weekly/bi-weekly basis
- **Seasonal Variations**: Items may differ by season (tomatoes year-round, mangoes summer-only)
- **Budget Awareness**: May try to order within similar price range

### UX Decision

**Order History Screen** (Accessible from Home or Account):

1. **Recent Orders List** (Scrollable)
   - Each order shows:
     ```
     Order #ORD-20260708-12340
     3 items • ₹267.50 • Today, 7:45 PM ✓ Delivered
     
     [Quick Reorder]  [View Details]
     ```
   - Tap order → shows detailed view (items, address, delivery feedback, receipt)

2. **Quick Reorder Button** (One-tap)
   - Tap "Quick Reorder" → adds same items to cart with same quantities
   - Shows notification: "✓ 3 items added to cart"
   - Customer can adjust quantities before checkout

3. **Order Frequency Insights** (Below history, optional)
   ```
   You usually order:
   - Onion: Every 7 days
   - Milk: Every 2 days
   - Tomato: 3 times per month
   
   [Remind Me] ← Auto-remind on day 6 for Onion
   ```

### Data Sources
- **PostgreSQL**: Order history, items ordered, delivery status (source of truth)
- **Firestore**: Cached order summaries (for fast load)

**Emotional Outcome**: Customer can easily re-purchase familiar items, feeling the app is their trusted shopping companion.

---

## Summary: Emotional Journey

| Stage | Emotional State | UX Goal | Success Metric |
|-------|-----------------|---------|-----------------|
| 1. Launch | Anticipation → Familiarity | Restore session, show home | 5s load time |
| 2. Discovery | Curiosity → Focused Intent | "Continue Shopping" visible | 3+ items in first view |
| 3. Search | Focused Intent → Confident | Find item in <3 taps | Typo tolerance, voice work |
| 4. Product Detail | Confident → Value Assessment | Show variants, price/kg, reviews | 10s decision time |
| 5. Cart | Accumulating → Tactical Review | Show breakdown, wallet, threshold | Cart updates <2s |
| 6. Checkout | Review → Trust | Fast, secure, clear confirmation | <3 min checkout |
| 7. Delivery | Trust → Satisfaction | Real-time tracking, rider contact | Feedback submitted |
| 8. Reorder | Satisfaction → Habit | One-tap quick reorder | 70% repeat rate |

---

## Technical Dependencies

- Firebase Auth (session validation)
- Supabase PostgreSQL (source of truth: products, orders, inventory)
- Firestore (real-time sync layer: products, cart, orders)
- Render Backend (address validation, slot calculation, webhook handling)
- Razorpay API (payment processing)
- Google Maps API (address autocomplete)
- Push Notifications (Firebase Cloud Messaging)
- Deepgram or similar (voice search transcription)

---

## Next Steps

1. Review this journey map for alignment with business goals
2. Proceed to **Functional Specification** (cx_functional_spec.md) for screen-by-screen details
3. Design System will codify visual language
4. Agents will implement this journey in parallel
