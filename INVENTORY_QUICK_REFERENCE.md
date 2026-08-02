# Inventory System - Quick Reference Card

## System Overview
Three-layer inventory model with atomic operations and row-level locking.

```
FLOW:
  Checkout       → available -= qty, reserved += qty
  Payment OK     → reserved -= qty, sold += qty
  Payment FAIL   → reserved -= qty, available += qty
```

---

## Files & Locations

| File | Purpose | Location |
|------|---------|----------|
| **Migration** | Schema changes, tables, procedures | `supabase/migrations/20260709000001_10_products_inventory_fields.sql` |
| **Deployment Guide** | Step-by-step deployment | `SUPABASE_INVENTORY_MIGRATION_GUIDE.md` |
| **API Reference** | Integration examples & docs | `INVENTORY_API_REFERENCE.md` |
| **Verification Script** | Post-deployment checks | `supabase/migrations/verify_inventory_schema.sql` |
| **Summary** | This overview | `INVENTORY_MIGRATION_SUMMARY.txt` |

---

## Database Procedures (The 3 Main APIs)

### 1. Reserve Stock (At Checkout)
```sql
SELECT * FROM reserve_product_stock(
  p_product_id := product_id,
  p_shop_id := shop_id,
  p_quantity := 5,
  p_order_id := order_id,
  p_user_id := user_id
);
```
**Result:** `success, error_message, available_stock, reserved_stock`

### 2. Confirm Sale (After Payment)
```sql
SELECT * FROM confirm_product_sale(
  p_product_id := product_id,
  p_shop_id := shop_id,
  p_quantity := 5,
  p_order_id := order_id,
  p_user_id := payment_id
);
```
**Result:** `success, error_message, reserved_stock, sold_stock`

### 3. Cancel Reservation (On Order Cancel)
```sql
SELECT * FROM cancel_product_reservation(
  p_product_id := product_id,
  p_shop_id := shop_id,
  p_quantity := 5,
  p_order_id := order_id
);
```
**Result:** `success, error_message, available_stock, reserved_stock`

---

## Key Columns Added to Products Table

| Column | Type | Default | Purpose |
|--------|------|---------|---------|
| `available_stock` | INT | 0 | Can be ordered |
| `reserved_stock` | INT | 0 | Checkout pending payment |
| `sold_stock` | INT | 0 | Payment confirmed |
| `minimum_stock` | INT | 10 | Reorder level |
| `branch_stock` | JSONB | {} | Multi-branch tracking |
| `sku` | VARCHAR | NULL | Product SKU |
| `last_stock_check` | TIMESTAMP | NULL | Audit timestamp |

---

## Query Cheat Sheet

### Check Current Stock
```sql
SELECT available_stock, reserved_stock, sold_stock
FROM products
WHERE id = product_id AND shop_id = shop_id;
```

### Get Low Stock Alerts
```sql
SELECT * FROM v_inventory_consistency
WHERE shop_id = shop_id AND stock_status = 'LOW_STOCK';
```

### View Mutation History
```sql
SELECT mutation_type, quantity_change, triggered_by, created_at
FROM inventory_audit_log
WHERE product_id = product_id
ORDER BY created_at DESC
LIMIT 50;
```

### Verify Consistency
```sql
SELECT * FROM verify_inventory_consistency()
WHERE status != 'OK';
-- Should return empty if all data valid
```

---

## Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "Insufficient available stock" | Not enough to reserve | Show "Out of Stock" to customer |
| "Insufficient reserved stock" | Race condition or bug | Check audit log for anomalies |
| "Product not found" | Bad product_id or shop_id | Verify IDs before calling |
| Timeout (>5s) | High concurrency/lock wait | Implement retry with backoff |

---

## Deployment Steps

### Pre-Deployment
1. Backup database (Dashboard → Settings → Backups)
2. Read SUPABASE_INVENTORY_MIGRATION_GUIDE.md

### Deploy
1. Supabase Dashboard → SQL Editor
2. Copy migration file contents
3. Execute SQL
4. Wait 5-30 seconds

### Verify
1. Run verify_inventory_schema.sql
2. Check for ✓ (success) or ✗ (failed) markers
3. Test procedures with sample data

### Rollback (if needed)
```sql
-- See SUPABASE_INVENTORY_MIGRATION_GUIDE.md "Rollback Strategy"
-- Option 1: Selective rollback (keep audit log)
-- Option 2: Full rollback (remove all)
-- Option 3: Database restore (from backup)
```

---

## Backend Integration Checklist

**Checkout Function:**
- [ ] Call `reserve_product_stock()` with order details
- [ ] Check `success` in response
- [ ] If failed, reject checkout
- [ ] Store order_id for linking

**Payment Webhook:**
- [ ] Check payment.authorized event
- [ ] Call `confirm_product_sale()` with same order_id
- [ ] Log mutation to audit trail
- [ ] Update order status

**Order Cancellation:**
- [ ] Call `cancel_product_reservation()` with order_id
- [ ] Log to audit trail
- [ ] Update order status

**Monitoring:**
- [ ] Alert if reserved_stock stays high (>50% of available)
- [ ] Alert if available_stock < minimum_stock
- [ ] Monitor procedure execution time (should be <100ms)

---

## Schema Summary

**New Table:** `inventory_audit_log`
- Immutable audit trail
- One row per stock mutation
- Contains before/after state
- Indexed by product, shop, order, type, timestamp

**New Indexes:** 10 total
- Fast low stock queries
- Fast SKU lookups
- Fast audit log searches by shop/date

**New Functions:** 5 total
- 3 atomic operations (reserve, confirm, cancel)
- 1 consistency check
- 1 trigger function

**New View:** 1 total
- `v_inventory_consistency` - Dashboard view

**New Trigger:** 1 total
- `trg_products_auto_updated_at` - Auto-update timestamp

**New RLS Policies:** 2 total
- Customer access to their order audit logs
- Owner access to all shop audit logs

---

## Testing Examples

### Simple Test
```typescript
const result = await supabaseAdmin.rpc('reserve_product_stock', {
  p_product_id: 'test-product-id',
  p_shop_id: 'test-shop-id',
  p_quantity: 5
});

if (result.data[0].success) {
  console.log('✓ Reservation worked');
} else {
  console.log('✗ Error:', result.data[0].error_message);
}
```

### Full Checkout Test
```typescript
// 1. Reserve
const reserved = await reserve(...);
if (!reserved.success) throw new Error('Reserve failed');

// 2. Process payment
const paymentId = await processPayment(...);

// 3. Confirm sale
const confirmed = await confirm(...);
if (!confirmed.success) {
  // 4. Rollback if needed
  await cancel(...);
  throw new Error('Confirm failed');
}
```

---

## Performance Tips

- **Use indexes:** All common queries have indexes
- **Batch operations:** Group mutations by order_id
- **Monitor latency:** Should be <100ms per operation
- **Archive logs:** Clean up audit logs after 180 days
- **Analyze regularly:** `ANALYZE products; ANALYZE inventory_audit_log;`

---

## Monitoring Queries

### Check Index Usage
```sql
SELECT indexname, idx_scan, idx_tup_read
FROM pg_stat_user_indexes
WHERE tablename IN ('products', 'inventory_audit_log')
ORDER BY idx_scan DESC;
```

### Find Slow Procedures
```sql
SELECT query, mean_time, calls
FROM pg_stat_statements
WHERE query LIKE '%reserve%' OR query LIKE '%confirm%'
ORDER BY mean_time DESC;
```

### Monitor Audit Log Growth
```sql
SELECT DATE(created_at), COUNT(*) as mutations
FROM inventory_audit_log
GROUP BY DATE(created_at)
ORDER BY DATE DESC;
```

---

## Architecture Rules (From CLAUDE.md)

✓ PostgreSQL is source of truth
✓ Firestore is read-only cache (synced via trigger)
✓ Backend only (no client-side mutations)
✓ All mutations atomic with row locking
✓ Complete audit trail maintained

✗ NEVER: Direct Firestore writes for critical operations
✗ NEVER: Firebase Cloud Functions (Spark Plan only)
✗ NEVER: Client-side inventory changes

---

## Emergency Procedures

### High Concurrency Causing Timeouts
1. Increase timeout to 30s (temporary)
2. Implement queue-based checkout
3. Review FOR UPDATE lock contention
4. Consider connection pooling

### Audit Log Growing Too Large
1. Archive records >180 days
2. Run: `DELETE FROM inventory_audit_log WHERE created_at < NOW() - INTERVAL '180 days';`
3. Vacuum: `VACUUM ANALYZE inventory_audit_log;`

### Data Corruption Detected
1. Check `verify_inventory_consistency()`
2. Review audit trail for mutation that caused issue
3. Restore from backup if unrecoverable
4. Report issue with full context

### Need to Rollback
1. See SUPABASE_INVENTORY_MIGRATION_GUIDE.md
2. Choose appropriate rollback strategy
3. Test on staging first
4. Execute with monitoring

---

## Links & Resources

- **Project Architecture:** `CLAUDE.md` (Section 5: INVENTORY RULE)
- **Full Documentation:** `SUPABASE_INVENTORY_MIGRATION_GUIDE.md`
- **Integration Guide:** `INVENTORY_API_REFERENCE.md`
- **SQL Verification:** `supabase/migrations/verify_inventory_schema.sql`
- **Schema Details:** `docs/INVENTORY_SCHEMA.sql`

---

## Quick Start (TL;DR)

1. **Deploy:** Execute migration file in Supabase SQL editor
2. **Verify:** Run verify_inventory_schema.sql and check for ✓ marks
3. **Test:** Call reserve_product_stock() with test data
4. **Integrate:** Update backend checkout/payment code
5. **Monitor:** Check performance and audit logs

**Expected Time:** 
- Deployment: 5-30 seconds
- Verification: <10 seconds
- Backend integration: 2-4 hours
- Full testing: 1-2 days

---

## Support

- **Issues during deployment?** → See SUPABASE_INVENTORY_MIGRATION_GUIDE.md Troubleshooting
- **Integration questions?** → See INVENTORY_API_REFERENCE.md Examples
- **Architecture questions?** → See CLAUDE.md Section 5
- **Data issues?** → Run verify_inventory_consistency()

---

**Status:** READY FOR PRODUCTION
**Version:** 20260709000001
**Last Updated:** 2026-07-09
