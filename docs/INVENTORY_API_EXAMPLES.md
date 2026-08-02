# Inventory APIs - Request/Response Examples & cURL Commands

**Quick Reference for Testing**

---

## 1. Reserve Inventory API

### cURL Command

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/reserve-inventory \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "prod_ABC123",
    "quantity": 5,
    "orderSessionId": "sess_1626087645123",
    "userId": "user_123"
  }'
```

### Request Payload

```json
{
  "productId": "prod_ABC123",
  "quantity": 5,
  "orderSessionId": "sess_1626087645123",
  "userId": "user_123"
}
```

### Success Response (HTTP 200)

```json
{
  "success": true,
  "reservationId": "550e8400-e29b-41d4-a716-446655440000",
  "newAvailable": 95
}
```

### Error Response - Insufficient Stock (HTTP 409)

```json
{
  "success": false,
  "error": "Insufficient stock available",
  "errorCode": "INSUFFICIENT_STOCK"
}
```

### Error Response - Product Not Found (HTTP 404)

```json
{
  "success": false,
  "error": "Product not found",
  "errorCode": "PRODUCT_NOT_FOUND"
}
```

### Error Response - Invalid Input (HTTP 400)

```json
{
  "success": false,
  "error": "Missing required fields: productId, quantity, orderSessionId",
  "errorCode": "INVALID_INPUT"
}
```

### Dart/Flutter Implementation

```dart
import 'package:your_app/services/backend_inventory_service.dart';

class CheckoutScreen extends StatefulWidget {
  @override
  _CheckoutScreenState createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final inventoryService = BackendInventoryService();

  Future<void> addItemToCart(Product product, int quantity) async {
    try {
      final reservationId = await inventoryService.reserveInventory(
        productId: product.id,
        quantity: quantity,
        orderSessionId: 'sess_${DateTime.now().millisecondsSinceEpoch}',
        userId: FirebaseAuth.instance.currentUser?.uid,
      );

      // Success! Store reservation ID
      setState(() {
        cart.add(CartItem(
          productId: product.id,
          quantity: quantity,
          reservationId: reservationId,
        ));
      });

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('${product.name} added to cart')),
      );
    } on InsufficientStockException catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${e.message}'),
          backgroundColor: Colors.red,
        ),
      );
    } on InventoryServiceException catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to add item: ${e.message}'),
          backgroundColor: Colors.red,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Checkout')),
      body: Center(
        child: ElevatedButton(
          onPressed: () => addItemToCart(product, 5),
          child: Text('Add to Cart'),
        ),
      ),
    );
  }
}
```

---

## 2. Confirm Inventory API

### cURL Command

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/confirm-inventory \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "reservationId": "550e8400-e29b-41d4-a716-446655440000",
    "orderId": "order_XYZ789",
    "userId": "user_123"
  }'
```

### Request Payload

```json
{
  "reservationId": "550e8400-e29b-41d4-a716-446655440000",
  "orderId": "order_XYZ789",
  "userId": "user_123"
}
```

### Success Response (HTTP 200)

```json
{
  "success": true,
  "orderId": "order_XYZ789",
  "finalSoldStock": 105
}
```

### Success Response - Idempotent (HTTP 200)

```json
{
  "success": true,
  "message": "Already confirmed (idempotent)"
}
```

### Error Response - Reservation Expired (HTTP 410)

```json
{
  "success": false,
  "error": "Reservation has expired",
  "errorCode": "RESERVATION_EXPIRED"
}
```

### Error Response - Stock Mismatch (HTTP 409)

```json
{
  "success": false,
  "error": "Stock mismatch - inventory changed during checkout",
  "errorCode": "STOCK_MISMATCH"
}
```

### Dart/Flutter Implementation

```dart
Future<void> proceedToCheckout() async {
  try {
    // Freeze cart to prevent modifications
    cart.freezeCart();

    // Create order in backend first
    final orderId = await createOrder();

    // Confirm all reservations
    for (final item in cart.items) {
      await inventoryService.confirmReservation(
        reservationId: item.reservationId,
        orderId: orderId,
        userId: FirebaseAuth.instance.currentUser?.uid,
      );
    }

    // If all confirmations succeed, proceed to payment
    await processPayment(orderId);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Order confirmed!')),
    );

    // Navigate to payment screen
    Navigator.of(context).pushNamed('/payment', arguments: orderId);
  } on ReservationExpiredException catch (e) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Checkout expired. Please add items again.'),
        backgroundColor: Colors.red,
      ),
    );
    cart.unfreezeCart();
    cart.clearCart();
  } on InventoryServiceException catch (e) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Checkout failed: ${e.message}'),
        backgroundColor: Colors.red,
      ),
    );
    cart.unfreezeCart();
  }
}
```

---

## 3. Cancel Inventory API

### cURL Command

```bash
curl -X POST \
  https://your-project.supabase.co/functions/v1/cancel-inventory \
  -H "Authorization: Bearer YOUR_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "reservationId": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user_123"
  }'
```

### Request Payload

```json
{
  "reservationId": "550e8400-e29b-41d4-a716-446655440000",
  "userId": "user_123"
}
```

### Success Response (HTTP 200)

```json
{
  "success": true,
  "restoredStock": 100,
  "message": "Reservation cancelled successfully"
}
```

### Success Response - Idempotent (HTTP 200)

```json
{
  "success": true,
  "message": "Already cancelled or never existed (idempotent)"
}
```

### Error Response - Cannot Cancel Confirmed (HTTP 400)

```json
{
  "success": false,
  "error": "Cannot cancel confirmed order (already sold)",
  "errorCode": "ORDER_ALREADY_CONFIRMED"
}
```

### Error Response - Stock Mismatch (HTTP 409)

```json
{
  "success": false,
  "error": "Stock mismatch detected - inventory may be corrupted",
  "errorCode": "STOCK_MISMATCH"
}
```

### Dart/Flutter Implementation

```dart
Future<void> cancelCheckout() async {
  try {
    // Cancel all reservations
    for (final item in cart.items) {
      await inventoryService.cancelReservation(
        reservationId: item.reservationId,
        userId: FirebaseAuth.instance.currentUser?.uid,
      );
    }

    // Clear cart
    cart.clearCart();
    cart.unfreezeCart();

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Checkout cancelled. Items returned to inventory.'),
        backgroundColor: Colors.green,
      ),
    );

    // Navigate back to shopping
    Navigator.of(context).pop();
  } on InventoryServiceException catch (e) {
    // Even on error, treat as success (idempotent)
    cart.clearCart();
    cart.unfreezeCart();

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Checkout cancelled'),
        backgroundColor: Colors.green,
      ),
    );

    Navigator.of(context).pop();
  }
}
```

---

## Concurrent Reserve Test (Bash Script)

Test what happens when 10 users try to reserve the same product with limited stock:

```bash
#!/bin/bash

# Configuration
API_URL="https://your-project.supabase.co/functions/v1/reserve-inventory"
AUTH_KEY="YOUR_SUPABASE_ANON_KEY"
PRODUCT_ID="test_prod_limited"
QUANTITY=1
NUM_CONCURRENT=10

echo "Testing concurrent reserves for limited stock..."
echo "Product: $PRODUCT_ID"
echo "Concurrent users: $NUM_CONCURRENT"
echo ""

success_count=0
fail_count=0

for i in {1..$NUM_CONCURRENT}; do
  {
    SESSION_ID="sess_concurrent_${i}_$(date +%s%N)"
    
    RESPONSE=$(curl -s -X POST "$API_URL" \
      -H "Authorization: Bearer $AUTH_KEY" \
      -H "Content-Type: application/json" \
      -d "{
        \"productId\": \"$PRODUCT_ID\",
        \"quantity\": $QUANTITY,
        \"orderSessionId\": \"$SESSION_ID\",
        \"userId\": \"user_$i\"
      }")

    if echo "$RESPONSE" | grep -q '"success":true'; then
      echo "✓ User $i: SUCCESS - $(echo $RESPONSE | grep -o '"reservationId":"[^"]*"')"
      ((success_count++))
    else
      ERROR_CODE=$(echo "$RESPONSE" | grep -o '"errorCode":"[^"]*"' | cut -d'"' -f4)
      echo "✗ User $i: FAILED - $ERROR_CODE"
      ((fail_count++))
    fi
  } &
done

wait

echo ""
echo "Results:"
echo "  Success: $success_count"
echo "  Failed: $fail_count"
echo "  Total: $((success_count + fail_count))"
```

### Running the Test

```bash
chmod +x test_concurrent.sh
./test_concurrent.sh
```

### Expected Output

```
Testing concurrent reserves for limited stock...
Product: test_prod_limited
Concurrent users: 10

✓ User 1: SUCCESS - "reservationId":"550e8400-e29b-41d4-a716-446655440000"
✓ User 2: SUCCESS - "reservationId":"550e8400-e29b-41d4-a716-446655440001"
✓ User 3: SUCCESS - "reservationId":"550e8400-e29b-41d4-a716-446655440002"
✓ User 4: SUCCESS - "reservationId":"550e8400-e29b-41d4-a716-446655440003"
✓ User 5: SUCCESS - "reservationId":"550e8400-e29b-41d4-a716-446655440004"
✗ User 6: FAILED - INSUFFICIENT_STOCK
✗ User 7: FAILED - INSUFFICIENT_STOCK
✗ User 8: FAILED - INSUFFICIENT_STOCK
✗ User 9: FAILED - INSUFFICIENT_STOCK
✗ User 10: FAILED - INSUFFICIENT_STOCK

Results:
  Success: 5
  Failed: 5
  Total: 10
```

**Interpretation:** Product had 5 items in stock. Users 1-5 successfully reserved. Users 6-10 got "Insufficient stock" error. No overbooking! ✓

---

## Node.js/JavaScript Implementation

If you have a backend service in Node.js:

```javascript
// backend/services/inventoryService.js
import axios from 'axios';

class InventoryService {
  constructor() {
    this.apiUrl = process.env.SUPABASE_URL;
    this.apiKey = process.env.SUPABASE_ANON_KEY;
    this.client = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
  }

  async reserveInventory(productId, quantity, orderSessionId, userId) {
    try {
      const response = await this.client.post('/functions/v1/reserve-inventory', {
        productId,
        quantity,
        orderSessionId,
        userId
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async confirmReservation(reservationId, orderId, userId) {
    try {
      const response = await this.client.post('/functions/v1/confirm-inventory', {
        reservationId,
        orderId,
        userId
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async cancelReservation(reservationId, userId) {
    try {
      const response = await this.client.post('/functions/v1/cancel-inventory', {
        reservationId,
        userId
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  handleError(error) {
    if (error.response) {
      const { status, data } = error.response;
      switch (status) {
        case 409:
          throw new Error(`Insufficient stock: ${data.error}`);
        case 404:
          throw new Error(`Not found: ${data.error}`);
        case 410:
          throw new Error(`Reservation expired: ${data.error}`);
        default:
          throw new Error(`API error: ${data.error}`);
      }
    }
    throw error;
  }
}

export default InventoryService;
```

### Usage in Express Route

```javascript
// backend/routes/checkout.js
import express from 'express';
import InventoryService from '../services/inventoryService.js';

const router = express.Router();
const inventoryService = new InventoryService();

router.post('/add-to-cart', async (req, res) => {
  try {
    const { productId, quantity, userId } = req.body;
    const orderSessionId = `sess_${Date.now()}`;

    const result = await inventoryService.reserveInventory(
      productId,
      quantity,
      orderSessionId,
      userId
    );

    res.json({
      success: true,
      reservationId: result.reservationId,
      message: `Item added to cart`
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

router.post('/confirm-checkout', async (req, res) => {
  try {
    const { items, orderId, userId } = req.body;

    // Confirm all reservations
    for (const item of items) {
      await inventoryService.confirmReservation(
        item.reservationId,
        orderId,
        userId
      );
    }

    res.json({
      success: true,
      message: 'Checkout confirmed'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
```

---

## Postman Collection

Import this into Postman:

```json
{
  "info": {
    "name": "Fufaji Inventory APIs",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Reserve Inventory",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{SUPABASE_ANON_KEY}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": {
          "raw": "{{SUPABASE_URL}}/functions/v1/reserve-inventory",
          "host": ["{{SUPABASE_URL}}"],
          "path": ["functions", "v1", "reserve-inventory"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\n  \"productId\": \"prod_ABC123\",\n  \"quantity\": 5,\n  \"orderSessionId\": \"sess_{{$timestamp}}\",\n  \"userId\": \"user_123\"\n}"
        }
      }
    },
    {
      "name": "Confirm Inventory",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{SUPABASE_ANON_KEY}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": {
          "raw": "{{SUPABASE_URL}}/functions/v1/confirm-inventory",
          "host": ["{{SUPABASE_URL}}"],
          "path": ["functions", "v1", "confirm-inventory"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\n  \"reservationId\": \"{{RESERVATION_ID}}\",\n  \"orderId\": \"order_XYZ789\",\n  \"userId\": \"user_123\"\n}"
        }
      }
    },
    {
      "name": "Cancel Inventory",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{SUPABASE_ANON_KEY}}"
          },
          {
            "key": "Content-Type",
            "value": "application/json"
          }
        ],
        "url": {
          "raw": "{{SUPABASE_URL}}/functions/v1/cancel-inventory",
          "host": ["{{SUPABASE_URL}}"],
          "path": ["functions", "v1", "cancel-inventory"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\n  \"reservationId\": \"{{RESERVATION_ID}}\",\n  \"userId\": \"user_123\"\n}"
        }
      }
    }
  ],
  "variable": [
    {
      "key": "SUPABASE_URL",
      "value": "https://your-project.supabase.co"
    },
    {
      "key": "SUPABASE_ANON_KEY",
      "value": "your-anon-key-here"
    },
    {
      "key": "RESERVATION_ID",
      "value": ""
    }
  ]
}
```

---

## Common Errors & Solutions

### Error: "Insufficient stock available" (409)

**Problem:** More items requested than available

**Solution:**
```dart
try {
  await inventoryService.reserveInventory(...);
} on InsufficientStockException catch (e) {
  // Show user available quantity
  final available = product.availableStock;
  showDialog(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text('Out of Stock'),
      content: Text(
        'Only $available items available.\n\n${e.message}',
      ),
    ),
  );
}
```

### Error: "Reservation has expired" (410)

**Problem:** User took >30 minutes to checkout

**Solution:**
```dart
try {
  await inventoryService.confirmReservation(...);
} on ReservationExpiredException catch (e) {
  // Re-add items to cart
  showDialog(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text('Checkout Expired'),
      content: Text(
        'Your items were released. Please add them again.',
      ),
      actions: [
        TextButton(
          onPressed: () {
            Navigator.pop(ctx);
            _refreshCart();
          },
          child: Text('OK'),
        ),
      ],
    ),
  );
}
```

### Error: "Stock mismatch" (409)

**Problem:** Inventory changed while user was checking out (admin updated stock)

**Solution:**
```dart
try {
  await inventoryService.confirmReservation(...);
} catch (e) if (e is InventoryServiceException && e.errorCode == 'STOCK_MISMATCH') {
  // Retry the operation (usually succeeds on retry)
  await Future.delayed(Duration(milliseconds: 500));
  await inventoryService.confirmReservation(...);
}
```

---

## Performance Tips

1. **Batch reserves wisely:** Reserve items as user adds them (not all at once at checkout)
2. **Use timeouts:** Set 30-second timeout for all API calls
3. **Implement retry logic:** Retry 409/500 errors with exponential backoff
4. **Cache locally:** Show estimated available stock from cache while confirming
5. **Log everything:** Log all API calls for debugging

---

**Last Updated:** 2026-07-09  
**API Version:** 1.0  
**Status:** Production-Ready
