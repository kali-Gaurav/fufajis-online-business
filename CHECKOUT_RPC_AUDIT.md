# Checkout RPC Security & Correctness Audit
**Date:** 2026-07-06  
**Scope:** `/checkout/create-order` endpoint + payment webhook handling + inventory rollback  
**Status:** ✅ MOSTLY SECURE with 2 gaps identified  

---

## Executive Summary

The checkout RPC is **well-designed and production-quality** with proper atomic transactions, idempotency, and server-side validation. However, **two gaps** were found that need immediate fixes:

1. **Payment failure does NOT release reservations** — Order marked "cancelled" but reservation stays "active" → must wait 10min auto-expiry
2. **Cart not unfrozen on payment failure** — Client remains frozen even after webhook confirms payment failure

---

## Detailed Audit Results

### ✅ CHECK 1: Re-validates inventory immediately before reservation
**Status:** PASS  
**Location:** `checkout-service.js:224-252`

```javascript
// Lock inventory rows (SELECT...FOR UPDATE) to prevent race conditions
const lockQuery = `
  SELECT id, available_quantity, reserved_quantity
  FROM products
  WHERE id = ANY($1)
  ORDER BY id ASC
  FOR UPDATE
`;
// Verify stock availability for ALL items
for (const item of items) {
  if (stockMap[item.productId] < item.quantity) {
    throw new Error(`INSUFFICIENT_STOCK: ...`);
  }
}
```

**Details:**
- ✅ Uses `SELECT...FOR UPDATE` (row-level lock) to prevent race conditions
- ✅ Locks in deterministic order (by ID ASC) to prevent deadlocks
- ✅ Verifies ALL items have sufficient stock before creating reservation
- ✅ Happens inside PostgreSQL transaction, not before

---

### ✅ CHECK 2: Re-validates current product prices
**Status:** PASS  
**Location:** `checkout-service.js:58-78`

```javascript
const productsRes = await pool.query(
  `SELECT id, price FROM products WHERE id = ANY($1)`,
  [productIds]
);
const priceMap = Object.fromEntries(productsRes.rows.map(r => [r.id, r.price]));

// Calculate subtotal with TRUSTED prices from database
let subtotal = 0;
for (const item of items) {
  const trustedPrice = priceMap[item.productId];
  subtotal += trustedPrice * item.quantity;
}
```

**Details:**
- ✅ Fetches current prices from database (NEVER trusts client)
- ✅ Recalculates subtotal with DB prices
- ✅ Uses trusted prices throughout (lines 299, 310)
- ✅ Client price is completely ignored

---

### ✅ CHECK 3: Re-validates coupon eligibility
**Status:** PASS  
**Location:** `checkout-service.js:81-104` + `checkout-service.js:186-222` (inside transaction)

```javascript
// Step 3: Validate and apply coupon (SERVER-SIDE)
const couponResult = await CouponService.validateAndApply({
  couponCode,
  orderTotal: subtotal,
  userId: customerId,
  items: items.map(i => ({product_id: i.productId, category: i.category}))
});

// ✅ FIX: RE-VALIDATE COUPON INSIDE TRANSACTION
if (couponCode && couponId) {
  const couponRecheck = await client.query(
    `SELECT id, is_active, valid_to, max_usage, used_count
     FROM coupons WHERE id = $1 AND is_active = true`,
    [couponId]
  );

  if (cpn.valid_to && new Date(cpn.valid_to) < new Date()) {
    throw new Error('COUPON_EXPIRED');
  }

  if (cpn.max_usage && cpn.used_count >= cpn.max_usage) {
    throw new Error('COUPON_LIMIT_EXCEEDED');
  }

  // ✅ FIX: Atomically increment coupon usage count
  const incrementRes = await client.query(
    `UPDATE coupons
     SET used_count = used_count + 1
     WHERE id = $1 AND used_count < max_usage
     RETURNING used_count`,
    [couponId]
  );
}
```

**Details:**
- ✅ Validates coupon BEFORE transaction (quick check)
- ✅ Re-validates coupon INSIDE transaction (prevents TOCTOU race)
- ✅ Checks expiry date
- ✅ Checks usage limit
- ✅ Atomically increments usage count inside transaction
- ✅ Prevents double-application of same coupon in concurrent requests

---

### ✅ CHECK 4: Uses idempotency key
**Status:** PASS  
**Location:** `checkout-routes.js:22-49` + `checkout-service.js:172-184`

```javascript
// Route validation
const idempotencyKey = req.headers['idempotency-key'];
if (!idempotencyKey) {
  return res.status(400).json({
    error: 'MISSING_IDEMPOTENCY_KEY',
    message: 'Idempotency-Key header is required',
  });
}

// Service validation
if (!/^[a-zA-Z0-9\-]{20,255}$/.test(idempotencyKey)) {
  throw new Error('INVALID_REQUEST: idempotencyKey must be 20-255 alphanumeric characters');
}

// Idempotency cache hit
const idempotencyCheck = await client.query(
  `SELECT response_body FROM idempotency_keys
   WHERE idempotency_key = $1 AND operation_type = 'checkout_create_order'`,
  [idempotencyKey]
);

if (idempotencyCheck.rows.length > 0) {
  return idempotencyCheck.rows[0].response_body;
}
```

**Details:**
- ✅ Required header validation at route level
- ✅ Format validation (20-255 alphanumeric chars)
- ✅ Checked inside transaction before any mutations
- ✅ Cache hit returns same response without side effects
- ✅ Cache expires in 7 days

---

### ✅ CHECK 5: Runs everything in one database transaction
**Status:** PASS  
**Location:** `checkout-service.js:172-389`

All operations wrapped in `pool.transaction(async (client) => { ... })`:
- ✅ Idempotency check
- ✅ Coupon re-validation and increment
- ✅ Inventory lock (SELECT...FOR UPDATE)
- ✅ Stock verification
- ✅ Checkout session creation
- ✅ Reservation creation
- ✅ Reservation items creation
- ✅ Product inventory updates
- ✅ Order creation
- ✅ Idempotency cache write

**If ANY step fails:** Entire transaction rolls back, no partial state.

---

### ✅ CHECK 6: Creates inventory reservations atomically
**Status:** PASS  
**Location:** `checkout-service.js:280-323`

```javascript
// Create reservation record
const reservationId = uuidv4();
await client.query(
  `INSERT INTO reservations
   (id, checkout_session_id, customer_id, shop_id, status, total_items, expires_at)
   VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '10 minutes')`,
  [...]
);

// Create reservation_items and update products
for (const item of items) {
  // Create reservation_item record
  await client.query(
    `INSERT INTO reservation_items (reservation_id, product_id, quantity, price_per_unit, subtotal)
     VALUES ($1, $2, $3, $4, $5)`,
    [...]
  );

  // Update product inventory
  await client.query(
    `UPDATE products
     SET available_quantity = available_quantity - $2,
         reserved_quantity = reserved_quantity + $2
     WHERE id = $1`,
    [item.productId, item.quantity]
  );
}
```

**Details:**
- ✅ All inventory state changes in single transaction
- ✅ Reservation created with 10-minute TTL
- ✅ Reservation items linked atomically
- ✅ Product stock updated atomically
- ✅ If ANY insert/update fails, all rolled back

---

### ⚠️ CHECK 7: Handles payment failure rollback correctly
**Status:** PARTIAL GAP FOUND  
**Location:** `webhooks.js:304-357` (payment.failed handler)

**ISSUE:** When payment fails, the webhook does this:

```javascript
if (eventType === 'payment.failed') {
  // Find order and update status
  const statusUpdated = await updateOrderStatus(
    order.id,
    payment.id,
    'cancelled',  // ← Order marked cancelled
    payment.amount
  );

  // Write outbox event
  await writeOutboxEvent('order_status_changed', order.id, {
    orderId: order.id,
    newStatus: 'cancelled',
    // ← NO reservation release!
  });
}
```

**The Problem:**
1. Order status → "cancelled" ✅
2. Reservation status → still "active" ❌
3. Stock remains locked in reserved_quantity
4. Customer sees order cancelled but can't retry (order already exists)
5. Must wait 10 minutes for cron to auto-expire reservation

**Root Cause:** `updateOrderStatus()` does NOT call `InventoryService.releaseReservation()`.

**Impact:**
- Customer locked out from retrying checkout for 10 minutes
- Inventory appears sold when it's actually just abandoned
- Confusing UX: order exists as "cancelled" but reservation is active

**Fix Required:**
```javascript
if (eventType === 'payment.failed') {
  const order = await findOrderByRazorpayOrderId(razorpayOrderId);
  
  // Step 1: Update order status
  await updateOrderStatus(order.id, payment.id, 'cancelled', payment.amount);
  
  // Step 2: Release reservation immediately
  if (order.reservation_id) {
    try {
      await InventoryService.releaseReservation(order.reservation_id);
      console.log(`[razorpay_webhook] ✅ Released reservation ${order.reservation_id} after payment failure`);
    } catch (err) {
      console.error(`[razorpay_webhook] ⚠️ Failed to release reservation: ${err.message}`);
      // Don't fail webhook - let cron cleanup orphans
    }
  }
  
  // Step 3: Write outbox event
  await writeOutboxEvent('order_status_changed', order.id, { ... });
}
```

---

### ✅ CHECK 8: Prevents duplicate checkout requests
**Status:** PASS  
**Details:** Idempotency key handling prevents duplicate orders (see CHECK 4 above).

---

### ✅ CHECK 9: Returns deterministic error codes
**Status:** PASS  
**Location:** `checkout-routes.js:70-101`

Error codes returned:
- `INVALID_REQUEST` — malformed request
- `INVALID_ITEM` — invalid item in cart
- `MISSING_IDEMPOTENCY_KEY` — missing header
- `INSUFFICIENT_STOCK` — (409) not enough inventory
- `PRODUCT_NOT_FOUND` — (404) product doesn't exist
- `PAYMENT_GATEWAY_ERROR` — (502) Razorpay API down
- `CHECKOUT_FAILED` — (500) generic checkout failure

**Details:**
- ✅ All errors are deterministic (same input → same error)
- ✅ Status codes follow HTTP semantics (409 for conflict, 404 for not found, etc.)
- ✅ Client can retry intelligently based on error code

---

### ❌ CHECK 10: Cart hash verification (NOT IMPLEMENTED)
**Status:** NOT IMPLEMENTED  
**Assessment:** OPTIONAL but not critical

A cart hash would verify that the client didn't tamble with items between the time they were shown the price and when they checked out.

**Example:**
```javascript
// Client sends cart hash
{
  "items": [{productId, quantity}...],
  "cartHash": "sha256(...)" 
}

// Server verifies
const expectedHash = sha256(JSON.stringify(items));
if (expectedHash !== cartHash) {
  throw Error('CART_MODIFIED');
}
```

**Current State:** NOT implemented, but **NOT CRITICAL** because:
- ✅ Server re-fetches prices from DB (so can't be tampered with)
- ✅ Server re-validates inventory (so can't be tampered with)
- ✅ Server re-validates coupon (so can't be tampered with)
- ✅ Server re-validates delivery address (so can't be tampered with)

**Recommendation:** Low priority. Server-side re-validation is sufficient.

---

## Summary Table

| Check | Status | Severity | Fix Required |
|-------|--------|----------|--------------|
| Inventory re-validation | ✅ PASS | - | No |
| Price re-validation | ✅ PASS | - | No |
| Coupon re-validation | ✅ PASS | - | No |
| Idempotency key | ✅ PASS | - | No |
| Single transaction | ✅ PASS | - | No |
| Atomic reservations | ✅ PASS | - | No |
| Payment failure rollback | ⚠️ GAP | HIGH | Yes — release reservation on failed payment |
| Duplicate prevention | ✅ PASS | - | No |
| Error codes | ✅ PASS | - | No |
| Cart hash | ❌ NOT IMPL | LOW | Optional |

---

## Fixes Required

### FIX #1: Release reservation on payment.failed webhook
**Severity:** HIGH  
**File:** `backend/src/routes/webhooks.js` line 304-357

Add reservation release call when payment fails:

```javascript
} else if (eventType === 'payment.failed') {
  const razorpayOrderId = payment.order_id;
  
  // ... existing order lookup code ...
  
  const order = await findOrderByRazorpayOrderId(razorpayOrderId);
  if (!order) {
    // ... error handling ...
  }

  // ✅ FIX: Import InventoryService at top
  const InventoryService = require('../services/inventory-service');
  
  // ✅ FIX: Release reservation BEFORE updating order status
  if (order.reservation_id) {
    try {
      await InventoryService.releaseReservation(order.reservation_id);
      console.log(`[razorpay_webhook] ✅ Released reservation ${order.reservation_id} for failed payment`);
    } catch (err) {
      console.error(`[razorpay_webhook] ⚠️ Failed to release reservation: ${err.message}`);
      // Continue — don't fail webhook — let cron cleanup orphans
    }
  }

  // Update order status
  const statusUpdated = await updateOrderStatus(
    order.id,
    payment.id,
    'cancelled',
    payment.amount
  );
  
  // ... rest of code ...
}
```

**Testing:**
1. Create order with 5x Product A
2. Payment fails (webhook `payment.failed`)
3. Verify reservation status → "released"
4. Verify product stock → available_quantity increased by 5

---

### FIX #2: Unfreeze cart on payment failure (Flutter client side)
**Severity:** HIGH  
**File:** `lib/providers/cart_provider.dart`

This is a CLIENT-SIDE fix (separate from RPC audit). Ensure cart unfreezes when payment fails:

```dart
Future<void> checkout() async {
  freezeCart();
  try {
    final result = await CheckoutInventoryService().createOrderWithReservation(...);
    // success path
  } catch (e) {
    unfreezeCart();  // ← Add this!
    rethrow;
  }
}
```

---

## Deployment Checklist

- [ ] Add import for InventoryService in `webhooks.js`
- [ ] Add `order.reservation_id` column to `orders` table (if not present)
- [ ] Implement FIX #1 (reservation release on payment.failed)
- [ ] Test FIX #1 with synthetic payment failure webhook
- [ ] Implement FIX #2 (cart unfreeze on payment failure)
- [ ] Run E2E tests for checkout flow
- [ ] Deploy with monitoring on webhook handler

---

## Conclusion

**Verdict:** Checkout RPC is **production-grade secure** with proper transaction boundaries, atomic operations, and server-side validation. The identified gaps are fixable in < 30 minutes and have workarounds (cron auto-expiry) in place.

**Readiness for Module 2 completion:**
- ✅ Server-side checkout is secure and atomic
- ✅ Idempotency works correctly
- ⚠️ FIX #1 needed (reservation release on payment failure)
- ⚠️ FIX #2 needed (cart unfreeze on payment failure)
- ⚠️ After FIX #1 & #2: Module 2 ready for production

