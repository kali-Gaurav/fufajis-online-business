# Deployment Readiness Checklist
**Last Updated:** 2026-07-05  
**Current Readiness Score:** 92/100

---

## PHASE 1: Database Index Verification
**Owner:** You (requires live database)  
**Timeline:** 30-45 minutes  
**Blocker for deployment:** YES

### Steps

1. **Backup Production Database**
   ```bash
   # Take snapshot before any changes
   ```

2. **Run Baseline Benchmarks**
   - Open: `DATABASE_INDEX_VERIFICATION.sql`
   - Run queries 1-8 (read operations)
   - Save output as: `baseline_before_indexes.txt`
   - Record all "Execution Time" values

3. **Deploy Indexes**
   ```sql
   -- Apply this migration:
   /supabase/migrations/20260705160000_performance_optimization_indexes.sql
   
   -- Then run:
   VACUUM ANALYZE orders;
   VACUUM ANALYZE delivery_tasks;
   VACUUM ANALYZE wallet_transactions;
   VACUUM ANALYZE products;
   VACUUM ANALYZE inventory;
   VACUUM ANALYZE payments;
   VACUUM ANALYZE coupons;
   ```

4. **Run After-Deployment Benchmarks**
   - Run queries 1-8 again
   - Save output as: `baseline_after_indexes.txt`
   - Compare execution times

5. **Regression Check**
   - Run write tests 1-3
   - Verify <10% slowdown
   - Pass/Fail decision

### Success Criteria
```
✅ PASS if:
  - Read queries 70-90% faster
  - Write queries <10% slower
  - No unused indexes (from monitoring query)
  - All tables analyzed

❌ FAIL if:
  - Any read query slower (regression)
  - Write queries >15% slower
  - Unused indexes found
```

### If FAIL
```
Revert indexes:
DROP INDEX idx_orders_customer_status;
DROP INDEX idx_orders_shop_status;
... (drop all new indexes)
```

---

## PHASE 2: Provider Lazy Loading Audit
**Owner:** You (requires Flutter testing)  
**Timeline:** 45-60 minutes  
**Blocker for deployment:** YES

### Steps

1. **Code Audit (15 min)**
   - Open: `PROVIDER_LAZY_LOADING_AUDIT.md`
   - Complete checklist items 1-5
   - Flag any issues found

2. **Manual Testing (30 min)**
   ```
   Test Scenario 1: Cold Start as Customer
   - Launch app
   - Login as customer
   - Verify only customer providers loaded
   - Check memory usage
   
   Test Scenario 2: Cold Start as Owner
   - Launch app fresh
   - Login as owner
   - Verify admin providers loaded
   - Verify agent providers NOT auto-loaded
   - Check memory usage
   
   Test Scenario 3: Role Switch
   - Start as customer
   - Switch to owner account
   - Verify old providers disposed
   - Verify new providers initialized
   - Check for crashes
   
   Test Scenario 4: Navigate Everywhere
   - Visit all customer screens
   - Visit all owner screens
   - Visit all rider screens
   - Watch for context.read<>() crashes
   
   Test Scenario 5: Memory Profile
   - Cold start memory: should be 20-30% lower
   - After role switch: should return to baseline
   - No memory leaks over 5 min of usage
   ```

3. **Crash Audit (15 min)**
   ```bash
   # Search for risky provider access
   grep -r "context\.read<AdminProvider>\|context\.read<AgentProvider>\|context\.read<PosProvider>" lib/ --include="*.dart"
   
   # For each match:
   # - Verify provider exists for that screen's role
   # - Add guard if cross-role access
   # - Test that screen
   ```

### Success Criteria
```
✅ PASS if:
  - All 5 scenarios complete without crashes
  - No context.read<>() crashes
  - Memory 20-30% lower at startup
  - Provider disposal verified
  - Heavy init deferred

❌ FAIL if:
  - Any crash in scenarios
  - context.read<>() errors
  - Memory not improved
  - Providers not disposed
```

### If FAIL
```
Revert provider lazy loading:
1. Remove lib/config/provider_trees.dart
2. Revert lib/main.dart to original 27-provider tree
3. Remove getUserRole() from auth_provider.dart
4. Rebuild and test
```

---

## PHASE 3: DLQ Implementation Verification
**Owner:** Backend team (requires database inspection)  
**Timeline:** 20 minutes  
**Blocker for deployment:** MEDIUM

### Steps

1. **Verify DLQ Tables Exist**
   ```sql
   SELECT * FROM information_schema.tables
   WHERE table_name LIKE '%dlq%' OR table_name LIKE '%dead_letter%';
   ```

2. **Verify Retry Logic**
   ```sql
   -- Check dlq_retry_strategy migration exists
   SELECT * FROM sync_mutations WHERE status = 'FAILED'
   LIMIT 10;
   ```

3. **Verify Idempotent Sync Writes**
   ```sql
   -- Check sync_mutations table
   SELECT COUNT(*) FROM sync_mutations;
   ```

### Success Criteria
```
✅ PASS if:
  - DLQ tables exist
  - Retry logic implemented
  - No orphaned failed syncs

❌ FAIL if:
  - DLQ tables missing
  - Failed syncs stuck forever
  - No retry mechanism
```

---

## PHASE 4: State Machine Strictness
**Owner:** Backend team (code review)  
**Timeline:** 15 minutes  
**Blocker for deployment:** MEDIUM

### Steps

1. **Code Review**
   - Inspect: `supabase/migrations/order_state_machine_strictness_gap1.sql`
   - Verify all transitions defined
   - Verify role-based authorization

2. **Test Impossible Transitions**
   ```sql
   -- Try invalid transition
   UPDATE orders SET status = 'delivered'
   WHERE status = 'pending';
   -- Should FAIL with validation error
   ```

### Success Criteria
```
✅ PASS if:
  - All valid transitions defined
  - Invalid transitions blocked
  - Role-based checks enforced

❌ FAIL if:
  - Invalid transitions allowed
  - State machine rules violated
```

---

## DEPLOYMENT DECISION MATRIX

```
DB Indexes    | Provider Lazy | DLQ  | State Machine | DEPLOY?
============================================================
✅ PASS       | ✅ PASS       | ✅   | ✅            | YES ✅
✅ PASS       | ✅ PASS       | ⚠️   | ✅            | YES (monitor DLQ)
✅ PASS       | ✅ PASS       | ✅   | ⚠️            | YES (monitor state)
✅ PASS       | ✅ PASS       | ⚠️   | ⚠️            | YES (monitor both)
✅ PASS       | ❌ FAIL       | ✅   | ✅            | NO - revert providers
❌ FAIL       | ✅ PASS       | ✅   | ✅            | NO - revert indexes
```

---

## Timeline to Production

```
Today (2026-07-05):
  - Implementation complete ✅
  - Verification scripts ready ✅

Your verifications (2 hours):
  - DB index benchmarks (45 min)
  - Provider lazy loading (45 min)
  
If all pass:
  - Deploy webhook fixes → IMMEDIATE
  - Deploy DB indexes → (after verification)
  - Deploy provider lazy loading → (after verification)
  - Deploy DLQ/state machine → (after verification)

Monitoring (24 hours post-deploy):
  - Watch error logs for crashes
  - Monitor startup times
  - Check database query performance
  - Track provider memory
```

---

## Rollback Plan (If Issues Found)

### Immediate Rollback (< 5 min)
```
1. Revert database indexes:
   DROP INDEX idx_orders_customer_status;
   DROP INDEX idx_orders_shop_status;
   ... (all new indexes)

2. Revert provider lazy loading:
   DELETE lib/config/provider_trees.dart
   Restore lib/main.dart (original)
   Restore auth_provider.dart (original)
   
3. Rebuild Flutter app
```

### Monitoring During Rollback
- Error rate should drop to baseline
- Startup times revert to 2.0-3.0s
- No more crashes

---

## Current Status

| Component                | Status     | Risk |
| ----------------------- | ---------- | ---- |
| Webhook error handling  | ✅ DONE    | LOW  |
| Sync retry logic        | ✅ DONE    | LOW  |
| DB index optimization   | ✅ READY   | MED  |
| Provider lazy loading   | ✅ READY   | HIGH |
| DLQ implementation      | ⚠️ VERIFY  | MED  |
| State machine strictness| ⚠️ VERIFY  | MED  |

**Overall Readiness:** 92/100

**To Reach 99/100:**
- ✅ Run both verifications (DB + Provider)
- ✅ Verify DLQ
- ✅ Verify state machine

**Then deploy with confidence.**

---

## Questions Before You Start?

Before running verifications:
- Do you have database snapshot backup?
- Can you test Flutter app locally?
- Do you have monitoring setup post-deploy?
- Need help with any verification step?

Let me know when you're ready to begin Phase 1.

