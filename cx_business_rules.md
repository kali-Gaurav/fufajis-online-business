# Fufaji Customer App: Business Rules & Product Architecture
## Logic, Pricing, Inventory, and Cart Management

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec  
**Related**: cx_functional_spec.md, cx_journey_map.md

---

## 1. Product Types & Variants

### 1.1 Weight-Based Products
**Definition**: Sold by weight (kg, 500g, etc.)  
**Examples**: Onion, Potato, Tomato, Carrot, Beans

**Variant Structure**:
```json
{
  "productId": "onion-001",
  "name": "Onion - Red",
  "type": "weight_based",
  "variants": [
    {
      "weight": "500g",
      "price": 25,
      "pricePerKg": 50,
      "stock": 100,
      "sku": "ONION-500G-001"
    },
    {
      "weight": "1kg",
      "price": 45,
      "pricePerKg": 45,
      "stock": 50,
      "sku": "ONION-1KG-001"
    },
    {
      "weight": "2kg",
      "price": 85,
      "pricePerKg": 42.50,
      "stock": 30,
      "sku": "ONION-2KG-001"
    }
  ]
}
```

**Pricing Rule**:
- All variants available simultaneously
- Larger size should have better per-kg price (incentivizes bulk purchase)
- Display both absolute price and per-kg price for comparison
- Highlight "Best Value" variant (lowest per-kg price)

**Stock Management**:
- Each variant has independent stock count
- Total stock = sum of all variants
- When stock of one variant depletes, others remain available

---

### 1.2 Pack-Based Products
**Definition**: Pre-packaged in fixed sizes (500ml, 1L, etc.)  
**Examples**: Milk, Yogurt, Oil, Juice

**Variant Structure**:
```json
{
  "productId": "milk-001",
  "name": "Cow Milk - Fresh",
  "type": "pack_based",
  "variants": [
    {
      "size": "250ml",
      "price": 20,
      "stock": 200,
      "sku": "MILK-250ML-001"
    },
    {
      "size": "500ml",
      "price": 35,
      "stock": 150,
      "sku": "MILK-500ML-001"
    },
    {
      "size": "1L",
      "price": 60,
      "stock": 100,
      "sku": "MILK-1L-001"
    }
  ]
}
```

**Pricing Rule**:
- Fixed price per pack (no negotiation)
- Larger pack has lower price-per-unit (incentivizes bulk)
- Display per-ml or per-unit cost for comparison

**Stock Management**:
- Strict pack integrity (no loose packs)
- If pack-based product out of stock, show "Notify Me"

---

### 1.3 Piece-Based Products
**Definition**: Sold by count (6 eggs, 12 eggs, 30 eggs, coconuts, etc.)  
**Examples**: Eggs, Coconuts, Limes

**Variant Structure**:
```json
{
  "productId": "eggs-001",
  "name": "Farm Fresh Eggs",
  "type": "piece_based",
  "variants": [
    {
      "quantity": "6",
      "price": 30,
      "stock": 100,
      "sku": "EGGS-6-001"
    },
    {
      "quantity": "12",
      "price": 55,
      "stock": 80,
      "sku": "EGGS-12-001"
    },
    {
      "quantity": "30",
      "price": 125,
      "stock": 40,
      "sku": "EGGS-30-001"
    }
  ]
}
```

**Pricing Rule**:
- Unit cost should decrease with larger quantity
- Display price-per-piece for comparison

**Stock Management**:
- Each variant tracks available pieces
- No partial packs

---

### 1.4 Custom Value Products
**Definition**: Sold by monetary value (e.g., ₹25 worth of coriander)  
**Examples**: Herbs, Spices, Leafy Greens (Coriander, Cilantro, Mint, Curry Leaves)

**Variant Structure**:
```json
{
  "productId": "coriander-001",
  "name": "Fresh Coriander",
  "type": "custom_value",
  "variants": [
    {
      "value": 25,
      "quantity": "Small bundle (~50g)",
      "stock": 50,
      "sku": "CORIANDER-25-001"
    },
    {
      "value": 50,
      "quantity": "Medium bundle (~100g)",
      "stock": 40,
      "sku": "CORIANDER-50-001"
    },
    {
      "value": 100,
      "quantity": "Large bundle (~200g)",
      "stock": 20,
      "sku": "CORIANDER-100-001"
    }
  ]
}
```

**Pricing Rule**:
- Price is fixed by value (₹25, ₹50, ₹100)
- Quantity is approximate (natural product variability)
- No per-unit comparison needed (value-based)

**Stock Management**:
- Each value variant tracked separately
- Stock represents number of bundles available

---

### 1.5 Bundle Products
**Definition**: Multiple items packaged together at a discount  
**Examples**: "Breakfast Bundle" (Milk + Eggs + Toast), "Curry Kit" (Spices + Oil + Tomato)

**Variant Structure**:
```json
{
  "productId": "breakfast-bundle-001",
  "name": "Breakfast Bundle",
  "type": "bundle",
  "bundleItems": [
    {
      "productId": "milk-001",
      "variantId": "MILK-500ML-001",
      "quantity": 1,
      "basePrice": 35
    },
    {
      "productId": "eggs-001",
      "variantId": "EGGS-6-001",
      "quantity": 1,
      "basePrice": 30
    },
    {
      "productId": "bread-001",
      "variantId": "BREAD-400G-001",
      "quantity": 1,
      "basePrice": 20
    }
  ],
  "bundlePrice": 70,
  "discount": 15,
  "stock": 25,
  "sku": "BUNDLE-BREAKFAST-001"
}
```

**Pricing Rule**:
- Base price = sum of individual items (₹85)
- Bundle discount = fixed amount or percentage (₹15 off → ₹70 total)
- Display savings prominently: "Save ₹15!"

**Stock Management**:
- Bundle stock is independent (not tied to individual item stock)
- If any bundle item goes out of stock, bundle can't be ordered (show "Out of Stock")
- No partial bundles

---

## 2. Inventory Management

### 2.1 Three-Layer Inventory Model

**Layers**:
1. **Available Stock** (`availableStock`): Ready to purchase, not reserved
2. **Reserved Stock** (`reservedStock`): In cart or pending payment
3. **Sold Stock** (`soldStock`): Paid and delivered

**Total Stock Equation**:
```
totalStock = availableStock + reservedStock + soldStock
```

### 2.2 Inventory Transitions

#### Checkout Flow (Cart → Confirmed Order)
```
Step 1: User adds to cart
  availableStock: 100 → 99
  reservedStock: 0 → 1
  (Cart is local, not reserved yet)

Step 2: User completes checkout, payment processing
  (Item remains in reservedStock while payment pending)

Step 3: Payment succeeds (webhook received)
  availableStock: 99 (unchanged)
  reservedStock: 1 → 0
  soldStock: 0 → 1
  (Order confirmed, inventory locked)

Step 4: Order delivered (OTP verified)
  soldStock: 1 (remains, for analytics)
  (Final state)
```

#### Order Cancellation (Cart or Pending)
```
User cancels order (before payment):
  availableStock: 99 → 100
  reservedStock: 1 → 0
  (Returns to available)

Customer cancels order (after payment, within 24h):
  soldStock: 1 → 0
  availableStock: 100 → 101
  (Item re-listed, refund initiated)
```

### 2.3 Cart Reservation Logic

**Duration**: 
- Items reserved for 24 hours (or configurable)
- If not purchased within 24h, auto-release to availableStock

**Auto-Release Job** (Render backend, runs hourly):
```
FOR each cart item older than 24h:
  IF payment not confirmed:
    RELEASE item (reservedStock → availableStock)
    NOTIFY user: "Your cart reservation expired"
```

**Real-Time Validation** (Every 10s, on cart screen):
```
FOR each item in cart:
  IF currentAvailableStock < cartQuantity:
    SHOW modal: "Only X left in stock. Reduce quantity?"
    OPTIONS: [Reduce to X] [Remove] [Keep trying]
```

### 2.4 Stock Display Rules

**Home / Search**:
- Show product only if `availableStock > 0`
- Hide out-of-stock items (or show with [Notify Me])

**Product Detail**:
- Show available quantity: "45 units left"
- Update in real-time (every 10s from Firestore)
- If stock drops to 0, show "Out of Stock" overlay

**Cart**:
- Validate stock on every screen load
- If item now out of stock → show "This item is no longer available. Remove?"
- If quantity exceeds available → show "Only X available. Reduce quantity?"

**Checkout**:
- Final stock check before payment
- If any item out of stock → show "X is out of stock. Checkout cancelled."
- Return to cart for adjustment

---

## 3. Pricing Rules

### 3.1 Base Pricing

**Components**:
- **Product Price** (`basePrice`): Set by shop owner
- **Tax** (`taxPercentage`): 0%, 5%, 12%, 18% (configurable per product)
- **Markup** (optional): For future vendor model
- **Final Price** = basePrice + (basePrice × taxPercentage / 100)

**Display Pricing**:
- Show final price to customer (all-inclusive)
- Include tax in displayed price (no surprise at checkout)
- Breakdown available: "₹45 (₹40 product + ₹5 tax)"

**Price Updates** (Admin changes price):
- Only new orders reflect new price
- Existing carts show old price until next app refresh
- On refresh, show price change notification: "Price updated: ₹45 → ₹48"

---

### 3.2 Delivery Charges

**Rules**:
- Base delivery charge: ₹0 - ₹50 (configurable)
- Free delivery threshold: Minimum order value (default ₹200)
- Distance-based surcharge (optional): +₹10 per km beyond 2km

**Calculation** (Per order):
```
IF orderSubtotal >= freeDeliveryThreshold:
  deliveryCharge = 0
ELSE:
  deliveryCharge = baseDeliveryCharge + distanceSurcharge
  
totalWithDelivery = orderSubtotal + deliveryCharge + taxes
```

**Display**:
- On cart: Show "Free delivery unlocked! Min order ₹200" if close
- On cart: Show "Add ₹X more for free delivery"
- On checkout: Show delivery charge breakdown

**Incentive**:
- Suggest adding ₹10-20 more items to unlock free delivery
- Show product recommendations to reach threshold

---

### 3.3 Wallet Credits

**Definition**: Customer pre-paid balance, usable for discounts

**Rules**:
- Wallet balance resets daily (not cumulative per day)
- Can be used partially (e.g., ₹50 credit, use ₹30 on order)
- Cannot exceed order total (balance = min(walletBalance, orderTotal))
- Applied before final payment (reduces amount owed)

**Calculation**:
```
walletUsed = min(availableWalletBalance, orderTotal)
paymentRequired = orderTotal - walletUsed

IF paymentRequired > 0:
  CHARGE Razorpay for paymentRequired
ELSE:
  COMPLETE order (no payment needed)
```

**Earning Wallet Credits** (Cashback):
- On delivery confirmation: +₹5-10 (configurable per product)
- On referral signup: +₹50 (one-time)
- On special promotions: Variable

**Ledger** (PostgreSQL `wallet_transactions` table):
- Every credit/debit logged with timestamp
- Reason tracked (e.g., "Cashback - Order ORD-123", "Referral bonus")
- Visible to customer in Wallet History

---

### 3.4 Coupons & Promo Codes

**Types**:
1. **Percentage Off**: 10%, 20%, etc.
2. **Fixed Amount Off**: ₹50 off, ₹100 off
3. **Free Delivery**: Waives delivery charge
4. **Bundle Discount**: Special price on bundle

**Coupon Rules**:
```
IF couponCode is valid:
  IF minimumOrderValue met:
    IF couponUsageLimit not exceeded:
      IF userNotAlreadyUsedThisCoupon:
        APPLY discount
        SHOW newTotal with discount applied
      ELSE:
        SHOW error: "You've already used this coupon"
    ELSE:
      SHOW error: "Coupon usage limit reached"
  ELSE:
    SHOW error: "Minimum order ₹[amount] required"
ELSE:
  SHOW error: "Invalid coupon code"
```

**Coupon Visibility**:
- Show available coupons in checkout (modal with list)
- Show coupon benefits on cart (e.g., "SUMMER20: 20% off on vegetables")
- Auto-apply best coupon (optional feature)

**Coupon Limits**:
- Per-user limit: Max uses per customer (e.g., 1 per month)
- Global limit: Max total uses (e.g., 100 uses total)
- Expiry: Set start and end date
- Category restriction: Valid only for certain products

---

## 4. Order Management

### 4.1 Order State Machine

**States** (Strict Progression):
```
PENDING_PAYMENT
  ↓ (Payment received)
CONFIRMED
  ↓ (Order accepted by shop)
PROCESSING
  ↓ (Items packed)
PACKED
  ↓ (Handed to rider)
SHIPPED
  ↓ (In delivery)
DELIVERED
  ↓ (Confirmed by customer OTP)
COMPLETED
  ✓ (Final state)

Alternative paths:
PENDING_PAYMENT → CANCELLED (user cancels or payment fails)
CONFIRMED → CANCELLED (user cancels within 5 min)
PROCESSING → FAILED_DELIVERY (delivery attempt fails)
FAILED_DELIVERY → RETRY_DISPATCH (reattempt delivery)
FAILED_DELIVERY → RETURNED (customer refuses order)
SHIPPED → FAILED_DELIVERY
```

**Transitions** (Backend-Only):
- No direct client-side state change
- All transitions via Supabase Edge Function or Render backend
- Emit Firestore update for real-time UI sync

### 4.2 Order Cancellation

**Allowed Windows**:
- **Before Payment**: Cancel anytime (release reserved inventory)
- **After Payment, Within 5 min**: Cancel with full refund (release inventory)
- **After 5 min, Before Packing**: Cancel with 10% cancellation fee
- **After Packed**: Cancellation not allowed (refund only if delivery fails)

**Refund Logic**:
```
IF cancelWithin5Min:
  refundAmount = orderTotal
  refundMethod = ORIGINAL_PAYMENT_METHOD
ELSE IF cancelBeforePacking:
  refundAmount = orderTotal × 0.9
  cancellationFee = orderTotal × 0.1
  refundMethod = WALLET (instant) or PAYMENT_METHOD (2-3 days)
ELSE:
  CANNOT CANCEL
  SUGGEST: Wait for delivery, then refuse
```

**Inventory Release**:
```
ON order cancellation:
  FOR each item in order:
    IF reservedStock exists:
      reservedStock → availableStock
    IF soldStock exists (payment already processed):
      soldStock → availableStock
```

---

### 4.3 Refund Processing

**Triggered By**:
- Order cancellation (within window)
- Delivery failure (rider couldn't deliver)
- Customer return/damage claim
- Admin action

**Refund Methods**:
1. **Wallet Credit** (Instant):
   - Add credit to customer wallet immediately
   - Log as "Refund for Order ORD-123"
   - Available for next purchase

2. **Original Payment Method** (2-3 business days):
   - Razorpay reversal (if card/UPI)
   - Bank transfer (if necessary)
   - Show message: "Refund processing. Check account in 2-3 days"

3. **No Refund** (Special cases):
   - Non-delivery due to customer address error → Store credit only

**Refund Ledger** (PostgreSQL):
```json
{
  "refundId": "REF-20260709-001",
  "orderId": "ORD-20260709-12345",
  "customerId": "cust-001",
  "refundAmount": 269.50,
  "refundMethod": "wallet",
  "reason": "Delivery failure",
  "status": "processed",
  "processedAt": "2026-07-09T18:30:00Z"
}
```

---

## 5. Delivery Management

### 5.1 Delivery Zone & Slot Calculation

**Zone Definition** (PostgreSQL table: `delivery_zones`):
```json
{
  "zoneId": "zone-001",
  "name": "Central Bangalore",
  "polygon": [[12.9352, 77.6245], [12.9432, 77.6325], ...],
  "enabled": true,
  "deliveryCharge": 0,
  "slotConfig": {
    "earlyMorning": "6:00 AM - 8:00 AM",
    "lateMorning": "8:00 AM - 10:00 AM",
    "evening": "7:00 PM - 9:00 PM",
    "lateEvening": "9:00 PM - 11:00 PM"
  }
}
```

**Slot Availability Calculation** (Render backend):
```
FOR each available slot:
  availableCapacity = slot.maxOrders - currentOrdersInSlot
  
  IF availableCapacity <= 0:
    HIDE slot
  ELSE IF availableCapacity < 3:
    SHOW slot with "Low availability" warning
  ELSE:
    SHOW slot normally
```

**Factors Affecting Slot Availability**:
- Current orders assigned to slot
- Rider capacity per order
- Traffic patterns (peak vs. off-peak)
- Inventory readiness (time to pack order)

**Minimum Lead Time**:
- Orders placed before 11 AM → eligible for same-day delivery
- Orders placed after 11 AM → eligible next-day delivery
- No same-day delivery after cutoff

---

### 5.2 Rider Assignment & Dispatch

**Assignment Logic** (Render backend, runs per order):
```
FOR each available slot:
  FOR each available rider:
    IF rider.currentLoad < rider.maxCapacity:
      IF rider.zone matches orderZone:
        IF rider.rating >= minRating (4.0):
          ASSIGN order to rider
          rider.currentLoad += 1
          BREAK
        END IF
      END IF
    END IF
  END FOR
END FOR
```

**Rider Details** (Firestore, real-time):
- Name, phone, rating, vehicle
- Current location (updated every 30s)
- Current load (number of active deliveries)
- Delivery status (en route, arrived, completed)

---

## 6. Cart Logic

### 6.1 Cart Structure (Local, then Synced)

**Local Cache** (Firestore, in customer's private collection):
```json
{
  "uid": "user-123",
  "cartItems": [
    {
      "cartItemId": "cart-item-1",
      "productId": "onion-001",
      "variantId": "ONION-1KG-001",
      "quantity": 2,
      "addedAt": "2026-07-09T15:30:00Z"
    },
    {
      "cartItemId": "cart-item-2",
      "productId": "milk-001",
      "variantId": "MILK-500ML-001",
      "quantity": 1,
      "addedAt": "2026-07-09T15:35:00Z"
    }
  ],
  "updatedAt": "2026-07-09T15:35:00Z"
}
```

**Syncing**:
- Cart persists locally in app
- On network available, sync to Firestore
- On user login, restore cart from Firestore

---

### 6.2 Real-Time Validations (Every 10s)

**Price Check**:
```
FOR each cartItem:
  currentPrice = getProductPrice(productId, variantId)
  
  IF currentPrice != cartItem.lastKnownPrice:
    SHOW notification: "Price updated: ₹45 → ₹48"
    UPDATE cartItem.price
    RECALCULATE total
  END IF
END FOR
```

**Stock Check**:
```
FOR each cartItem:
  currentStock = getAvailableStock(productId, variantId)
  
  IF currentStock < cartItem.quantity:
    IF currentStock > 0:
      SHOW warning: "Only X left. Reduce quantity?"
      UPDATE max quantity to currentStock
    ELSE:
      SHOW modal: "Out of stock. Remove item?"
      OFFER recommendation: "Try similar product..."
    END IF
  END IF
END FOR
```

**Availability Check**:
```
FOR each cartItem:
  IF product.discontinued = true:
    SHOW: "This product is no longer available"
    OFFER: Remove or Replace with similar
  END IF
END FOR
```

---

### 6.3 Cart Expiry

**Local Cart**:
- Persists indefinitely on device
- No auto-clear

**Reserved Cart** (After checkout initiated):
- Items marked as "reserved" for 24 hours
- Auto-release after 24h if payment not completed
- User notified: "Your cart reservation expired"

---

## 7. Payment Integration

### 7.1 Razorpay Flow

**Order Creation**:
```
Customer taps "Confirm & Pay"
  →  CREATE order record (status: PENDING_PAYMENT)
  →  CREATE Razorpay order
  →  OPEN Razorpay gateway (UPI, card, etc.)
```

**Payment Handling**:
```
User completes payment in Razorpay gateway
  → Razorpay verifies payment
  → Razorpay sends webhook to Render backend
  → Backend VERIFIES webhook signature (security)
  → Backend CHECKS payment status
  → IF payment successful:
       UPDATE order status: CONFIRMED
       RELEASE inventory: reserved → sold
       SYNC to Firestore
       SEND notifications (push, email, SMS)
       RETURN success to app
```

**Webhook Idempotency**:
```
ON webhook received:
  IF webhookId already processed:
    RETURN success (idempotent)
  ELSE:
    PROCESS webhook
    STORE webhookId in database
```

**Duplicate Handling**:
- Razorpay may send webhook multiple times
- Backend must idempotently handle duplicates
- Check `webhook_id` against `processed_webhooks` table

---

### 7.2 Payment Failure Handling

**If Payment Fails**:
- Order status remains `PENDING_PAYMENT`
- Reserved inventory remains reserved (24h timeout)
- Show error modal with retry option
- Offer alternative payment method

**If Payment Times Out**:
- Show "Payment timeout. Try again?" modal
- Optionally trigger webhook retry

---

## 8. Summary: Key Business Rules

| Aspect | Rule |
|--------|------|
| **Inventory** | 3-layer model: available, reserved, sold |
| **Pricing** | All-inclusive (tax included in display price) |
| **Delivery** | Free delivery threshold ₹200 (configurable) |
| **Wallet** | Can be used partially, earned via cashback |
| **Coupons** | Per-user limits, expiry, category restrictions |
| **Cancellation** | Within 5 min = full refund; after = 10% fee |
| **Order State** | Backend-only transitions, never client-side |
| **Cart Expiry** | Reserved items released after 24h |
| **Slot Availability** | Dynamic, based on capacity & traffic |
| **Payment** | Razorpay webhooks idempotent & verified |

---

## End of Business Rules Specification

All business logic, inventory management, and order processing rules are documented above. This ensures consistency across the app.
