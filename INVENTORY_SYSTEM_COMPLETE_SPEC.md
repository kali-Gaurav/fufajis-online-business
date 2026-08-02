# FUFAJI INVENTORY SYSTEM - COMPLETE IMPLEMENTATION SPEC

**Status:** INITIATING FULL IMPLEMENTATION  
**Target Completion:** Single session, continuous deployment  
**Date Started:** 2026-07-09  
**Architecture:** PostgreSQL (truth) → Firestore (cache) → Flutter (display)

---

## EXECUTIVE OVERVIEW

This is a complete end-to-end implementation of Fufaji's inventory system. We will:

1. ✅ Deploy Supabase schema migration (8 new fields + 3 procedures)
2. ✅ Deploy backend sync (Supabase Edge Function, every 5 min)
3. ✅ Fix all identified bugs (7 total: 3 P0, 2 P1, 2 P2)
4. ✅ Implement 3 backend APIs (reserve, confirm, cancel with locking)
5. ✅ Complete end-to-end testing
6. ✅ Document everything for next phase

**No stopping point.** Continuous deployment until 100% complete.

---

## PHASE 1: SPECIFICATION & PLANNING (THIS DOCUMENT)

### 1.1 Current State Assessment

**What works:**
- ✅ ProductModel has all inventory fields (availableStock, reservedStock, soldStock)
- ✅ UI now displays inventory status (✓ In stock / ⚠️ Low stock / ✗ Out)
- ✅ Supabase PostgreSQL has products table (but missing some columns)
- ✅ Firestore sync service exists (InventorySyncService)
- ✅ Localization is in place (l10n strings)

**What's broken:**
- ❌ Supabase → Firestore sync NOT implemented (no edge function)
- ❌ 7 critical bugs in inventory logic (race conditions, wrong stock shown, etc.)
- ❌ No backend APIs for stock reservation/locking
- ❌ Stock fields conflicting (legacy branchStock vs new branchStockMap)
- ❌ No scheduler for periodic sync

**What needs to be done:**
1. Deploy database schema (add missing columns)
2. Deploy sync function (Edge Function)
3. Setup scheduler (every 5 minutes)
4. Fix all 7 bugs (code changes)
5. Implement 3 backend APIs (stored procedures + Edge Functions)
6. End-to-end testing
7. Create deployment runbook

---

## PHASE 2: DETAILED ATOMIC TASKS (FOR PARALLEL AGENTS)

### AGENT 1: Supabase Migration & Schema Deployment

**Objective:** Deploy database schema, add missing fields, create procedures

**Atomic Steps:**

**Step 1.1:** Verify current Supabase schema
- Read: `supabase/migrations/20260709000001_10_products_inventory_fields.sql`
- Check: Does migration file exist? (should be ready from Agent)
- Verify: All 8 new columns defined in migration
- Acceptance: Migration file is valid SQL, ready to deploy

**Step 1.2:** Deploy migration to Supabase
- Command: `supabase migration up` (or via SQL Editor)
- Wait for: Schema changes applied
- Verify: No errors in migration log
- Acceptance: Migration succeeds, no rollbacks needed

**Step 1.3:** Verify schema deployment
- Run: `supabase/migrations/verify_inventory_schema.sql`
- Check: All 12 verification checks pass
- Verify: 8 columns exist (available_stock, reserved_stock, sold_stock, etc.)
- Verify: 3 stored procedures exist (reserve, confirm, cancel)
- Verify: 10 indexes created
- Acceptance: All 12 checks pass ✓

**Step 1.4:** Create audit table & triggers
- Verify: `inventory_audit_log` table exists
- Verify: Triggers fire on INSERT/UPDATE
- Verify: Audit entries record: action, before_state, after_state, user_id, order_id
- Run test: Insert product → Audit log records it
- Acceptance: Audit logging working end-to-end

**Step 1.5:** Test data integrity
- Insert: Test product with inventory data
- Verify: All 3-layer fields populate correctly
- Update: Change available_stock
- Verify: Audit log records before/after
- Verify: reserved_stock and sold_stock don't change
- Acceptance: Data integrity validated, no constraints violated

**Deliverable:** Database schema deployed, all verification tests passing

---

### AGENT 2: Backend Sync Implementation (Supabase Edge Function)

**Objective:** Sync inventory from PostgreSQL → Firestore every 5 minutes

**Atomic Steps:**

**Step 2.1:** Prepare Edge Function environment
- File exists: `supabase/functions/sync-inventory-to-firestore/index.ts`
- Check dependencies: @supabase/supabase-js, firebase-admin, etc.
- Verify: Function.toml configured correctly
- Setup: `.env` file with SUPABASE_URL, SUPABASE_KEY, FIREBASE_CREDENTIALS
- Acceptance: Environment ready, no missing secrets

**Step 2.2:** Deploy Edge Function locally
- Command: `supabase functions serve sync-inventory-to-firestore`
- Wait: Function starts on local endpoint (http://localhost:54321)
- Verify: No TypeScript compile errors
- Test: curl -X POST http://localhost:54321/functions/v1/sync-inventory-to-firestore
- Acceptance: Function runs locally without errors

**Step 2.3:** Test sync logic (local Supabase + mock Firestore)
- Insert test data: 5 products in Supabase with different stock levels
- Run function: POST request to trigger sync
- Verify: Function fetches all products from PostgreSQL
- Verify: No errors in fetching
- Verify: Function loops through products
- Acceptance: Sync logic works (mock Firestore not needed for this step)

**Step 2.4:** Add Firestore integration
- Setup: Firebase Admin SDK initialization in function
- Test: Can connect to real Firebase project (use service account)
- Verify: Function can read/write to Firestore
- Test: Write test document to /products/test-doc
- Verify: Document appears in Firestore console
- Acceptance: Firebase integration working

**Step 2.5:** End-to-end sync test
- Setup: 5 products in Supabase with inventory
- Setup: Empty /products collection in Firestore
- Run function: POST to sync-inventory-to-firestore
- Wait: Function completes (should be < 10 seconds for 5 products)
- Verify: All 5 products now in Firestore with:
  - availableStock, reservedStock, soldStock fields
  - branchStockMap field
  - updatedAt timestamp
- Verify: No Firestore errors in console
- Acceptance: End-to-end sync working, data correct

**Step 2.6:** Deploy to production
- Command: `supabase functions deploy sync-inventory-to-firestore`
- Wait: Function deployed to Supabase cloud
- Test: Invoke from cloud (not localhost)
- Verify: Firestore updates within 30 seconds
- Acceptance: Production deployment verified

**Step 2.7:** Error handling & logging
- Trigger error: Stop Supabase database connection
- Run function: Should handle gracefully with error message
- Check: Error logged to PostgreSQL sync_logs table
- Trigger partial error: Set one product to invalid state
- Run function: Should skip bad product, continue with others
- Verify: Partial success logged
- Acceptance: Error handling working, no silent failures

**Deliverable:** Edge Function deployed to production, syncing every request, error handling verified

---

### AGENT 3: Scheduler Setup & Testing Infrastructure

**Objective:** Schedule sync to run every 5 minutes, setup testing

**Atomic Steps:**

**Step 3.1:** Create scheduler configuration
- File exists: `cloud-scheduler-setup.sh`
- Review: Script creates Google Cloud Scheduler job
- Verify: Cron expression: `*/5 * * * *` (every 5 minutes)
- Verify: Calls correct Edge Function endpoint
- Verify: Sets correct headers and auth
- Acceptance: Script ready to execute

**Step 3.2:** Deploy scheduler (Option A: Google Cloud Scheduler)
- Prerequisites: gcloud CLI installed, GCP project set
- Command: `bash cloud-scheduler-setup.sh`
- Wait: Job created (should take < 2 minutes)
- Verify: Job appears in Cloud Console
- Verify: Job is enabled (not paused)
- Check: Next execution scheduled within 5 minutes
- Acceptance: Scheduler created, ready to run

**Step 3.3:** Test scheduler execution
- Wait: Until next 5-minute boundary
- Check: Scheduler triggers Edge Function
- Verify: Function log shows execution
- Verify: Firestore updates after scheduler runs
- Change: Product stock in Supabase
- Wait: Next scheduler run (within 5 minutes)
- Verify: Firestore reflects new stock within 5 minutes
- Acceptance: Scheduler working, end-to-end verified

**Step 3.4:** Setup monitoring & alerts
- Check: Supabase Edge Function logs accessible
- Setup: Cloud Logging query for sync errors
- Setup: Alert if sync fails 2x in a row
- Create: CloudWatch dashboard for sync metrics:
  - Success rate (should be > 99%)
  - Avg sync time
  - Last sync timestamp
  - Error count
- Acceptance: Monitoring in place, alerts configured

**Step 3.5:** Create testing framework
- File: `test_sync.py` (provided by Agent)
- Test 1: Manually trigger sync 5 times
- Test 2: Verify all 5 runs succeed
- Test 3: Verify stock changes sync within 30s
- Test 4: Load test with 100 products
- Test 5: Stress test with 500 concurrent stock updates
- Acceptance: All 5 tests pass

**Step 3.6:** Create rollback procedure
- Document: How to pause scheduler if needed
- Document: How to manually re-sync
- Document: How to restore from backup
- Test: Rollback scenario (pause scheduler, verify)
- Acceptance: Rollback tested and documented

**Deliverable:** Scheduler running every 5 minutes, monitoring in place, testing framework ready

---

### AGENT 4: Bug Fixes (7 Critical Issues)

**Objective:** Fix all inventory bugs, ensure code quality

**Atomic Steps:**

**Step 4.1: P0 - Remove Cloud Functions (CRITICAL)**
- File: `lib/services/pos/inventory_service_fixed.dart`
- Action: DELETE this file (violates CLAUDE.md hard rule)
- Verify: No other files import this file
- Verify: All uses replaced with backend API calls
- Test: Rebuild app, no compilation errors
- Acceptance: File deleted, no import errors

**Step 4.2: P0 - Fix Race Condition in Stock Deduction**
- File: `lib/services/order_workflow_engine.dart` (lines 132-190)
- Problem: Direct Firestore writes without locking
- Fix: Route through backend API `/inventory/deduct` (requires locking)
- Implement: Call backend API instead of direct write
- Test: Concurrent orders for same product don't cause negative stock
- Test: Simulate 10 concurrent checkouts for same item
- Verify: Final stock is correct (sum of all deductions)
- Acceptance: Race condition fixed, concurrent test passes

**Step 4.3: P0 - Remove Deprecated Firestore Mutations**
- File: `lib/repositories/inventory_repository.dart` (lines 25-150)
- Methods to remove/replace:
  - `reserveInventory()` → Use `/inventory/reserve` API
  - `commitInventory()` → Use `/inventory/confirm` API
  - `restoreInventory()` → Use `/inventory/cancel` API
- Verify: No direct Firestore writes for inventory
- Test: All inventory mutations go through backend API
- Acceptance: No deprecated methods, all routed through backend

**Step 4.4: P1 - Consolidate Stock Field Definitions**
- File: `lib/models/product_model.dart` (lines 172-173)
- Problem: Both `branchStock` (legacy) and `branchStockMap` (new) exist
- Fix: Remove `branchStock`, standardize on `branchStockMap`
- Update: ProductModel constructor and toMap/fromMap methods
- Migration: Update all code using `branchStock` → `branchStockMap`
- Files affected:
  - `lib/product_card.dart` (line 53)
  - `lib/services/shop_config_service.dart`
  - Any other file referencing branchStock
- Test: Product loads with correct branch inventory
- Test: No reference to legacy `branchStock` remains
- Acceptance: Single source of truth for branch stock

**Step 4.5: P1 - Fix Inventory Alerts (Check availableStock)**
- File: `lib/services/inventory_alert_service.dart` (lines 272-276)
- Problem: Uses `stockQuantity` (total) instead of `availableStock`
- Fix: Check `availableStock` for low-stock alerts
- Rationale: Reserved stock shouldn't trigger reorder alerts
- Test: Product with 50 total but 10 available, 40 reserved
  - Should alert if availableStock < threshold
  - Should NOT alert for reserved stock
- Test: Set threshold to 5, verify alert triggers correctly
- Acceptance: Alerts use correct field, no false positives

**Step 4.6: P1 - Fix Product Card Stock Display**
- File: `lib/product_card.dart` (line 53)
- Problem: Uses legacy `branchStock[branchId]` instead of `availableStock`
- Fix: Change from `branchStock` to `branchStockMap` (or availableStock)
- Verify: Product card shows accurate available stock
- Test: Reserve stock, verify card doesn't show reserved as available
- Acceptance: Card displays correct available inventory

**Step 4.7: P2 - Add Stock Lock in Cart Merge**
- File: `lib/services/cart_sync_service.dart` (lines 103-116)
- Problem: Reads inventory but doesn't lock it
- Fix: Call `/inventory/reserve` API to lock stock during merge
- Implementation:
  - For each product being merged, call reserve API
  - If reserve fails, don't merge that product
  - Show user message: "Item no longer available"
- Test: Merge cart while item is out of stock
- Test: Verify merge only includes available items
- Acceptance: Stock locking prevents overbooking

**Step 4.8: P2 - Fix Cart Freeze Timeout**
- File: `lib/providers/cart_provider.dart` (lines 31-42)
- Problem: Timeout doesn't unfreeze cart
- Fix: Add unfreeze callback on timeout
- Implementation:
  - If checkout hangs > 30s, automatically unfreeze
  - Log timeout event
  - Show user toast: "Checkout timed out, please try again"
- Test: Simulate long checkout (> 30s)
- Verify: Cart unfreezes automatically
- Verify: User can retry checkout
- Acceptance: Timeout handled gracefully

**Deliverable:** All 7 bugs fixed, code compiles, tests pass

---

### AGENT 5: Backend APIs Implementation

**Objective:** Implement 3 backend APIs with atomic transactions & locking

**Atomic Steps:**

**Step 5.1: Implement `/inventory/reserve` API**
- Type: Supabase Edge Function
- Purpose: Lock available stock when user starts checkout
- Input: productId, quantity, orderSessionId
- Logic:
  1. Lock product row with `FOR UPDATE`
  2. Check if availableStock >= quantity
  3. If yes: CREATE reservation record, decrement availableStock, increment reservedStock
  4. If no: Return error (item not available)
  5. Log action in audit table
  6. Return: reservationId, newAvailableStock
- Error handling:
  - Product not found → Return 404
  - Insufficient stock → Return 409 (Conflict)
  - Database locked → Retry with backoff
  - Timeout after 30s → Return 503
- Test cases:
  - Happy path: Reserve 5 items from 10 available
  - Not enough stock: Try reserve 15 from 10 available
  - Concurrent reserves: 2 users try reserve same item
  - Race condition: Stock depletes during operation
- Acceptance: API working, all test cases pass, proper error codes

**Step 5.2: Implement `/inventory/confirm` API**
- Type: Supabase Edge Function
- Purpose: Commit reserved stock to sold after payment
- Input: reservationId, orderId
- Logic:
  1. Look up reservation by ID
  2. Lock product row
  3. Verify reservedStock >= reserved quantity
  4. Move from reservedStock to soldStock
  5. Delete reservation record
  6. Create order-product linkage
  7. Log to audit table
  8. Return: success, finalSoldStock
- Error handling:
  - Reservation not found → Return 404
  - Reservation expired → Return 410 (Gone)
  - Stock mismatch → Return 409 (rollback)
  - Already confirmed → Return 400 (idempotent - return success)
- Test cases:
  - Happy path: Confirm reservation
  - Already confirmed: Try confirm same reservation twice (should be idempotent)
  - Reservation expired: Try confirm after 1 hour
  - Stock change race: Stock modified between reserve and confirm
- Acceptance: API working, idempotent (safe to retry), all tests pass

**Step 5.3: Implement `/inventory/cancel` API**
- Type: Supabase Edge Function
- Purpose: Release reserved stock if checkout fails/cancelled
- Input: reservationId
- Logic:
  1. Look up reservation
  2. Lock product row
  3. Verify reservedStock >= reserved quantity
  4. Decrement reservedStock, increment availableStock
  5. Delete reservation record
  6. Log to audit table
  7. Return: success, restoredAvailableStock
- Error handling:
  - Reservation not found → Return 404 (already cancelled, return success)
  - Stock mismatch → Return 409 (log error, attempt rollback)
  - Already confirmed → Return 400 (can't cancel confirmed orders)
- Test cases:
  - Happy path: Cancel reservation
  - Already cancelled: Try cancel twice (should be idempotent)
  - Partial checkout: User cancels mid-checkout
  - Stock restoration: Verify availableStock increases
- Acceptance: API working, idempotent, all tests pass

**Step 5.4: Update Flutter Cart to Use APIs**
- File: `lib/providers/cart_provider.dart`
- When user taps ADD:
  1. Call `/inventory/reserve`
  2. If success: Add to cart with reservationId
  3. If fails: Show error toast
- When user proceeds to checkout:
  1. Call `/inventory/confirm` for each item
  2. If any fail: Roll back all (call `/inventory/cancel` for each)
  3. If all succeed: Proceed to payment
- When user cancels checkout:
  1. Call `/inventory/cancel` for each reservation
  2. Remove from cart
- Test: Full checkout flow (reserve → confirm)
- Test: Cancel flow (reserve → cancel)
- Acceptance: App integrates with all 3 APIs

**Step 5.5: Test API Idempotency & Atomicity**
- Idempotency test:
  - Call `/inventory/confirm` with same reservationId 5 times
  - All 5 calls should return success (not error)
  - Stock should be same after all 5 calls
- Atomicity test:
  - Simulate 10 concurrent reserves for same item
  - Only first N should succeed (where N = available stock)
  - Rest should fail with 409 (conflict)
  - Final stock should be correct
- Rollback test:
  - Start checkout (reserve)
  - Simulate payment failure (cancel all)
  - Verify stock returns to original amount
- Acceptance: APIs are idempotent, atomic, and correct

**Step 5.6: Add Transaction Logging**
- Every API call logged to database:
  - Timestamp
  - API name (reserve/confirm/cancel)
  - User ID
  - Product ID
  - Quantity
  - Status (success/failure)
  - Error (if failed)
  - Duration (ms)
- Create dashboard query:
  - Success rate per hour
  - API latency percentiles
  - Error rate and types
  - Inventory consistency check
- Test: Run logging for 1 hour, verify data quality
- Acceptance: Comprehensive logging in place

**Deliverable:** 3 production APIs deployed, all idempotent, atomicity verified

---

### AGENT 6: End-to-End Integration Testing

**Objective:** Verify entire system works together

**Atomic Steps:**

**Step 6.1: Single Product Checkout Flow**
- Setup: Add product to shop (200 items in stock)
- User 1: Add to cart (1 item)
  - Verify: `/inventory/reserve` called
  - Verify: Firestore shows availableStock = 199, reservedStock = 1
  - Verify: Product card shows "✓ In stock"
- User 1: Proceed to checkout
  - Verify: `/inventory/confirm` called
  - Verify: Firestore shows availableStock = 199, soldStock = 1, reservedStock = 0
  - Verify: Order created in database
- Verification: 
  - Check Supabase: availableStock = 199, sold_stock = 1, reserved_stock = 0
  - Check Firestore: Same values reflected
  - Check audit log: Both reserve and confirm logged
- Acceptance: Single checkout works end-to-end

**Step 6.2: Concurrent Checkouts (Race Condition Test)**
- Setup: Add product with 10 items in stock
- Scenario: 15 users simultaneously add to cart and checkout
- Expected: Only 10 succeed, 5 fail with 409 (conflict)
- Implementation:
  - Script: Parallel curl requests for `/inventory/reserve`
  - Each: reserve 1 item
  - Wait: All complete
- Verification:
  - Count successes: Should be exactly 10
  - Count failures: Should be exactly 5
  - Check stock: availableStock = 0, reservedStock = 10
  - Try 11th reserve: Gets 409 immediately
- Acceptance: No overbooking, race conditions handled

**Step 6.3: Reservation Timeout**
- Setup: Reserve item, don't confirm for 25 minutes
- Test: Reservation expires (timeout = 30 min)
- After expiry:
  - Try confirm: Should fail with 410 (Gone)
  - Stock should auto-restore (trigger or cron)
  - Verify: availableStock back to original amount
- Verification:
  - Check availableStock increased
  - Check reservedStock decreased
  - Check audit log shows auto-release
- Acceptance: Timeout handling works

**Step 6.4: Checkout Cancellation**
- Setup: User reserves 5 items
- Verify: availableStock = 95, reservedStock = 5
- User cancels checkout:
  - Call `/inventory/cancel`
  - Verify: availableStock = 100, reservedStock = 0
  - Cart cleared
- Verification:
  - No orphaned reservations
  - Stock fully restored
  - Audit log shows cancellation
- Acceptance: Cancellation works cleanly

**Step 6.5: Payment Failure Scenario**
- Setup: User reserves and confirms order (moves to soldStock)
- Scenario: Payment fails after confirmation
- Implementation:
  - Manually call `/inventory/cancel` (even though already sold)
  - Should fail with 400 (can't cancel sold inventory)
  - System handles payment failure with separate refund process
- Alternative flow:
  - Create `/inventory/refund` API (for post-payment cancellations)
  - Call it on payment failure
  - Moves from soldStock back to availableStock
- Test: Both scenarios
- Acceptance: Payment failure handled gracefully

**Step 6.6: Sync Verification (PostgreSQL ↔ Firestore)**
- Setup: Products in Supabase with inventory
- Action: Update stock in Supabase
- Timestamp: Record update time
- Wait: 5 minutes maximum
- Verify: Firestore reflects new stock within 5 minutes
- Test 5 updates:
  - availableStock: 100 → 95
  - reservedStock: 5 → 10
  - soldStock: 45 → 50
  - Last all 5 within 5 minutes
- Verification:
  - Check sync_logs table for success
  - Check Firestore updatedAt timestamp
  - Verify sync < 5 minutes
- Acceptance: Sync working, within SLA

**Step 6.7: Multi-Branch Inventory**
- Setup: Product with different stock at different branches
  - Branch A: 50 available
  - Branch B: 20 available
  - Branch C: 0 available
- Test: User at Branch A
  - Product shows "✓ In stock" (50 available locally)
  - Can reserve
  - Verify: Takes from Branch A stock
- Test: User at Branch C
  - Product shows "✗ Out of stock" (0 available locally)
  - Can't reserve
  - Verify: Error message
- Verification:
  - Each branch stock managed independently
  - UI shows correct branch inventory
  - No cross-branch stealing
- Acceptance: Multi-branch working correctly

**Step 6.8: System Consistency Check**
- Run query: Sum all inventory levels
  - total = availableStock + reservedStock + soldStock
  - total should equal original stock (minus damaged/loss)
- Run query: Check no negative values anywhere
- Run query: Verify audit log covers all changes
- Manual check: Pick 5 random products
  - Calculate manually
  - Compare to database
  - Verify match
- Acceptance: System consistent, no data corruption

**Deliverable:** All integration tests passing, system verified end-to-end

---

### AGENT 7: Documentation & Deployment Runbook

**Objective:** Create complete deployment guide for next team

**Atomic Steps:**

**Step 7.1: Create Deployment Checklist**
- Document: Pre-deployment verification
  - [ ] All migrations tested locally
  - [ ] All Edge Functions tested
  - [ ] All tests passing
  - [ ] Code reviewed
  - [ ] Security check passed
  - [ ] Performance benchmarked
- Document: Deployment steps
  - [ ] Backup database
  - [ ] Deploy migration
  - [ ] Deploy Edge Functions
  - [ ] Deploy scheduler
  - [ ] Update Flutter app
  - [ ] Update backend APIs
  - [ ] Run verification script
  - [ ] Monitor logs for 1 hour
- Acceptance: Checklist comprehensive, step-by-step

**Step 7.2: Create Rollback Guide**
- Document: If anything fails
- Rollback database: Restore from backup
- Rollback Edge Function: Deploy previous version
- Rollback Flutter: Revert to previous release
- Rollback scheduler: Disable job, verify
- Communication: Alert all stakeholders
- Post-rollback: Root cause analysis
- Acceptance: Rollback procedure documented, tested

**Step 7.3: Create Operations Guide**
- Monitoring:
  - How to check sync status
  - How to verify inventory consistency
  - How to set up alerts
- Troubleshooting:
  - Sync not running (check scheduler)
  - Stock mismatch (run consistency check)
  - API errors (check logs)
  - Timeout issues (increase timeout)
- Maintenance:
  - Weekly: Verify audit log
  - Monthly: Check inventory consistency
  - Quarterly: Archive old logs
- Acceptance: Operations team can handle system

**Step 7.4: Create Performance Benchmarks**
- Metrics:
  - API latency (p50, p95, p99)
  - Sync duration (all products)
  - Success rate (should be 99%+)
  - Error rate (should be < 1%)
- Baselines (from testing):
  - Reserve: < 200ms
  - Confirm: < 200ms
  - Cancel: < 200ms
  - Sync 1000 products: < 10s
- Acceptance: Baselines documented, monitoring set up

**Step 7.5: Create API Documentation**
- For each API (/reserve, /confirm, /cancel):
  - Endpoint & HTTP method
  - Request format (JSON)
  - Response format (JSON)
  - Error codes & meanings
  - Example curl commands
  - Example code (Node.js, Python)
  - Retry logic
  - Idempotency guarantees
- Acceptance: Complete API reference

**Step 7.6: Create Architecture Diagram**
- Show:
  - Data flow: Supabase → Sync Function → Firestore
  - API flow: Flutter → Backend APIs → Database
  - Timing: Every 5 minutes for sync, <200ms for APIs
- Include:
  - All services (Supabase, Firebase, Edge Functions)
  - All tables (products, reservations, audit_logs)
  - All APIs (/reserve, /confirm, /cancel)
  - All flows (checkout, cancellation, sync)
- Acceptance: Diagram clear, comprehensive

**Step 7.7: Create Testing Guide**
- For QA team:
  - How to test happy path
  - How to test error cases
  - How to test concurrency
  - How to test timeout
  - How to verify consistency
- Automated tests:
  - Unit tests for each API
  - Integration tests for checkout flow
  - Load tests for concurrency
  - Regression tests for each bug fix
- Acceptance: Complete testing guide

**Step 7.8: Create Deployment Summary**
- One-page summary:
  - What was built (all 7 agents' work)
  - Why it was needed (fix inventory issues)
  - How it works (data flow diagram)
  - How to deploy (checklist)
  - How to monitor (metrics)
  - How to troubleshoot (runbook)
- Audience: Engineers, product, ops
- Acceptance: Summary clear, actionable

**Deliverable:** Complete documentation suite, deployment ready

---

## PHASE 3: EXECUTION (PARALLEL AGENTS)

All 7 agents work simultaneously, each completing their atomic steps:

```
┌─────────────────────────────────────────────────────┐
│  AGENT 1: Supabase Migration         [████████░░] │
│  AGENT 2: Backend Sync (Edge Func)   [██████░░░░] │
│  AGENT 3: Scheduler & Testing        [████░░░░░░] │
│  AGENT 4: Bug Fixes (7 issues)       [███████░░░] │
│  AGENT 5: Backend APIs               [█████░░░░░] │
│  AGENT 6: Integration Testing        [██░░░░░░░░] │
│  AGENT 7: Documentation              [░░░░░░░░░░] │
└─────────────────────────────────────────────────────┘
```

No waiting for each other. All work in parallel until 100% complete.

---

## PHASE 4: FINAL VERIFICATION

### 4.1 System Health Check
- [ ] All 7 agents completed their tasks
- [ ] Zero compilation errors
- [ ] All tests passing (unit, integration, load)
- [ ] All bugs fixed and verified
- [ ] Performance benchmarks met
- [ ] Documentation complete
- [ ] Deployment checklist ready

### 4.2 Final Integration Test
- [ ] Single checkout: Works end-to-end
- [ ] Concurrent checkouts: No overbooking
- [ ] Cancellation: Stock returns correctly
- [ ] Sync: Data consistent within 5 minutes
- [ ] Timeout: Handled gracefully
- [ ] Multi-branch: Stock tracked independently
- [ ] Audit: All actions logged

### 4.3 Production Readiness
- [ ] Code reviewed and approved
- [ ] Security audit passed
- [ ] Performance validated
- [ ] Rollback procedure tested
- [ ] Monitoring set up
- [ ] Alerts configured
- [ ] Team trained

---

## PHASE 5: COMPLETION DELIVERABLES

### 5.1 Code Deliverables
- ✅ Database migration (8 columns + 3 procedures)
- ✅ Edge Function (sync every 5 min)
- ✅ 3 Backend APIs (reserve/confirm/cancel)
- ✅ Flutter UI (shows inventory, uses APIs)
- ✅ All 7 bugs fixed
- ✅ Comprehensive test suite

### 5.2 Documentation Deliverables
- ✅ Deployment runbook (step-by-step)
- ✅ Rollback guide (emergency procedures)
- ✅ Operations guide (monitoring, troubleshooting)
- ✅ API documentation (complete reference)
- ✅ Architecture diagram
- ✅ Testing guide
- ✅ Performance benchmarks
- ✅ Summary for next phase

### 5.3 Process Deliverables
- ✅ Pre-deployment checklist
- ✅ Deployment command sequence
- ✅ Monitoring dashboard
- ✅ Alert rules configured
- ✅ Incident response playbook

---

## SUCCESS CRITERIA

The implementation is complete when:

1. **Functionality:** All features working (reserve, confirm, cancel, sync)
2. **Correctness:** No overbooking, race conditions, or data corruption
3. **Performance:** All APIs < 200ms, sync < 10s for 1000 products
4. **Reliability:** > 99% success rate, proper error handling
5. **Testing:** All tests passing, 100% coverage of critical paths
6. **Documentation:** Complete runbooks, team can operate system
7. **Deployment:** Ready to deploy to production immediately

---

## TIMELINE

**Total Duration:** 1 continuous session (all agents in parallel)

- Phase 1 (Spec): ✅ COMPLETE (this document)
- Phase 2 (Planning): ✅ COMPLETE (7 agents defined)
- Phase 3 (Execution): ▶️ STARTING NOW
- Phase 4 (Verification): ~1-2 hours after Phase 3
- Phase 5 (Deliverables): ~30 min after Phase 4

**Est. Total Time:** 6-8 hours continuous work (all agents parallel)

---

## NEXT STEP

**Ready to launch all 7 agents in parallel?**

Confirm to proceed → Spawn 7 agents → Continuous deployment until 100% complete → Final summary spec for next phase.

GO/NO-GO: **GO** 🚀

---

*This spec is the foundation. Once approved, all 7 agents begin work simultaneously with atomic step verification at each stage. No stopping point until everything is done and production-ready.*
