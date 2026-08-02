# Next Sprint Specification — Backend Implementation Phase

**Focus:** Coding only. Build the backend APIs that the Fufaji app depends on.  
**Target:** Supabase Edge Functions + Cloud Functions + Database migrations  
**Timeline:** 3-4 hours (3-5 parallel subtasks)

---

## Sprint Overview

The app's Flutter frontend is 95% ready. Missing: **server-side wallet/payment/inventory APIs**. This sprint builds them.

```
Flutter App → Backend APIs → PostgreSQL (source of truth) → Firestore (read-only sync)
```

All work routes through:
1. **Supabase Edge Functions** (TypeScript) — for inventory/wallet fast operations
2. **Google Cloud Functions** (Node.js) — for payment webhooks + refunds
3. **Supabase PostgreSQL Migrations** — new tables + RPC procedures + triggers

---

## TASK 1: Wallet Server-Side Top-Up (P0 CRITICAL)

**Deliverable:** Cloud Function `wallet-topup` (HTTP endpoint or callable)

**Requirements:**
- Customer clicks "Add ₹500 to wallet" on app
- Must create Razorpay payment order first (cannot skip)
- On Razorpay payment.authorized webhook:
  - Check idempotency token (avoid double-crediting)
  - Query Razorpay API to confirm payment.status = "captured"
  - Insert into PostgreSQL `wallet_credits` table (audit log)
  - Update `users.wallet_balance` in PostgreSQL
  - Sync to Firestore (via sync job, not direct write)
  - Return success/failure to mobile app

**Tables Required:**
```sql
CREATE TABLE wallet_credits (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount_rupees DECIMAL(10,2),
  razorpay_order_id TEXT UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  status TEXT CHECK (status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Error Handling:**
- 400: Invalid amount (< ₹10, > ₹100k)
- 409: Duplicate payment_id (idempotency check)
- 401: User not authenticated
- 503: Razorpay API timeout

**Code Location:** `functions/wallet-topup/index.js`

**Test Case:**
```
POST /wallet-topup
{ "userId": "user123", "amount": 500, "razorpayPaymentId": "pay_xxx" }
→ 200 { "walletBalance": 500, "transactionId": "txn_xxx" }
```

---

## TASK 2: Inventory Sync Edge Function (P0)

**Deliverable:** Supabase Edge Function `sync-inventory-to-firestore` (deployed)

**Purpose:** Every 5 minutes, copy products + inventory from PostgreSQL → Firestore

**PostgreSQL Query:**
```sql
SELECT 
  id, name, price, available_stock, reserved_stock, sold_stock,
  branch_stock_map, sku, last_stock_check
FROM products
WHERE shop_id = :shopId AND updated_at > :lastSync
ORDER BY updated_at DESC;
```

**Firestore Write Pattern:**
```
For each product:
  db.collection('products').doc(productId).update({
    availableStock: row.available_stock,
    reservedStock: row.reserved_stock,
    soldStock: row.sold_stock,
    branchStockMap: row.branch_stock_map,
    lastSyncedAt: now()
  }, { merge: true })
```

**Batch Behavior:**
- Batch 450 items per Firestore transaction
- Max 5 batches per sync run (safety)
- Log each sync to PostgreSQL `sync_logs` table

**Error Handling:**
- Retry Firestore writes up to 3x (exponential backoff)
- Log errors without failing (resilience)
- Alert if sync takes > 30 seconds

**Trigger:** Google Cloud Scheduler (every 5 minutes)

**Code Location:** `supabase/functions/sync-inventory-to-firestore/index.ts`

**Test Case:**
```
Run scheduler job manually
Check Firestore products collection
Verify: all products have latestSyncedAt within 1 minute
```

---

## TASK 3: Refund Cloud Function (P0)

**Deliverable:** Cloud Function `refund-order` (callable or HTTP)

**Purpose:** When order is cancelled, refund payment back to Razorpay + credit wallet

**Flow:**
1. Check order status (must be in refundable state)
2. Query Razorpay API: `GET /payments/{paymentId}`
3. If status = "captured": issue refund via `POST /payments/{paymentId}/refund`
4. Wait for Razorpay webhook confirmation
5. On refund success: add to wallet_credits table
6. Update order.status → "refunded"

**Database Requirements:**
```sql
CREATE TABLE refund_requests (
  id UUID PRIMARY KEY,
  order_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  razorpay_payment_id TEXT,
  razorpay_refund_id TEXT,
  amount_rupees DECIMAL(10,2),
  status TEXT CHECK (status IN ('pending', 'completed', 'failed')),
  reason TEXT,
  created_at TIMESTAMP,
  completed_at TIMESTAMP
);
```

**Error Handling:**
- 404: Order not found / payment not found
- 400: Order not refundable (already refunded / shipped)
- 503: Razorpay API timeout
- Idempotency: refund_id must be unique (avoid double-refund)

**Code Location:** `functions/refund-order/index.js`

**Test Case:**
```
POST /refund-order
{ "orderId": "ord123", "reason": "Out of stock" }
→ Verify wallet_credits entry created
→ Verify order.status = "refunded"
→ Verify Razorpay refund_id stored
```

---

## TASK 4: Inventory Reserve/Confirm/Cancel APIs (P0)

**Deliverable:** 3 Supabase Edge Functions

### 4a. Reserve Inventory
```
POST /inventory/reserve
{ "productId": "p1", "quantity": 2, "userId": "u1", "orderId": "ord1" }
→ 200 { "reservationId": "res_xxx", "availableNow": 8, "expiresIn": 1800 }
→ 409 { "error": "insufficient_stock" }
```

**Logic:**
- PostgreSQL: `CALL reserve_inventory_atomic(productId, quantity, userId, orderId)`
- Returns: reservationId + new available_stock
- Expiry: 30 minutes (TTL)
- Error if available < requested

### 4b. Confirm Inventory
```
POST /inventory/confirm
{ "reservationId": "res_xxx" }
→ 200 { "success": true }
→ 410 { "error": "reservation_expired" }
```

**Logic:**
- Move reserved → sold in PostgreSQL
- Idempotent: calling 5x with same reservationId = same result
- Must check reservation.expiresAt > now()

### 4c. Cancel Inventory
```
POST /inventory/cancel
{ "reservationId": "res_xxx" }
→ 200 { "success": true }
→ 404 { "error": "not_found" }
```

**Logic:**
- Move reserved → available in PostgreSQL
- Idempotent: cancel on already-cancelled = OK

**Code Location:** 
- `supabase/functions/reserve-inventory/index.ts`
- `supabase/functions/confirm-inventory/index.ts`
- `supabase/functions/cancel-inventory/index.ts`

**PostgreSQL Procedures:** (from previous session, already in migration)
- `reserve_inventory_atomic()` — rows locked with FOR UPDATE, atomic transaction
- `confirm_inventory_sale_atomic()` — idempotent
- `cancel_inventory_reservation_atomic()` — idempotent

---

## TASK 5: Payment Webhook Handler (CRITICAL P0)

**Deliverable:** Cloud Function `razorpay-webhook`

**Purpose:** Receive payment.authorized/payment.failed events from Razorpay, update order + wallet

**Webhook Events to Handle:**
- `payment.authorized` → confirm payment, move order to "processing"
- `payment.failed` → mark order as "cancelled", release inventory
- `refund.created` → log refund, update order.refund_id
- `refund.failed` → alert, retry

**Idempotency:** Check webhook_id in database; if exists, return 200 without re-processing

**Error Recovery:**
- If handler crashes mid-transaction: webhook retry (Razorpay retries 3x)
- Store all webhook events in PostgreSQL `razorpay_webhooks` table
- Add "reprocess" admin endpoint to retry failed webhooks

**Verification:**
1. Verify HMAC-SHA256 signature using RAZORPAY_WEBHOOK_SECRET
2. Check payment.amount matches order.amount (prevent tampering)
3. Confirm payment.status in ["authorized", "captured"]

**Code Location:** `functions/razorpay-webhook/index.js`

**Database Schema:**
```sql
CREATE TABLE razorpay_webhooks (
  id UUID PRIMARY KEY,
  webhook_id TEXT UNIQUE NOT NULL,
  event TEXT,
  payload JSONB,
  status TEXT CHECK (status IN ('received', 'processing', 'completed', 'failed')),
  error TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Acceptance Criteria

### All Tasks Complete When:
- [ ] 5 backend functions deployed + callable from Flutter
- [ ] All functions handle errors gracefully (return proper HTTP status)
- [ ] Idempotency keys prevent duplicate credits/refunds
- [ ] PostgreSQL source-of-truth verified (data flows correctly)
- [ ] Firestore sync completes within 30 seconds
- [ ] End-to-end test: checkout → payment → wallet credit → Firestore update
- [ ] All code has error logging (Sentry integration)
- [ ] Cloud Scheduler job created + running every 5 minutes

### Testing Checklist:
- [ ] Unit tests for each function (happy path + 5 error cases)
- [ ] Integration tests: app → backend → database → Firestore
- [ ] Load test: 100 concurrent checkouts (verify no race conditions)
- [ ] Failure test: Razorpay API timeout, network error recovery
- [ ] Idempotency test: call each API 5x with same input, verify same result

---

## Implementation Notes

### Supabase vs Cloud Functions
- **Supabase Edge Functions:** Inventory (fast, lightweight)
- **Cloud Functions:** Payments (complex logic, needs Secret Manager)

### Environment Variables
Store in Firebase Secret Manager (not .runtimeconfig.json):
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

### Logging
All functions must log to:
- Sentry (error tracking)
- PostgreSQL sync_logs table (audit trail)
- Cloud Logging (ops dashboard)

### Security
- All endpoints must authenticate via Firebase ID token
- Webhook handlers verify HMAC-SHA256 signature
- No direct Firestore writes from client (all go through backend)
- Row-level locking in PostgreSQL (FOR UPDATE) prevents race conditions

---

## Parallel Execution

**Can run in parallel (no dependencies):**
- Task 1: Wallet top-up
- Task 2: Inventory sync
- Task 3: Refund handler

**Must run after Tasks 1-3:**
- Task 4: Inventory reserve/confirm/cancel (uses PostgreSQL procedures from migration)
- Task 5: Payment webhook (integrates with Tasks 1 + 3)

**Estimated Time Per Task:**
- Task 1: 45 min
- Task 2: 30 min (function already spec'd, just deploy)
- Task 3: 50 min
- Task 4: 60 min (3 functions)
- Task 5: 90 min (webhook + error handling)

**Total: 4-5 hours with 3 parallel agents**

---

## Success Metrics

- [ ] 0 client-side Firestore mutations for critical operations
- [ ] 100% idempotency (retry safety)
- [ ] < 200ms API latency (P99 < 500ms)
- [ ] 99.9% webhook delivery success
- [ ] < 1% overbooking / double-refund incidents
- [ ] All secrets in Firebase Secret Manager (GitHub clean)

**Next step:** Assign 3-5 agents to Tasks 1-5 in parallel, reconvene when all complete.
