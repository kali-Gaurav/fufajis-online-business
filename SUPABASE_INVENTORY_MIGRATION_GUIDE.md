# Supabase Inventory Schema Migration Guide
## Migration ID: 20260709000001_10_products_inventory_fields

### Overview
This migration adds comprehensive inventory fields and atomic operations to the Fufaji Supabase PostgreSQL database. It implements the 3-layer inventory model (available → reserved → sold) with row-level locking for race condition prevention.

---

## Pre-Deployment Checklist

### 1. Backup Database
```bash
# Via Supabase Dashboard:
# - Settings → Database → Backups → Create manual backup
# - Label it: "inventory-migration-20260709-pre-migration"

# Via CLI (if available):
supabase db pull --db-url your_connection_string
```

### 2. Verify Current Schema
```sql
-- Check products table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'products' 
ORDER BY ordinal_position;

-- Check if fields already exist
SELECT EXISTS (
  SELECT 1 FROM information_schema.columns 
  WHERE table_name = 'products' AND column_name = 'available_stock'
) AS available_stock_exists;
```

### 3. Check for Active Transactions
```sql
-- Ensure no long-running transactions
SELECT * FROM pg_stat_activity 
WHERE state = 'active' AND query_start < NOW() - INTERVAL '5 minutes';
```

### 4. Review Dependencies
```sql
-- Check for views that depend on products table
SELECT view_name FROM information_schema.views 
WHERE table_name = 'products';

-- Check for functions that reference products
SELECT routine_name FROM information_schema.routines 
WHERE routine_body LIKE '%products%';
```

---

## Deployment Steps

### Step 1: Read and Understand the Migration
File: `supabase/migrations/20260709000001_10_products_inventory_fields.sql`

**Key changes:**
1. Add inventory columns to products table
2. Create inventory_audit_log table
3. Add performance indexes
4. Create atomic stored procedures
5. Enable RLS policies
6. Add verification views

### Step 2: Test in Development
```bash
# If using local Supabase:
supabase db push

# Verify schema changes
supabase db pull
```

### Step 3: Run Migration on Staging
```sql
-- Execute the migration file in staging environment
-- Monitor for any errors during execution
```

### Step 4: Verify Migration Success

#### 4a. Check New Columns
```sql
SELECT column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_name = 'products' AND column_name IN (
  'available_stock', 'reserved_stock', 'sold_stock', 
  'branch_stock', 'minimum_stock', 'sku', 'last_stock_check'
)
ORDER BY ordinal_position;
```

#### 4b. Verify Constraints
```sql
-- Check constraints are properly applied
SELECT constraint_name, constraint_type
FROM information_schema.table_constraints
WHERE table_name = 'products' AND constraint_name LIKE '%allocation%';
```

#### 4c. Verify Indexes
```sql
-- Confirm all indexes were created
SELECT indexname FROM pg_indexes 
WHERE tablename IN ('products', 'inventory_audit_log')
ORDER BY indexname;
```

#### 4d. Test Stored Procedures
```sql
-- Verify procedures exist
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_name LIKE '%product_%'
  AND routine_schema = 'public'
ORDER BY routine_name;

-- Test reserve_product_stock procedure (dry run)
SELECT * FROM reserve_product_stock(
  p_product_id := (SELECT id FROM products LIMIT 1),
  p_shop_id := (SELECT shop_id FROM products LIMIT 1),
  p_quantity := 5,
  p_reason := 'Migration test'
);
```

#### 4e. Verify RLS Policies
```sql
SELECT policyname, permissive, roles, qual
FROM pg_policies
WHERE tablename = 'inventory_audit_log'
ORDER BY policyname;
```

### Step 5: Run Migration on Production
```bash
# Via Supabase Dashboard:
# 1. Navigate to SQL Editor
# 2. Open supabase/migrations/20260709000001_10_products_inventory_fields.sql
# 3. Execute the query
# 4. Check for any errors

# Monitor execution time (typically 5-30 seconds for this migration)
```

### Step 6: Backfill Existing Data (Optional)
If you have existing products without inventory data:

```sql
-- Initialize inventory for existing products
UPDATE products
SET
  available_stock = COALESCE(total_quantity, 0),
  reserved_stock = COALESCE(reserved_quantity, 0),
  sold_stock = 0,
  minimum_stock = 10,
  last_stock_check = NOW()
WHERE available_stock = 0 AND reserved_stock = 0 AND sold_stock = 0;

-- Verify backfill
SELECT COUNT(*) as products_initialized
FROM products
WHERE available_stock > 0 OR reserved_stock > 0;
```

### Step 7: Validate Data Integrity
```sql
-- Run consistency check
SELECT * FROM verify_inventory_consistency()
WHERE status != 'OK';

-- Check for any constraint violations
SELECT * FROM v_inventory_consistency
WHERE (available_stock + reserved_stock + sold_stock) < 0;
```

---

## Post-Deployment Verification

### 1. Monitor Performance
```sql
-- Check index usage
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes
WHERE tablename IN ('products', 'inventory_audit_log')
ORDER BY schemaname, tablename;

-- Check table size
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as total_size
FROM pg_tables
WHERE schemaname = 'public' AND tablename IN ('products', 'inventory_audit_log')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### 2. Test Atomic Operations
```sql
-- Get a test product
DO $$
DECLARE
  v_product_id UUID;
  v_shop_id UUID;
  v_result RECORD;
BEGIN
  SELECT id, shop_id INTO v_product_id, v_shop_id
  FROM products
  WHERE is_active = true
  LIMIT 1;

  IF v_product_id IS NOT NULL THEN
    -- Test reserve
    SELECT * INTO v_result FROM reserve_product_stock(
      p_product_id := v_product_id,
      p_shop_id := v_shop_id,
      p_quantity := 1,
      p_reason := 'Post-deployment test'
    );
    RAISE NOTICE 'Reserve result: %', v_result;

    -- Test cancel
    SELECT * INTO v_result FROM cancel_product_reservation(
      p_product_id := v_product_id,
      p_shop_id := v_shop_id,
      p_quantity := 1,
      p_reason := 'Post-deployment test cancellation'
    );
    RAISE NOTICE 'Cancel result: %', v_result;
  END IF;
END $$;
```

### 3. Verify RLS Policies
```sql
-- Ensure policies are working
SELECT * FROM inventory_audit_log LIMIT 5;
-- Should return results based on current user's permissions
```

### 4. Monitor Replication Lag
```sql
-- For Supabase (if using replication):
SELECT slot_name, restart_lsn, confirmed_flush_lsn
FROM pg_replication_slots;
```

---

## Rollback Strategy

### Option 1: Simple Rollback (Last Resort)
```sql
-- CAUTION: This will lose all audit trail data created after migration
-- Only use if migration caused critical issues

-- Drop new objects
DROP POLICY IF EXISTS "inventory_audit_log_customer_select" ON inventory_audit_log;
DROP POLICY IF EXISTS "inventory_audit_log_owner_select" ON inventory_audit_log;
DROP TABLE IF EXISTS inventory_audit_log CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS reserve_product_stock CASCADE;
DROP FUNCTION IF EXISTS confirm_product_sale CASCADE;
DROP FUNCTION IF EXISTS cancel_product_reservation CASCADE;
DROP FUNCTION IF EXISTS verify_inventory_consistency CASCADE;
DROP FUNCTION IF EXISTS update_products_updated_at CASCADE;
DROP VIEW IF EXISTS v_inventory_consistency;

-- Drop triggers
DROP TRIGGER IF EXISTS trg_products_auto_updated_at ON products;

-- Remove columns from products (WARNING: Data loss if columns contained data)
ALTER TABLE products DROP COLUMN IF EXISTS available_stock;
ALTER TABLE products DROP COLUMN IF EXISTS reserved_stock;
ALTER TABLE products DROP COLUMN IF EXISTS sold_stock;
ALTER TABLE products DROP COLUMN IF EXISTS branch_stock;
ALTER TABLE products DROP COLUMN IF EXISTS branch_stock_map;
ALTER TABLE products DROP COLUMN IF EXISTS minimum_stock;
ALTER TABLE products DROP COLUMN IF EXISTS last_stock_check;
ALTER TABLE products DROP COLUMN IF EXISTS sku;
ALTER TABLE products DROP CONSTRAINT IF EXISTS valid_stock_allocation;

-- Drop indexes
DROP INDEX IF EXISTS idx_products_shop_id CASCADE;
DROP INDEX IF EXISTS idx_products_low_stock CASCADE;
DROP INDEX IF EXISTS idx_products_sku CASCADE;
DROP INDEX IF EXISTS idx_products_reserved CASCADE;
DROP INDEX IF EXISTS idx_products_last_stock_check CASCADE;
```

### Option 2: Selective Rollback (Recommended)
If you need to preserve audit trail but disable new functionality:

```sql
-- Disable triggers
DROP TRIGGER IF EXISTS trg_products_auto_updated_at ON products;

-- Drop functions (keeping table/audit log)
DROP FUNCTION IF EXISTS reserve_product_stock CASCADE;
DROP FUNCTION IF EXISTS confirm_product_sale CASCADE;
DROP FUNCTION IF EXISTS cancel_product_reservation CASCADE;

-- Recreate old behavior (if needed)
-- ... custom restoration logic ...

-- Archive audit logs for recovery
CREATE TABLE IF NOT EXISTS inventory_audit_log_archive AS
SELECT * FROM inventory_audit_log;
```

### Option 3: Database Restore (Full Rollback)
```bash
# Via Supabase Dashboard:
# 1. Settings → Database → Backups
# 2. Select backup from "inventory-migration-20260709-pre-migration"
# 3. Click "Restore"
# 4. Confirm and wait for restore completion

# This will revert ALL changes since backup was taken
```

---

## Rollback Validation

After rollback, verify schema is restored:

```sql
-- Confirm columns are removed
SELECT EXISTS (
  SELECT 1 FROM information_schema.columns 
  WHERE table_name = 'products' AND column_name = 'available_stock'
) AS available_stock_exists;
-- Should return: false

-- Confirm functions are dropped
SELECT COUNT(*) FROM information_schema.routines
WHERE routine_name LIKE '%product_%' AND routine_schema = 'public';
-- Should return: 0

-- Confirm table is dropped
SELECT EXISTS (
  SELECT 1 FROM information_schema.tables 
  WHERE table_name = 'inventory_audit_log'
) AS audit_table_exists;
-- Should return: false
```

---

## Troubleshooting

### Issue: Migration Fails with "Column Already Exists"
**Solution:** Migration uses `IF NOT EXISTS`, so re-running is safe. Check existing columns:
```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'products' AND column_name LIKE '%stock%';
```

### Issue: "Permission Denied" for RLS Policies
**Solution:** Ensure you're connected as a superuser or postgres role:
```sql
-- Check current user
SELECT current_user;

-- Switch to postgres if needed (in local development)
-- Connection string should use postgres role
```

### Issue: Index Creation Slow
**Solution:** May take time on large tables. Monitor progress:
```sql
-- Check running processes
SELECT pid, query, state, wait_event_type
FROM pg_stat_activity
WHERE query LIKE '%idx_%' AND state != 'idle';
```

### Issue: Audit Log Growing Too Large
**Solution:** Implement retention policy:
```sql
-- Archive old records
INSERT INTO inventory_audit_log_archive
SELECT * FROM inventory_audit_log
WHERE created_at < NOW() - INTERVAL '90 days';

DELETE FROM inventory_audit_log
WHERE created_at < NOW() - INTERVAL '90 days';

-- Vacuum to reclaim space
VACUUM ANALYZE inventory_audit_log;
```

---

## Performance Monitoring

### Set Up Alerts
```sql
-- Create view for performance monitoring
CREATE OR REPLACE VIEW v_audit_log_growth AS
SELECT
  DATE(created_at) as log_date,
  COUNT(*) as mutations_count,
  COUNT(DISTINCT product_id) as products_affected,
  COUNT(DISTINCT shop_id) as shops_affected
FROM inventory_audit_log
GROUP BY DATE(created_at)
ORDER BY log_date DESC;

-- Query to find high-mutation products
SELECT
  p.id,
  p.name,
  COUNT(a.id) as mutation_count,
  MAX(a.created_at) as last_mutation
FROM products p
LEFT JOIN inventory_audit_log a ON p.id = a.product_id
WHERE p.is_active = true
GROUP BY p.id, p.name
HAVING COUNT(a.id) > 100
ORDER BY mutation_count DESC;
```

---

## Backend Integration Checklist

- [ ] Update Render backend to use new atomic procedures
- [ ] Update Supabase Edge Functions to use new procedures
- [ ] Add error handling for stock validation failures
- [ ] Implement retry logic with exponential backoff
- [ ] Add logging for all inventory mutations
- [ ] Create monitoring alerts for low stock conditions
- [ ] Test checkout flow with new atomic operations
- [ ] Test payment confirmation with new atomic operations
- [ ] Test order cancellation with new atomic operations
- [ ] Load testing with concurrent orders

---

## Maintenance

### Weekly
```sql
-- Monitor audit log size
SELECT pg_size_pretty(pg_total_relation_size('inventory_audit_log'));

-- Check for data inconsistencies
SELECT * FROM verify_inventory_consistency()
WHERE status != 'OK';
```

### Monthly
```sql
-- Analyze performance
ANALYZE products;
ANALYZE inventory_audit_log;

-- Reindex if needed
REINDEX TABLE CONCURRENT products;
REINDEX TABLE CONCURRENT inventory_audit_log;
```

### Quarterly
```sql
-- Archive old audit logs
INSERT INTO inventory_audit_log_archive
SELECT * FROM inventory_audit_log
WHERE created_at < NOW() - INTERVAL '180 days';

DELETE FROM inventory_audit_log
WHERE created_at < NOW() - INTERVAL '180 days';

-- Vacuum and analyze
VACUUM ANALYZE inventory_audit_log;
```

---

## Support & Documentation

- **Migration File:** `supabase/migrations/20260709000001_10_products_inventory_fields.sql`
- **Architecture Doc:** `docs/INVENTORY_SCHEMA.sql`
- **Reference:** Fufaji CLAUDE.md - Section 5: INVENTORY RULE

For questions or issues, refer to the project's CLAUDE.md and architecture documentation.
