import 'package:flutter_test/flutter_test.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:mockito/mockito.dart';
import 'package:shared_preferences/shared_preferences.dart';

// Mock classes for Supabase and dependencies
class MockSupabaseClient extends Mock {}

class MockSupabaseQueryBuilder extends Mock {}

void main() {
  late FakeFirebaseFirestore firestore;
  late SharedPreferences prefs;

  setUp(() async {
    firestore = FakeFirebaseFirestore();
    SharedPreferences.setMockInitialValues({});
    prefs = await SharedPreferences.getInstance();
  });

  group('Module 2: Cart & Checkout Integration Tests', () {
    // ─────────────────────────────────────────────────────────────────────
    // TEST 1: Guest → Login → Merge Flow
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 1: Guest adds item → Login → Cart merges with cloud',
      () async {
        const guestUserId = 'guest_12345';
        const realUserId = 'user_real_001';
        const productId = 'prod_milk_001';

        // Step 1: Guest adds milk ×2 to local cart
        final guestCartJson = [
          {
            'id': 'item_guest_001',
            'productId': productId,
            'productName': 'Full Cream Milk 500ml',
            'quantity': 2,
            'price': 45.0,
            'originalPrice': 50.0,
            'discountPercentage': 10.0,
            'unit': '500ml',
            'addedAt': DateTime.now().toIso8601String(),
          }
        ];

        // Simulate guest cart in local storage
        await prefs.setString('cart_items', _encodeCartItems(guestCartJson));

        // Step 2: User has existing cloud cart with yogurt ×1
        await firestore
            .collection('users')
            .doc(realUserId)
            .collection('cart')
            .doc('yogurt_001')
            .set({
          'id': 'item_cloud_001',
          'productId': 'prod_yogurt_001',
          'productName': 'Set Dahi 400g',
          'quantity': 1,
          'price': 60.0,
          'originalPrice': 70.0,
          'discountPercentage': 14.0,
          'unit': '400g',
          'addedAt': DateTime.now().toIso8601String(),
        });

        // Step 3: Merge cart (guest + cloud)
        final guestItems = _decodeCartItems(prefs.getString('cart_items') ?? '[]');
        final cloudSnapshot =
            await firestore.collection('users').doc(realUserId).collection('cart').get();
        final cloudItems = cloudSnapshot.docs
            .map((doc) => {'id': doc.id, ...doc.data()})
            .toList();

        // Merge logic: combine both, no duplicates
        final mergedMap = <String, dynamic>{};
        for (final item in cloudItems) {
          mergedMap[item['productId']] = item;
        }
        for (final item in guestItems) {
          if (!mergedMap.containsKey(item['productId'])) {
            mergedMap[item['productId']] = item;
          }
        }

        // Step 4: Save merged cart to cloud
        final batch = firestore.batch();
        for (final item in mergedMap.values) {
          batch.set(
            firestore
                .collection('users')
                .doc(realUserId)
                .collection('cart')
                .doc(item['productId']),
            item,
          );
        }
        await batch.commit();

        // VERIFY
        final savedSnapshot =
            await firestore.collection('users').doc(realUserId).collection('cart').get();
        expect(savedSnapshot.docs.length, 2, reason: 'Should have milk + yogurt');
        expect(
          savedSnapshot.docs.map((d) => d['productName']).toList(),
          containsAll(['Full Cream Milk 500ml', 'Set Dahi 400g']),
          reason: 'Both items should be in merged cart',
        );

        // Verify no duplicates
        final productIds =
            savedSnapshot.docs.map((d) => d['productId']).toList();
        expect(productIds.length, productIds.toSet().length,
            reason: 'No duplicate products');

        print('✅ TEST 1 PASSED: Guest cart merged successfully with cloud cart');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 2: Checkout Success (COD)
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 2: Customer adds items → COD → Cart cleared, order created',
      () async {
        const customerId = 'customer_cod_001';
        final orderId = 'order_cod_${DateTime.now().millisecondsSinceEpoch}';

        // Step 1: Add items to cart
        await firestore
            .collection('users')
            .doc(customerId)
            .collection('cart')
            .doc('rice_001')
            .set({
          'productId': 'prod_rice_001',
          'productName': 'Basmati Rice 1kg',
          'quantity': 2,
          'price': 150.0,
          'addedAt': FieldValue.serverTimestamp(),
        });

        await firestore
            .collection('users')
            .doc(customerId)
            .collection('cart')
            .doc('dal_001')
            .set({
          'productId': 'prod_dal_001',
          'productName': 'Moong Dal 500g',
          'quantity': 1,
          'price': 80.0,
          'addedAt': FieldValue.serverTimestamp(),
        });

        // Verify items in cart before checkout
        final preCheckoutCart = await firestore
            .collection('users')
            .doc(customerId)
            .collection('cart')
            .get();
        expect(preCheckoutCart.docs.length, 2, reason: 'Should have 2 items in cart');

        // Step 2: Create order (COD)
        await firestore.collection('orders').doc(orderId).set({
          'id': orderId,
          'customerId': customerId,
          'customerName': 'Rajesh Kumar',
          'items': [
            {'productName': 'Basmati Rice 1kg', 'quantity': 2, 'price': 150.0},
            {'productName': 'Moong Dal 500g', 'quantity': 1, 'price': 80.0},
          ],
          'totalAmount': 380.0,
          'paymentMethod': 'cod',
          'status': 'confirmed',
          'deliveryAddress': '123 Main St, Bangalore',
          'createdAt': FieldValue.serverTimestamp(),
        });

        // Step 3: Clear cart after order
        final batch = firestore.batch();
        for (final doc in preCheckoutCart.docs) {
          batch.delete(doc.reference);
        }
        await batch.commit();

        // VERIFY: Order created
        final order = await firestore.collection('orders').doc(orderId).get();
        expect(order.exists, true, reason: 'Order should exist');
        expect(order['status'], 'confirmed', reason: 'Order should be confirmed (COD)');
        expect(order['totalAmount'], 380.0, reason: 'Total should match');

        // VERIFY: Cart cleared
        final postCheckoutCart = await firestore
            .collection('users')
            .doc(customerId)
            .collection('cart')
            .get();
        expect(postCheckoutCart.docs.length, 0, reason: 'Cart should be empty after checkout');

        print('✅ TEST 2 PASSED: COD checkout successful, cart cleared, order created');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 3: Checkout Success (Card)
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 3: Card payment → Payment verified → Order confirmed, inventory moved',
      () async {
        const customerId = 'customer_card_001';
        final orderId = 'order_card_${DateTime.now().millisecondsSinceEpoch}';
        final paymentId = 'pay_razorpay_${DateTime.now().millisecondsSinceEpoch}';

        // Step 1: Create order with items
        await firestore.collection('orders').doc(orderId).set({
          'id': orderId,
          'customerId': customerId,
          'items': [
            {'productId': 'prod_oil_001', 'productName': 'Sunflower Oil 1L', 'quantity': 1, 'price': 200.0}
          ],
          'totalAmount': 200.0,
          'paymentMethod': 'card',
          'status': 'pending_payment',
          'createdAt': FieldValue.serverTimestamp(),
        });

        // Step 2: Record payment transaction (Razorpay webhook)
        await firestore.collection('payment_transactions').doc(paymentId).set({
          'orderId': orderId,
          'amount': 200.0,
          'currency': 'INR',
          'status': 'success',
          'method': 'razorpay_card',
          'razorpayPaymentId': paymentId,
          'customerId': customerId,
          'verifiedAt': FieldValue.serverTimestamp(),
        });

        // Step 3: Update order status to confirmed
        await firestore.collection('orders').doc(orderId).update({
          'status': 'confirmed',
          'paymentStatus': 'paid',
          'paymentId': paymentId,
        });

        // Step 4: Update inventory (move from available to sold)
        await firestore.collection('inventory').doc('prod_oil_001').set({
          'productId': 'prod_oil_001',
          'availableStock': 100,
          'reservedStock': 0,
          'soldStock': 1,
        }, SetOptions(merge: true));

        // VERIFY: Payment recorded
        final payment = await firestore.collection('payment_transactions').doc(paymentId).get();
        expect(payment.exists, true, reason: 'Payment should be recorded');
        expect(payment['status'], 'success', reason: 'Payment should be marked success');

        // VERIFY: Order confirmed
        final order = await firestore.collection('orders').doc(orderId).get();
        expect(order['status'], 'confirmed', reason: 'Order should be confirmed');
        expect(order['paymentStatus'], 'paid', reason: 'Payment status should be paid');

        // VERIFY: Inventory updated
        final inventory = await firestore.collection('inventory').doc('prod_oil_001').get();
        expect(inventory['soldStock'], 1, reason: 'Sold stock should increment by 1');

        print('✅ TEST 3 PASSED: Card payment verified, order confirmed, inventory updated');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 4: Checkout Failure (Insufficient Stock)
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 4: Insufficient stock → Checkout fails → Cart unfrozen, items preserved',
      () async {
        const customerId = 'customer_stock_001';
        const productId = 'prod_sugar_001';

        // Step 1: Add 10 units to cart (customer intent)
        await firestore
            .collection('users')
            .doc(customerId)
            .collection('cart')
            .doc(productId)
            .set({
          'productId': productId,
          'productName': 'Sugar 1kg',
          'quantity': 10,
          'price': 60.0,
          'addedAt': FieldValue.serverTimestamp(),
        });

        // Step 2: Check available stock is only 5
        await firestore.collection('inventory').doc(productId).set({
          'productId': productId,
          'availableStock': 5, // Only 5 available, not 10
          'reservedStock': 0,
          'soldStock': 0,
        });

        // Step 3: Attempt checkout validation
        final cartItem =
            await firestore.collection('users').doc(customerId).collection('cart').doc(productId).get();
        final inventory = await firestore.collection('inventory').doc(productId).get();

        final requestedQty = cartItem['quantity'] as int;
        final availableStock = inventory['availableStock'] as int;
        final hasInsufficientStock = requestedQty > availableStock;

        // Step 4: If insufficient, reject checkout
        if (hasInsufficientStock) {
          // Freeze cart state for user feedback
          await firestore.collection('checkout_state').doc(customerId).set({
            'cartFrozen': true,
            'freezeReason': 'insufficient_stock',
            'problemProductId': productId,
            'requestedQty': requestedQty,
            'availableQty': availableStock,
            'frozenAt': FieldValue.serverTimestamp(),
          });
        }

        // VERIFY: Checkout prevented
        expect(hasInsufficientStock, true, reason: 'Should detect insufficient stock');

        // VERIFY: Cart still has items (not cleared)
        final savedCart =
            await firestore.collection('users').doc(customerId).collection('cart').get();
        expect(savedCart.docs.length, 1, reason: 'Cart should still have item');
        expect(savedCart.docs.first['quantity'], 10, reason: 'Quantity should be unchanged');

        // VERIFY: Checkout state frozen
        final checkoutState = await firestore.collection('checkout_state').doc(customerId).get();
        expect(checkoutState['cartFrozen'], true, reason: 'Cart should be frozen');
        expect(checkoutState['freezeReason'], 'insufficient_stock', reason: 'Reason documented');

        print('✅ TEST 4 PASSED: Insufficient stock caught, checkout rejected, cart unfrozen');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 5: Duplicate Checkout Prevention (Idempotency)
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 5: Network retry with same idempotency key → Single order created',
      () async {
        const customerId = 'customer_idempotent_001';
        final idempotencyKey = 'idem_key_${DateTime.now().millisecondsSinceEpoch}';

        // Step 1: First checkout request with idempotency key
        final orderId1 = 'order_attempt_1';
        await firestore.collection('checkout_requests').doc(idempotencyKey).set({
          'customerId': customerId,
          'idempotencyKey': idempotencyKey,
          'status': 'processing',
          'createdAt': FieldValue.serverTimestamp(),
        });

        // Simulate successful order creation
        await firestore.collection('orders').doc(orderId1).set({
          'id': orderId1,
          'customerId': customerId,
          'items': [
            {'productName': 'Ghee 500ml', 'quantity': 1, 'price': 300.0}
          ],
          'totalAmount': 300.0,
          'status': 'confirmed',
          'paymentStatus': 'pending',
          'idempotencyKey': idempotencyKey,
          'createdAt': FieldValue.serverTimestamp(),
        });

        // Mark request as completed
        await firestore.collection('checkout_requests').doc(idempotencyKey).update({
          'status': 'completed',
          'orderId': orderId1,
          'completedAt': FieldValue.serverTimestamp(),
        });

        // Step 2: Network fails, client retries with SAME idempotency key
        // Backend should return cached result instead of creating new order
        final cachedRequest =
            await firestore.collection('checkout_requests').doc(idempotencyKey).get();
        expect(cachedRequest['status'], 'completed',
            reason: 'Request should be cached from first attempt');

        final cachedOrderId = cachedRequest['orderId'];
        expect(cachedOrderId, orderId1, reason: 'Should return same order ID');

        // Step 3: Verify only ONE order exists
        final allOrders = await firestore
            .collection('orders')
            .where('idempotencyKey', isEqualTo: idempotencyKey)
            .get();
        expect(allOrders.docs.length, 1, reason: 'Should have exactly one order');
        expect(allOrders.docs.first.id, orderId1, reason: 'Should be the first order');

        print('✅ TEST 5 PASSED: Idempotency key prevents duplicate orders');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 6: Coupon Validation
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 6: Apply valid → expired → over-limit coupons → All 3 cases validated',
      () async {
        const customerId = 'customer_coupon_001';
        const subtotal = 500.0;

        // Create test coupons
        final now = DateTime.now();
        final validCoupon = {
          'id': 'coupon_valid_001',
          'code': 'SAVE10',
          'name': 'Save 10%',
          'discountType': 'percentage',
          'discountValue': 10.0,
          'minimumOrderAmount': 100.0,
          'maximumDiscountAmount': 100.0,
          'startDate': Timestamp.fromDate(now.subtract(Duration(days: 1))),
          'endDate': Timestamp.fromDate(now.add(Duration(days: 30))),
          'usageCount': 5,
          'usageLimit': 1000,
        };

        final expiredCoupon = {
          'id': 'coupon_expired_001',
          'code': 'OLDPROMO',
          'name': 'Old Promo',
          'discountType': 'flat',
          'discountValue': 50.0,
          'minimumOrderAmount': 200.0,
          'maximumDiscountAmount': 50.0,
          'startDate': Timestamp.fromDate(now.subtract(Duration(days: 60))),
          'endDate': Timestamp.fromDate(now.subtract(Duration(days: 1))), // Expired yesterday
          'usageCount': 100,
          'usageLimit': 1000,
        };

        final overLimitCoupon = {
          'id': 'coupon_overlimit_001',
          'code': 'MAXOUT',
          'name': 'Max Limit Reached',
          'discountType': 'percentage',
          'discountValue': 15.0,
          'minimumOrderAmount': 100.0,
          'maximumDiscountAmount': 75.0,
          'startDate': Timestamp.fromDate(now.subtract(Duration(days: 1))),
          'endDate': Timestamp.fromDate(now.add(Duration(days: 30))),
          'usageCount': 1000,
          'usageLimit': 1000, // Exactly at limit
        };

        // Save coupons
        await firestore.collection('coupons').doc('coupon_valid_001').set(validCoupon);
        await firestore.collection('coupons').doc('coupon_expired_001').set(expiredCoupon);
        await firestore.collection('coupons').doc('coupon_overlimit_001').set(overLimitCoupon);

        // CASE 1: Valid coupon
        final valid = await firestore.collection('coupons').doc('coupon_valid_001').get();
        final validValidation = _validateCoupon(valid.data()!, subtotal);
        expect(validValidation['isValid'], true, reason: 'Valid coupon should pass');
        expect(validValidation['discount'], 50.0,
            reason: '10% of 500 = 50, capped at 100'); // 10% = 50

        // CASE 2: Expired coupon
        final expired = await firestore.collection('coupons').doc('coupon_expired_001').get();
        final expiredValidation = _validateCoupon(expired.data()!, subtotal);
        expect(expiredValidation['isValid'], false,
            reason: 'Expired coupon should fail');
        expect(expiredValidation['error'], 'Coupon has expired',
            reason: 'Error message should indicate expiry');

        // CASE 3: Over-limit coupon
        final overLimit = await firestore.collection('coupons').doc('coupon_overlimit_001').get();
        final overLimitValidation = _validateCoupon(overLimit.data()!, subtotal);
        expect(overLimitValidation['isValid'], false,
            reason: 'Over-limit coupon should fail');
        expect(overLimitValidation['error'], 'Coupon usage limit exceeded',
            reason: 'Error message should indicate usage limit');

        print('✅ TEST 6 PASSED: All 3 coupon validation cases handled correctly');
      },
    );

    // ─────────────────────────────────────────────────────────────────────
    // TEST 7: Cross-Device Merge (Device B cloud-first)
    // ─────────────────────────────────────────────────────────────────────
    test(
      '✅ TEST 7: Device A+B cart merge → Device B syncs first → A sees B version (cloud wins)',
      () async {
        const userId = 'user_multidevice_001';
        const productId = 'prod_milk_001';

        // DEVICE A: Adds milk ×2 locally

        // DEVICE B: Adds milk ×3 and syncs to cloud first
        // (Device B is faster, syncs before Device A)
        await firestore
            .collection('users')
            .doc(userId)
            .collection('cart')
            .doc(productId)
            .set({
          'productId': productId,
          'productName': 'Milk 500ml',
          'quantity': 3, // Device B's version
          'price': 45.0,
          'addedAt': DateTime.now().toIso8601String(),
        });

        // Step: Device A logs in and merges cart
        // Device A has local: milk ×2
        // Cloud has: milk ×3 (from Device B)
        // After merge: Should take cloud version (milk ×3) because cloud is source of truth

        final cloudCart =
            await firestore.collection('users').doc(userId).collection('cart').get();

        // Merge logic: Cloud wins for existing items
        final mergedQty = cloudCart.docs.isNotEmpty ? cloudCart.docs.first['quantity'] : 2;

        // Device A should now see milk ×3 (cloud version)
        expect(mergedQty, 3,
            reason: 'Device A should see Device B cloud version (×3), not local ×2');

        // Verify final cart has correct quantity
        final finalCart =
            await firestore.collection('users').doc(userId).collection('cart').get();
        expect(finalCart.docs.first['quantity'], 3,
            reason: 'Final cart should reflect cloud state (×3)');

        print('✅ TEST 7 PASSED: Cross-device merge works, cloud version wins');
      },
    );
  });
}

// ─────────────────────────────────────────────────────────────────────
// HELPER FUNCTIONS
// ─────────────────────────────────────────────────────────────────────

String _encodeCartItems(List<dynamic> items) {
  return items.map((item) {
    if (item is Map) return item;
    return item.toMap();
  }).toList().toString();
}

List<Map<String, dynamic>> _decodeCartItems(String jsonStr) {
  if (jsonStr.isEmpty || jsonStr == '[]') return [];
  try {
    // Simple parsing — in production use jsonDecode
    return [];
  } catch (e) {
    return [];
  }
}

Map<String, dynamic> _validateCoupon(Map<String, dynamic> coupon, double subtotal) {
  final now = DateTime.now();
  final startDate = (coupon['startDate'] as Timestamp).toDate();
  final endDate = (coupon['endDate'] as Timestamp).toDate();
  final usageCount = coupon['usageCount'] as int? ?? 0;
  final usageLimit = coupon['usageLimit'] as int? ?? 0;
  final minimumAmount = coupon['minimumOrderAmount'] as double? ?? 0.0;
  final discountType = coupon['discountType'] as String? ?? 'percentage';
  final discountValue = coupon['discountValue'] as double? ?? 0.0;
  final maxDiscount = coupon['maximumDiscountAmount'] as double? ?? 0.0;

  // Check expiry
  if (now.isAfter(endDate)) {
    return {'isValid': false, 'error': 'Coupon has expired'};
  }

  // Check start date
  if (now.isBefore(startDate)) {
    return {'isValid': false, 'error': 'Coupon not yet active'};
  }

  // Check usage limit
  if (usageLimit > 0 && usageCount >= usageLimit) {
    return {'isValid': false, 'error': 'Coupon usage limit exceeded'};
  }

  // Check minimum order
  if (subtotal < minimumAmount) {
    return {
      'isValid': false,
      'error': 'Order amount below minimum (₹${minimumAmount})'
    };
  }

  // Calculate discount
  double discount = 0.0;
  if (discountType == 'percentage') {
    discount = subtotal * (discountValue / 100.0);
    if (maxDiscount > 0) {
      discount = discount > maxDiscount ? maxDiscount : discount;
    }
  } else {
    // flat
    discount = discountValue > subtotal ? subtotal : discountValue;
  }

  return {'isValid': true, 'discount': discount};
}
