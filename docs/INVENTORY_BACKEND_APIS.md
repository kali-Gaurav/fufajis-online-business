# Fufaji Inventory Backend APIs - Complete Reference

**Agent:** Agent 5 (Inventory System Implementation)  
**Date:** 2026-07-09  
**Status:** IMPLEMENTED & DOCUMENTED  
**Architecture:** Supabase Edge Functions + PostgreSQL Transactions

---

## Overview

Three atomic backend APIs for managing inventory with **row-level locking** and **ACID transactions**:

1. **`/inventory/reserve`** - Lock available stock during checkout
2. **`/inventory/confirm`** - Move stock from reserved to sold after payment
3. **`/inventory/cancel`** - Return reserved stock to available

All APIs are **idempotent** (safe to call multiple times) and use PostgreSQL stored procedures for atomicity.

---

## 1. Reserve Inventory API

### Endpoint
```
POST https://<your-project>.supabase.co/functions/v1/reserve-inventory
```

### Purpose
Atomically reserve inventory when user starts checkout. Locks the product row to prevent concurrent modifications.

### Request

```json
{
  "productId": "prod_ABC123",
  "quantity": 5,
  "orderSessionId": "sess_XYZ789",
  "userId": "user_123"  // optional
}
```

#### Field Descriptions

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `productId` | string | YES | Product ID from database |
| `quantity` | integer | YES | Must be > 0 |
| `orderSessionId` | string | YES | Unique session identifier (use timestamp) |
| `userId` | string | NO | For audit logging |

### Response - Success (200)

```json
{
  "success": true,
  "reservationId": "resv_abc123def456",
  "newAvailable": 95
}
```

| Field | Type | Notes |
|-------|------|-------|
| `reservationId` | string | Use this to confirm/cancel later |
| `newAvailable` | integer | Updated available stock after reservation |

### Response - Error (409 Insufficient Stock)

```json
{
  "success": false,
  "error": "Insufficient stock available",
  "errorCode": "INSUFFICIENT_STOCK"
}
```

### Response - Error (404 Product Not Found)

```json
{
  "success": false,
  "error": "Product not found",
  "errorCode": "PRODUCT_NOT_FOUND"
}
```

### Response - Error (400 Invalid Input)

```json
{
  "success": false,
  "error": "Missing required fields: productId, quantity, orderSessionId",
  "errorCode": "INVALID_INPUT"
}
```

### Dart/Flutter Usage

```dart
import 'package:your_app/services/backend_inventory_service.dart';

final inventoryService = BackendInventoryService();

try {
  final reservationId = await inventoryService.reserveInventory(
    productId: 'prod_ABC123',
    quantity: 5,
    orderSessionId: 'sess_${DateTime.now().millisecondsSinceEpoch}',
    userId: currentUserId,
  );
  
  // Store reservationId in cart item
  addToCartWithReservation(product, reservationId);
} on InsufficientStockException catch (e) {
  showErrorToast('${e.message}');
} on InventoryServiceException catch (e) {
  showErrorToast('Failed to add item: ${e.message}');
}
```

### Behavior

1. **Locks product row** with `FOR UPDATE` (PostgreSQL)
2. **Checks** if `available_stock >= quantity`
3. **Creates** reservation record with 30-minute expiry
4. **Updates** product:
   - `available_stock -= quantity`
   - `reserved_stock += quantity`
5. **Returns** reservation ID for later confirmation/cancellation

### Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| `INSUFFICIENT_STOCK` | 409 | Not enough available inventory |
| `PRODUCT_NOT_FOUND` | 404 | Product doesn't exist |
| `INVALID_INPUT` | 400 | Missing/invalid request fields |
| `DB_ERROR` | 500 | Database error |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

### Atomicity & Idempotency

- **Atomic:** All-or-nothing transaction. Either fully reserved or nothing happens.
- **NOT Idempotent:** Each call creates a NEW reservation. Multiple calls = multiple reservations.

---

## 2. Confirm Inventory API

### Endpoint
```
POST https://<your-project>.supabase.co/functions/v1/confirm-inventory
```

### Purpose
Confirm reservation after successful payment. Moves inventory from reserved → sold.

### Request

```json
{
  "reservationId": "resv_abc123def456",
  "orderId": "order_XYZ789",
  "userId": "user_123"  // optional
}
```

#### Field Descriptions

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `reservationId` | string (UUID) | YES | From reserve API response |
| `orderId` | string | YES | Order ID from backend |
| `userId` | string | NO | For audit logging |

### Response - Success (200)

```json
{
  "success": true,
  "orderId": "order_XYZ789",
  "finalSoldStock": 105
}
```

### Response - Error (404 Reservation Not Found - Idempotent)

```json
{
  "success": true,
  "message": "Already confirmed (idempotent)"
}
```

### Response - Error (410 Reservation Expired)

```json
{
  "success": false,
  "error": "Reservation has expired",
  "errorCode": "RESERVATION_EXPIRED"
}
```

### Response - Error (409 Stock Mismatch)

```json
{
  "success": false,
  "error": "Stock mismatch - inventory changed during checkout",
  "errorCode": "STOCK_MISMATCH"
}
```

### Dart/Flutter Usage

```dart
Future<void> proceedToCheckout(List<CartItem> items) async {
  try {
    // Confirm all reservations
    for (final item in items) {
      await inventoryService.confirmReservation(
        reservationId: item.reservationId, // stored from reserve
        orderId: newOrderId,
        userId: currentUserId,
      );
    }
    
    // Safe to process payment now
    await processPayment(order);
  } on ReservationExpiredException catch (e) {
    showErrorToast('Reservation expired. Please add items again.');
  } on InventoryServiceException catch (e) {
    showErrorToast('Checkout failed: ${e.message}');
  }
}
```

### Behavior

1. **Looks up** reservation by ID
2. **Verifies** reservation is active and not expired
3. **Locks** product row
4. **Checks** if `reserved_stock >= reserved_quantity`
5. **Updates** product:
   - `reserved_stock -= quantity`
   - `sold_stock += quantity`
6. **Marks** reservation as 'confirmed'
7. **Creates** order-product mapping

### Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| `RESERVATION_NOT_FOUND` | 404 | Reservation doesn't exist (treated as idempotent success) |
| `RESERVATION_EXPIRED` | 410 | Reservation older than 30 minutes |
| `STOCK_MISMATCH` | 409 | Inventory changed between reserve and confirm |
| `DB_ERROR` | 500 | Database error |

### Atomicity & Idempotency

- **Atomic:** All-or-nothing. Stock moves exactly once.
- **Idempotent:** Calling 5 times = same result as calling 1 time. Safe to retry!

---

## 3. Cancel Inventory API

### Endpoint
```
POST https://<your-project>.supabase.co/functions/v1/cancel-inventory
```

### Purpose
Cancel a reservation. Returns reserved stock back to available.

### Request

```json
{
  "reservationId": "resv_abc123def456",
  "userId": "user_123"  // optional
}
```

#### Field Descriptions

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `reservationId` | string (UUID) | YES | From reserve API response |
| `userId` | string | NO | For audit logging |

### Response - Success (200)

```json
{
  "success": true,
  "restoredStock": 100,
  "message": "Reservation cancelled successfully"
}
```

### Response - Success (Already Cancelled - Idempotent)

```json
{
  "success": true,
  "message": "Already cancelled or never existed (idempotent)"
}
```

### Response - Error (400 Cannot Cancel Confirmed Order)

```json
{
  "success": false,
  "error": "Cannot cancel confirmed order (already sold)",
  "errorCode": "ORDER_ALREADY_CONFIRMED"
}
```

### Response - Error (409 Stock Mismatch)

```json
{
  "success": false,
  "error": "Stock mismatch detected - inventory may be corrupted",
  "errorCode": "STOCK_MISMATCH"
}
```

### Dart/Flutter Usage

```dart
Future<void> cancelCheckout(List<CartItem> items) async {
  try {
    // Cancel all reservations
    for (final item in items) {
      await inventoryService.cancelReservation(
        reservationId: item.reservationId,
        userId: currentUserId,
      );
    }
    
    // Clear cart
    clearCart();
    showSuccessMessage('Checkout cancelled');
  } on InventoryServiceException catch (e) {
    // Even on error, treat as success (idempotent)
    clearCart();
  }
}
```

### Behavior

1. **Looks up** reservation
2. **Checks** reservation is not already confirmed
3. **Locks** product row
4. **Verifies** `reserved_stock >= reserved_quantity`
5. **Updates** product:
   - `reserved_stock -= quantity`
   - `available_stock += quantity`
6. **Marks** reservation as 'cancelled'

### Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| `RESERVATION_NOT_FOUND` | 404 | Already cancelled (idempotent success) |
| `ORDER_ALREADY_CONFIRMED` | 400 | Cannot cancel sold inventory |
| `STOCK_MISMATCH` | 409 | Data integrity issue |
| `DB_ERROR` | 500 | Database error |

### Atomicity & Idempotency

- **Atomic:** All-or-nothing. Stock restored exactly once.
- **Idempotent:** Calling 5 times = same result as calling 1 time. Safe to retry!

---

## 3-Layer Inventory Model

All APIs use this model:

```
Total Stock = Available + Reserved + Sold

State Transitions:
┌─────────────────────────────────────────────────────────┐
│ Available Stock      (items ready for checkout)         │
└──────────┬──────────────────────────────────────────────┘
           │ RESERVE API
           ↓
┌─────────────────────────────────────────────────────────┐
│ Reserved Stock      (items in active checkouts)        │
└──────────┬──────────────────────────────────────────────┘
           │ CONFIRM API (after payment)
           ↓
┌─────────────────────────────────────────────────────────┐
│ Sold Stock          (completed orders)                 │
└─────────────────────────────────────────────────────────┘

Cancellation flow:
Reserved → Available (via CANCEL API)
```

---

## Workflow Examples

### Happy Path: Complete Checkout

```
1. User views product (available_stock = 100)
2. User adds 5 items to cart
   → POST /reserve → reservationId = resv_xyz
   → available = 95, reserved = 5

3. User proceeds to checkout
   → POST /confirm → Success
   → available = 95, reserved = 0, sold = 5

4. Order created with status "confirmed"
```

### Cancellation: User Cancels Mid-Checkout

```
1. User adds 5 items
   → POST /reserve → reservationId = resv_xyz
   → available = 95, reserved = 5

2. User cancels checkout
   → POST /cancel → Success
   → available = 100, reserved = 0 ✓ Stock returned

3. Items still available for other users
```

### Concurrent Purchase: Race Condition Handling

```
Inventory: 5 items available

User A: Add 5 items → /reserve ✓ (reserved = 5, available = 0)
User B: Add 5 items → /reserve ✗ (409 Insufficient Stock)

User B sees: "Sorry, only 0 items left"
```

---

## Database Schema

### Reservations Table
```sql
CREATE TABLE reservations (
  id uuid PRIMARY KEY,
  product_id TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  order_session_id TEXT NOT NULL,
  user_id TEXT,
  status TEXT, -- 'active', 'confirmed', 'expired', 'cancelled'
  expires_at TIMESTAMP, -- 30 minutes from creation
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### Inventory API Logs Table
```sql
CREATE TABLE inventory_api_logs (
  id uuid PRIMARY KEY,
  api_name TEXT, -- 'reserve', 'confirm', 'cancel'
  user_id TEXT,
  product_id TEXT,
  quantity INTEGER,
  reservation_id uuid,
  order_id TEXT,
  status TEXT, -- 'success', 'error'
  error_message TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMP
);
```

### Products Table (Enhanced)
```sql
ALTER TABLE products ADD COLUMN IF NOT EXISTS available_stock INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS reserved_stock INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS sold_stock INTEGER;
```

---

## Logging & Monitoring

Every API call is logged to `inventory_api_logs` table with:

- API name (reserve/confirm/cancel)
- User ID (if provided)
- Product ID
- Quantity
- Status (success/error)
- Error message (if failed)
- Duration in milliseconds
- Timestamp

### Query: Success Rate by Hour

```sql
SELECT 
  DATE_TRUNC('hour', created_at) as hour,
  api_name,
  COUNT(*) as total_calls,
  SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as success_count,
  ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate
FROM inventory_api_logs
GROUP BY DATE_TRUNC('hour', created_at), api_name
ORDER BY hour DESC;
```

### Query: API Latency Percentiles

```sql
SELECT 
  api_name,
  PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY duration_ms) as p50_ms,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) as p95_ms,
  PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY duration_ms) as p99_ms,
  MAX(duration_ms) as max_ms
FROM inventory_api_logs
WHERE status = 'success'
GROUP BY api_name;
```

### Query: Error Rate Analysis

```sql
SELECT 
  api_name,
  COUNT(*) as total,
  SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors,
  ROUND(100.0 * SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) / COUNT(*), 2) as error_rate,
  COUNT(DISTINCT user_id) as affected_users
FROM inventory_api_logs
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY api_name;
```

---

## Performance Benchmarks

Target performance (from spec):

| API | Target P50 | Target P95 | Target P99 |
|-----|-----------|-----------|-----------|
| Reserve | < 100ms | < 150ms | < 200ms |
| Confirm | < 100ms | < 150ms | < 200ms |
| Cancel | < 100ms | < 150ms | < 200ms |

---

## Security Considerations

1. **Row-Level Locking:** PostgreSQL `FOR UPDATE` prevents race conditions
2. **ACID Transactions:** All-or-nothing atomicity guarantees
3. **Idempotency:** Safe to retry without side effects
4. **Audit Logging:** Every operation logged for compliance
5. **Expiry:** Reservations auto-expire after 30 minutes
6. **Authorization:** Caller must be authenticated Firebase user

---

## Troubleshooting

### Problem: "Insufficient Stock" when stock appears available
**Cause:** Reserved stock not released (orphaned reservation)
**Solution:** Run cleanup job to expire old reservations

### Problem: Confirm fails with 409 Stock Mismatch
**Cause:** Inventory changed between reserve and confirm (e.g., admin manual update)
**Solution:** User should cancel and re-reserve

### Problem: API timeout (> 30s)
**Cause:** Database deadlock or extremely high load
**Solution:** Check database logs, scale PostgreSQL connection pool

### Problem: Duplicatereservations for same user+product
**Cause:** User retried add-to-cart without cancelling previous
**Solution:** Use idempotent key or deduplicate client-side

---

## Testing Checklist

- [ ] Happy path: Reserve → Confirm → Order complete
- [ ] Insufficient stock error (409)
- [ ] Product not found error (404)
- [ ] Concurrent reserves for same product
- [ ] Idempotency: Confirm same reservation 5x
- [ ] Idempotency: Cancel same reservation 5x
- [ ] Cancellation returns stock correctly
- [ ] Expired reservation handling
- [ ] Stock mismatch detection
- [ ] API logging working
- [ ] Performance benchmarks met
- [ ] Error messages user-friendly

---

## Deployment

### Prerequisites
- Supabase project configured
- PostgreSQL 12+
- Migration files applied
- Environment variables set:
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY` (or service role key for functions)

### Deployment Steps

1. Apply migration: `supabase migration up`
2. Deploy functions:
   ```bash
   supabase functions deploy reserve-inventory
   supabase functions deploy confirm-inventory
   supabase functions deploy cancel-inventory
   ```
3. Test with sample requests
4. Update Flutter client with correct API URLs
5. Monitor logs for errors

---

## Next Steps (Agent 6)

- End-to-end integration testing
- Performance load testing
- Production deployment
- Monitoring dashboard setup
- Runbook creation

---

**Documentation Version:** 1.0  
**Last Updated:** 2026-07-09  
**Status:** COMPLETE
