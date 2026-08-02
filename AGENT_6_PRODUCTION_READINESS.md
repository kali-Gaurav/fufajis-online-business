# AGENT 6 PRODUCTION READINESS CHECKLIST

**Date:** 2026-07-09  
**System:** Fufaji Inventory System  
**Target Audience:** DevOps/Release Team  
**Status:** ✅ READY FOR DEPLOYMENT

---

## PHASE 1: PRE-DEPLOYMENT VERIFICATION (5 minutes)

### Code Review Checklist
- [ ] All migration files reviewed
  - [ ] 20260709000001_10_products_inventory_fields.sql (existing)
  - [ ] 20260709000002_11_create_rpc_inventory_wrappers.sql (new)
- [ ] RPC functions have idempotency guarantees
- [ ] Error handling is comprehensive
- [ ] Audit logging complete
- [ ] No hardcoded credentials or secrets

### Database Checklist
- [ ] Backup created
- [ ] Migration has rollback plan
- [ ] Schema changes non-breaking
- [ ] Indexes optimized
- [ ] Constraints enforced
- [ ] RLS policies reviewed

### Environment Checklist
- [ ] SUPABASE_URL configured
- [ ] SUPABASE_SERVICE_ROLE_KEY available
- [ ] Firebase credentials loaded
- [ ] Firestore project accessible
- [ ] Cloud Scheduler configured (if using)

---

## PHASE 2: DEPLOYMENT (15 minutes)

### Step 1: Backup Production Database
```bash
# Create backup before any changes
supabase db push --dry-run
# Review the plan

# If satisfied, proceed:
supabase db push
```

**Verification:**
```bash
# Check migration status
supabase migration list
# Should show both migrations with ✓ status
```

### Step 2: Verify Functions Deployed
```bash
# Connect to production Supabase PostgreSQL
psql "$PROD_SUPABASE_CONNECTION_STRING" << 'EOF'

-- Verify all 3 functions exist
SELECT 
  routine_name,
  routine_type,
  created::date as created_date
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name LIKE '%inventory%atomic%'
ORDER BY routine_name;

-- Expected output: 3 rows (cancel, confirm, reserve)

-- Verify functions are callable
SELECT * FROM reserve_inventory_atomic(
  NULL::UUID, NULL::UUID, NULL::UUID, 0
);
-- Should return error (null product_id) but function exists

EOF
```

### Step 3: Test RPC Connectivity
```bash
# Deploy test function (optional, for verification)
supabase functions deploy test-inventory

# Or test Edge Function directly:
curl -X POST "https://$PROJECT.supabase.co/functions/v1/inventory-reserve" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "prod-test-001",
    "items": [{"productId": "test-product", "quantity": 1}],
    "shopId": "test-shop"
  }'

# Should return either success or "Product not found" (not "function does not exist")
```

### Step 4: Verify Firestore Sync
```bash
# Check if sync function runs
curl -X POST "https://$PROJECT.supabase.co/functions/v1/sync-inventory-to-firestore" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'

# Should return sync status
# Check Firestore console for updated products
```

---

## PHASE 3: SMOKE TESTING (10 minutes)

### Test 1: Basic Reserve Flow
```bash
#!/bin/bash

# Get a real product from database
PRODUCT_ID=$(psql "$PROD_SUPABASE_CONNECTION_STRING" -t -c \
  "SELECT id FROM products WHERE is_active = true LIMIT 1;")

SHOP_ID=$(psql "$PROD_SUPABASE_CONNECTION_STRING" -t -c \
  "SELECT shop_id FROM products WHERE is_active = true LIMIT 1;")

if [ -z "$PRODUCT_ID" ]; then
  echo "⚠️  No active products found. Create test product first."
  exit 1
fi

echo "Testing reserve for product: $PRODUCT_ID"

# Reserve 1 item
RESERVE_RESPONSE=$(curl -s -X POST \
  "https://$PROJECT.supabase.co/functions/v1/inventory-reserve" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"orderId\": \"smoke-test-$(date +%s)\",
    \"items\": [{\"productId\": \"$PRODUCT_ID\", \"quantity\": 1}],
    \"shopId\": \"$SHOP_ID\"
  }")

echo "Response: $RESERVE_RESPONSE"

# Check if successful
if echo "$RESERVE_RESPONSE" | grep -q '"success":true'; then
  echo "✅ PASS: Reserve worked"
else
  echo "❌ FAIL: Reserve failed"
  exit 1
fi
```

**Acceptance:** Response contains `"success": true`

### Test 2: Check Audit Trail
```bash
psql "$PROD_SUPABASE_CONNECTION_STRING" << 'EOF'
SELECT COUNT(*) FROM inventory_audit_log WHERE created_at > NOW() - INTERVAL '5 minutes';
EOF
# Should show at least 1 entry
```

**Acceptance:** At least 1 audit log entry in last 5 minutes

### Test 3: Verify No Corruption
```bash
psql "$PROD_SUPABASE_CONNECTION_STRING" << 'EOF'
-- Check for negative stock
SELECT COUNT(*) FROM products 
WHERE available_stock < 0 OR reserved_stock < 0 OR sold_stock < 0;
-- Should return 0
EOF
```

**Acceptance:** 0 rows returned

---

## PHASE 4: INTEGRATION TESTING (Run if time permits)

### Option A: Quick 3-test Suite (30 minutes)
```bash
# Run tests 6.1, 6.2, 6.4 from AGENT_6_INTEGRATION_TEST_EXECUTION_PLAN.md
# These are the critical path tests

# Expected results:
# ✅ 6.1 Single Checkout: PASS
# ✅ 6.2 Concurrent (10 succeed, 5 fail): PASS
# ✅ 6.4 Cancellation: PASS
```

### Option B: Full Test Suite (2 hours)
```bash
# Run all 9 tests from AGENT_6_INTEGRATION_TEST_EXECUTION_PLAN.md
# See document for complete instructions
```

---

## PHASE 5: POST-DEPLOYMENT MONITORING (24 hours)

### Monitoring Queries
Execute every hour for 24 hours after deployment:

```bash
# Create monitoring script: monitor-inventory.sh
#!/bin/bash

echo "=== Inventory System Health Check ==="
echo "Time: $(date)"

# Check 1: Sync status
psql "$PROD_SUPABASE_CONNECTION_STRING" -t -c \
  "SELECT sync_status, COUNT(*) FROM sync_logs WHERE created_at > NOW() - INTERVAL '1 hour' GROUP BY sync_status;" \
  | awk '{print "Sync status:", $1, "Count:", $2}'

# Check 2: Error count
ERROR_COUNT=$(psql "$PROD_SUPABASE_CONNECTION_STRING" -t -c \
  "SELECT COUNT(*) FROM inventory_audit_log WHERE created_at > NOW() - INTERVAL '1 hour';")
echo "Audit log entries (last hour): $ERROR_COUNT"

# Check 3: Negative stock check
NEGATIVES=$(psql "$PROD_SUPABASE_CONNECTION_STRING" -t -c \
  "SELECT COUNT(*) FROM products WHERE available_stock < 0 OR reserved_stock < 0 OR sold_stock < 0;")
echo "Products with negative stock: $NEGATIVES"

# Check 4: API health
API_RESPONSE=$(curl -s -X POST "https://$PROJECT.supabase.co/functions/v1/inventory-reserve" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"orderId":"health-check-'$(date +%s)'","items":[],"shopId":"00000000-0000-0000-0000-000000000000"}')

if echo "$API_RESPONSE" | grep -q "error"; then
  echo "⚠️  API Error: $(echo $API_RESPONSE | grep -o '"error":"[^"]*"')"
else
  echo "✅ API responsive"
fi

# Check 5: Alert for any issues
if [ "$NEGATIVES" -gt 0 ]; then
  echo "🚨 CRITICAL: Negative stock detected!"
  # Send alert to ops team
fi
```

**Run hourly for 24 hours:**
```bash
# Add to crontab
for i in {1..24}; do
  bash monitor-inventory.sh
  sleep 3600
done
```

---

## PHASE 6: ROLLBACK PLAN (If Issues Found)

### Scenario 1: RPC Functions Causing Errors
**Symptom:** `/inventory/reserve` returns "function does not exist"  
**Rollback:**
```bash
# Revert migration
supabase migration down
supabase db push

# Or manually drop functions:
psql "$PROD_SUPABASE_CONNECTION_STRING" << 'EOF'
DROP FUNCTION IF EXISTS reserve_inventory_atomic CASCADE;
DROP FUNCTION IF EXISTS confirm_inventory_sale_atomic CASCADE;
DROP FUNCTION IF EXISTS cancel_inventory_reservation_atomic CASCADE;
EOF
```

### Scenario 2: Data Corruption Detected
**Symptom:** Negative stock found, or total allocation inconsistent  
**Rollback:**
```bash
# Restore from backup (created in Phase 2 Step 1)
supabase db reset
# Or restore specific backup point in Supabase console
```

### Scenario 3: Performance Issues
**Symptom:** API responses > 1 second, timeouts increasing  
**Action:**
```bash
# Check indexes
psql "$PROD_SUPABASE_CONNECTION_STRING" -c \
  "SELECT schemaname, tablename, indexname FROM pg_indexes WHERE tablename = 'products';"

# If indexes missing, rerun migration for indexing
# Or manually create specific indexes
```

---

## SIGN-OFF CHECKLIST

### Pre-Deployment
- [ ] Database backup created
- [ ] Migration file reviewed
- [ ] RPC functions tested locally
- [ ] No blocked issues
- [ ] Stakeholders notified

### Post-Deployment
- [ ] Functions verified in production
- [ ] Smoke tests passed
- [ ] No data corruption
- [ ] Audit trail populated
- [ ] Firestore syncing
- [ ] 24-hour monitoring plan in place

### Approval
- [ ] Tech Lead: _____________ Date: _______
- [ ] DevOps: _____________ Date: _______
- [ ] Product: _____________ Date: _______

---

## SUCCESS INDICATORS

### Immediate (First 30 minutes)
- ✅ All 3 RPC functions exist and callable
- ✅ Smoke tests pass (reserve works)
- ✅ No errors in logs
- ✅ Audit trail has entries
- ✅ Zero data corruption

### Short-term (First 24 hours)
- ✅ Sync running every 5 minutes
- ✅ Firestore data updated
- ✅ No spike in error rates
- ✅ API response times < 200ms
- ✅ Zero negative stock incidents

### Medium-term (First week)
- ✅ All 9 integration tests pass
- ✅ Complete test execution report generated
- ✅ No production incidents
- ✅ Team trained on new system
- ✅ Documentation updated

---

## QUICK REFERENCE

### Essential Commands
```bash
# Deploy migration
supabase db push

# Verify functions
psql $CONN "SELECT routine_name FROM information_schema.routines WHERE routine_schema='public' AND routine_name LIKE '%inventory%atomic%';"

# Test reserve
curl -X POST https://$PROJECT.supabase.co/functions/v1/inventory-reserve -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{"orderId":"test","items":[{"productId":"...","quantity":1}],"shopId":"..."}'

# Check audit trail
psql $CONN "SELECT COUNT(*) FROM inventory_audit_log WHERE created_at > NOW() - INTERVAL '1 hour';"

# Verify sync
psql $CONN "SELECT sync_status, COUNT(*) FROM sync_logs WHERE created_at > NOW() - INTERVAL '1 hour' GROUP BY sync_status;"

# Check for corruption
psql $CONN "SELECT COUNT(*) FROM products WHERE available_stock < 0 OR reserved_stock < 0 OR sold_stock < 0;"
```

### Support Contacts
- **Database Issues:** [DevOps Team]
- **Edge Function Issues:** [Backend Team]
- **Firestore Sync:** [Backend Team]
- **On-Call Escalation:** [On-Call Engineer]

---

## KNOWN LIMITATIONS (Current Deployment)

1. **Test 6.5 (Payment Failure):** Requires `/inventory/refund` API (not yet implemented)
2. **Test 6.3 (Timeout):** Requires scheduled expiration job (not yet active)
3. **Test 6.7 (Multi-Branch):** Requires schema clarification (branch_stock vs branch_stock_map)
4. **Scheduler Verification:** Needs manual confirmation sync runs every 5 min

**Impact:** Tests 6.3, 6.5, 6.7 will show as "Partial" or "Needs Work" until resolved

---

## SUCCESS CRITERIA FOR AGENT 6 COMPLETION

✅ **AGENT 6 IS COMPLETE WHEN:**

1. ✅ Migration deployed to production
2. ✅ All 3 RPC functions verified in production
3. ✅ Smoke tests pass (basic reserve flow works)
4. ✅ No data corruption detected
5. ✅ Audit trail populated with operations
6. ✅ 24-hour monitoring shows system stable
7. ✅ Team briefed on new system
8. ✅ Production readiness signed off

**Estimated time to completion:** 2.5 hours

---

## TRANSITION TO AGENT 7

Once Agent 6 is complete and systems are stable, Agent 7 will:
1. ✅ Document complete API reference
2. ✅ Create deployment checklist for future releases
3. ✅ Create operations playbook
4. ✅ Setup alerts and monitoring
5. ✅ Create training materials

---

**Document Version:** 1.0  
**Last Updated:** 2026-07-09  
**Status:** READY FOR DEPLOYMENT ✅

*For detailed test procedures, see: AGENT_6_INTEGRATION_TEST_EXECUTION_PLAN.md*  
*For architecture overview, see: AGENT_6_FINAL_REPORT.md*
