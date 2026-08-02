# Cart & Checkout Integration Tests
## Module 2 Testing Reference

---

## Quick Start

### Run All Tests
```bash
flutter test test/integration/cart_checkout_integration_test.dart
```

### Run Specific Test
```bash
# TEST 1: Guest → Login → Merge
flutter test test/integration/cart_checkout_integration_test.dart -k "TEST 1:"

# TEST 2: COD
flutter test test/integration/cart_checkout_integration_test.dart -k "TEST 2:"

# TEST 6: Coupons
flutter test test/integration/cart_checkout_integration_test.dart -k "TEST 6:"
```

### Run with Verbose Output
```bash
flutter test test/integration/cart_checkout_integration_test.dart -v
```

### Run with Reporter
```bash
flutter test test/integration/cart_checkout_integration_test.dart --reporter json > test_results.json
```

---

## Test Overview

| # | Name | Duration | Risk | Notes |
|---|------|----------|------|-------|
| 1 | Guest → Login → Merge | ~500ms | LOW | Local + cloud merge |
| 2 | COD Success | ~300ms | LOW | Synchronous checkout |
| 3 | Card Success | ~400ms | MEDIUM | Payment webhook + state transition |
| 4 | Stock Insufficient | ~200ms | MEDIUM | Validation + state freeze |
| 5 | Idempotency | ~350ms | HIGH | Duplicate prevention key |
| 6 | Coupon Validation | ~150ms | LOW | 3 edge cases |
| 7 | Cross-Device Merge | ~300ms | MEDIUM | Device A+B sync order |

**Total Runtime**: ~2.3 seconds

---

## Architecture

### Layers Tested

```
┌─────────────────────────────────────────────────────┐
│ Flutter App (Cart Provider, Checkout Screen)        │
├─────────────────────────────────────────────────────┤
│ Services Layer (CartSyncService, CheckoutService)   │  <-- TESTED
├─────────────────────────────────────────────────────┤
│ Firestore (FakeFirebaseFirestore for isolation)     │  <-- MOCKED
├─────────────────────────────────────────────────────┤
│ Render Backend (NOT in this harness)                │
├─────────────────────────────────────────────────────┤
│ Supabase PostgreSQL (NOT in this harness)           │
└─────────────────────────────────────────────────────┘
```

### What's Tested

✅ **In This Harness**:
- Firestore document writes/reads
- Cart merge logic (local + cloud)
- Coupon validation (3 cases)
- Order creation (COD, card)
- Cart state transitions
- Idempotency key caching

❌ **NOT In This Harness** (tested elsewhere):
- Render backend checkout API
- Supabase PostgreSQL transactions
- Payment webhook processing
- Real network delays/retries
- Concurrent user race conditions

---

## Test Details

### TEST 1: Guest → Login → Merge

**What it tests**: Multi-device cart merge when user logs in

**Setup**:
```
Device: Guest (local)
  Items: milk ×2 (₹45 each)
  Storage: SharedPreferences

Cloud: User account
  Items: yogurt ×1 (₹60)
  Storage: Firestore
```

**Action**: User logs in → merge triggered

**Expected Result**:
```
Final Cart:
  - milk ×2 (from local)
  - yogurt ×1 (from cloud)
  - NO duplicates
  - Prices fresh from DB
```

**Key Assertions**:
```dart
expect(savedSnapshot.docs.length, 2); // 2 items
expect(productIds.length, productIds.toSet().length); // no dupes
```

---

### TEST 2: COD Checkout

**What it tests**: Cash-on-Delivery flow (no payment processing)

**Flow**:
```
1. Add items to cart (rice ×2, dal ×1)
2. Select COD payment method
3. Place order
4. Order marked as CONFIRMED immediately
5. Cart cleared
```

**Firestore State**:
```
Before:  users/customer_id/cart/rice_001 { qty: 2 }
         users/customer_id/cart/dal_001  { qty: 1 }

After:   orders/order_id { status: confirmed, paymentMethod: cod }
         users/customer_id/cart/ (empty)
```

---

### TEST 3: Card Payment

**What it tests**: Razorpay integration, payment webhook processing

**Flow**:
```
1. Create order (status: pending_payment)
2. Razorpay API call (external, not mocked here)
3. Webhook from Razorpay: success
4. Update order: pending_payment → confirmed
5. Inventory: available → sold
```

**Critical State Transitions**:
```
Order:
  pending_payment → confirmed (payment verified)
  
Payment:
  (none created) → payment_transactions { status: success }
  
Inventory:
  availableStock: 101 → 100
  soldStock: 0 → 1
```

**Note**: Real payment testing is in `test/backend/razorpay_payment_webhook_test.dart`

---

### TEST 4: Insufficient Stock

**What it tests**: Checkout validation when stock runs out during checkout

**Scenario**:
```
Customer intent: sugar ×10
Available stock: 5 (after another customer bought 5)

Timeline:
  T=0s: Customer adds sugar ×10 to cart
  T=5s: Another customer buys 5 units (stock now 5)
  T=6s: First customer begins checkout
  
Expected: Checkout fails, cart preserved
```

**Assertions**:
```dart
expect(hasInsufficientStock, true);
expect(savedCart.docs.length, 1); // item still there
expect(savedCart.docs.first['quantity'], 10); // unchanged qty
expect(checkoutState['cartFrozen'], true); // UI disabled
```

---

### TEST 5: Idempotency

**What it tests**: Duplicate order prevention via idempotency key

**Scenario**:
```
Request 1: Checkout with key "idem_xyz_123"
  → Order created: order_1
  → Network timeout (response lost)

Request 2: Retry with SAME key "idem_xyz_123"
  → Backend checks cache
  → Returns existing order_1 (no new order created)
  
Expected: Only 1 order exists
```

**Key Pattern**:
```dart
// Request tracked
checkout_requests/idem_xyz_123
  { status: completed, orderId: order_1 }

// On retry
if (cache[idem_xyz_123] exists) {
  return cache[idem_xyz_123].orderId; // Same order
}
```

---

### TEST 6: Coupon Validation

**What it tests**: 3 coupon validation scenarios

#### Scenario A: Valid Coupon
```
Code: SAVE10
Type: percentage (10%)
Min Order: ₹100
Max Discount: ₹100
Subtotal: ₹500

Calculation: 500 × 10% = ₹50 (under max of ₹100)
Expected Result: ✅ Valid, discount = ₹50
```

#### Scenario B: Expired Coupon
```
Code: OLDPROMO
End Date: Yesterday

Expected Result: ❌ Invalid
Error: "Coupon has expired"
```

#### Scenario C: Over-Limit Coupon
```
Code: MAXOUT
Usage: 1000/1000 (at limit)

Expected Result: ❌ Invalid
Error: "Coupon usage limit exceeded"
```

**Validation Logic**:
```dart
Map<String, dynamic> _validateCoupon(coupon, subtotal) {
  // 1. Check expiry
  if (now.isAfter(endDate)) return { isValid: false, error: '...' };
  
  // 2. Check usage limit
  if (usageCount >= usageLimit) return { isValid: false, error: '...' };
  
  // 3. Check min order
  if (subtotal < minAmount) return { isValid: false, error: '...' };
  
  // 4. Calculate discount
  double discount = calculateDiscount(discountType, discountValue, subtotal);
  
  return { isValid: true, discount: discount };
}
```

---

### TEST 7: Cross-Device Merge

**What it tests**: Which device's cart wins when syncing from multiple devices

**Scenario**:
```
T=0s  Device A (phone): Adds milk ×2 locally, goes offline
T=1s  Device B (tablet): Adds milk ×3, syncs to cloud ✅
T=10s Device A: Comes online, logs in, merges

Merge Strategy: Cloud version wins (device B's ×3)

Expected: Device A sees milk ×3 (not ×2)
```

**Why Cloud Wins**:
```
Device A (local): milk ×2
Cloud (source of truth): milk ×3

Merge Logic:
  if (item exists in cloud) {
    quantity = cloud.quantity; // Use cloud version
  } else {
    quantity = local.quantity; // Use local if cloud doesn't have
  }
```

---

## Troubleshooting

### "FakeFirebaseFirestore not mocking correctly"
**Fix**: Ensure `fake_cloud_firestore: ^4.1.1` is in pubspec.yaml

```bash
flutter pub get
```

### "SharedPreferences mock not working"
**Fix**: Call `SharedPreferences.setMockInitialValues({})` in setUp

```dart
setUp(() async {
  SharedPreferences.setMockInitialValues({});
  prefs = await SharedPreferences.getInstance();
});
```

### "Test timeout"
**Cause**: Firestore operation taking too long
**Fix**: Check fake_cloud_firestore version compatibility

```bash
flutter pub upgrade fake_cloud_firestore
```

### "Assertion failed: expect(qty, 10)"
**Cause**: Cart item quantity modified unexpectedly
**Fix**: Check merge logic — ensure quantities not mutated before assertion

---

## Helper Functions

### _validateCoupon()
Validates coupon expiry, usage, min order, calculates discount

```dart
Map<String, dynamic> validation = _validateCoupon(coupon, 500.0);
// Returns: { isValid: true/false, error?: String, discount?: double }
```

### _encodeCartItems()
Serializes cart items for JSON storage

```dart
String json = _encodeCartItems([cartItem1, cartItem2]);
```

### _decodeCartItems()
Deserializes cart items from JSON

```dart
List<Map> items = _decodeCartItems(json);
```

---

## Integration with CI/CD

### GitHub Actions Example
```yaml
- name: Run Module 2 Integration Tests
  run: flutter test test/integration/cart_checkout_integration_test.dart
  
- name: Report Results
  if: failure()
  run: echo "Module 2 tests failed"
```

### Coverage Report
```bash
flutter test test/integration/cart_checkout_integration_test.dart --coverage
lcov --list coverage/lcov.info
```

---

## Related Tests

| File | Purpose | Risk |
|------|---------|------|
| `test/backend/razorpay_payment_webhook_test.dart` | Webhook idempotency | HIGH |
| `test/stress_test_inventory_race_condition.dart` | Concurrent checkout | HIGH |
| `test/validation/inventory_race_condition_test.dart` | Stock race conditions | HIGH |
| `test/integration/order_payment_delivery_flow_test.dart` | Full order lifecycle | MEDIUM |

---

## Performance Notes

- **Firestore writes**: ~50-100ms per batch (depends on batch size)
- **Timestamp generation**: Instant (mocked, no network)
- **Coupon calculation**: <1ms (all math, no I/O)
- **Full test suite**: ~2.3 seconds (parallelizable)

---

## Maintenance

### When to Update These Tests

1. **Coupon Logic Changes** → Update TEST 6
2. **Cart Merge Algorithm** → Update TEST 1, TEST 7
3. **Checkout State Machine** → Update TEST 2, TEST 3, TEST 4
4. **New Payment Methods** → Add new test (TEST 8+)

### Checklist for New Features

- [ ] Add test case to harness
- [ ] Add assertion for new behavior
- [ ] Update this README
- [ ] Run full test suite
- [ ] Update backend test if needed

---

**Last Updated**: 2026-07-06
**Maintainer**: M2-T (Testing Agent)
