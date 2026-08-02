-- ============================================================================
-- DATABASE INDEX VERIFICATION & BENCHMARKING
-- Date: 2026-07-05
-- Purpose: Verify performance gains from new indexes + check for regressions
-- ============================================================================

-- ============================================================================
-- BEFORE DEPLOYING INDEXES: Capture baseline query performance
-- Run these BEFORE applying 20260705160000_performance_optimization_indexes.sql
-- ============================================================================

-- QUERY 1: Customer Dashboard - Orders by status
-- Expected to improve with: idx_orders_customer_status
EXPLAIN ANALYZE
SELECT
  id, order_number, status, total_amount, created_at
FROM orders
WHERE customer_id = '11111111-1111-1111-1111-111111111111'
  AND status NOT IN ('delivered', 'cancelled')
ORDER BY created_at DESC
LIMIT 50;

-- QUERY 2: Shop Dashboard - Orders by shop + status
-- Expected to improve with: idx_orders_shop_status
EXPLAIN ANALYZE
SELECT
  id, order_number, status, total_amount, created_at
FROM orders
WHERE shop_id = '22222222-2222-2222-2222-222222222222'
  AND status IN ('pending', 'confirmed', 'preparing', 'ready')
ORDER BY created_at DESC
LIMIT 20;

-- QUERY 3: Rider App - Active deliveries
-- Expected to improve with: idx_delivery_tasks_rider_active
EXPLAIN ANALYZE
SELECT
  id, order_id, status, created_at
FROM delivery_tasks
WHERE assigned_rider_id = '33333333-3333-3333-3333-333333333333'
  AND status NOT IN ('completed', 'cancelled')
ORDER BY created_at DESC;

-- QUERY 4: Product Listing - Shop products
-- Expected to improve with: idx_products_shop_active
EXPLAIN ANALYZE
SELECT
  id, name, price, main_image_url, is_featured
FROM products
WHERE shop_id = '22222222-2222-2222-2222-222222222222'
  AND is_active = true
ORDER BY created_at DESC
LIMIT 50;

-- QUERY 5: Wallet History - Pagination
-- Expected to improve with: idx_wallet_transactions_user_created
EXPLAIN ANALYZE
SELECT
  id, transaction_type, amount, created_at, order_id
FROM wallet_transactions
WHERE user_id = '11111111-1111-1111-1111-111111111111'
ORDER BY created_at DESC
LIMIT 20;

-- QUERY 6: Coupon Validation - Active coupon lookup
-- Expected to improve with: idx_coupons_code_active
EXPLAIN ANALYZE
SELECT
  id, code, discount_type, discount_value
FROM coupons
WHERE code = 'SUMMER50'
  AND is_active = true
  AND expires_at > NOW();

-- QUERY 7: Payment Reconciliation - Webhook lookup
-- Expected to improve with: idx_payments_razorpay_id
EXPLAIN ANALYZE
SELECT
  id, razorpay_payment_id, user_id, amount, status
FROM payments
WHERE razorpay_payment_id = 'pay_123456789';

-- QUERY 8: Inventory Check - Available stock
-- Expected to improve with: idx_inventory_shop_available
EXPLAIN ANALYZE
SELECT
  id, product_id, available_quantity
FROM inventory
WHERE product_id IN (
  SELECT id FROM products
  WHERE shop_id = '22222222-2222-2222-2222-222222222222'
)
AND available_quantity > 0
LIMIT 100;

-- ============================================================================
-- REGRESSION CHECKS: Verify writes are NOT slower
-- These are write-heavy operations that could be hurt by too many indexes
-- ============================================================================

-- WRITE TEST 1: Insert order (common operation)
EXPLAIN ANALYZE
INSERT INTO orders (
  customer_id, shop_id, order_number, status, items, subtotal, total_amount,
  delivery_address_line, created_at, updated_at
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222222',
  'ORD-' || now()::text,
  'pending',
  '{"items": []}'::jsonb,
  0,
  0,
  'Test Address',
  now(),
  now()
);

-- WRITE TEST 2: Update order status (very common)
EXPLAIN ANALYZE
UPDATE orders
SET status = 'confirmed', updated_at = NOW()
WHERE id = '44444444-4444-4444-4444-444444444444';

-- WRITE TEST 3: Insert wallet transaction (frequent)
EXPLAIN ANALYZE
INSERT INTO wallet_transactions (
  user_id, transaction_type, amount, created_at
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'payment',
  100.00,
  now()
);

-- ============================================================================
-- INDEX USAGE MONITORING
-- Run AFTER deploying indexes to verify they're actually being used
-- ============================================================================

-- Check if indexes are being used
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan as scans,
  idx_tup_read as tuples_read,
  idx_tup_fetch as tuples_fetched,
  pg_size_pretty(pg_relation_size(indexrelid)) as index_size,
  CASE
    WHEN idx_scan = 0 THEN '⚠️ UNUSED'
    WHEN idx_tup_read < 100 AND pg_relation_size(indexrelid) > 1000000 THEN '⚠️ LOW_USE'
    ELSE '✓ ACTIVE'
  END as status
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan ASC, pg_relation_size(indexrelid) DESC;

-- ============================================================================
-- TABLE SIZE & STATS
-- Verify statistics are current
-- ============================================================================

SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
  n_live_tup as live_rows,
  n_dead_tup as dead_rows,
  last_vacuum,
  last_autovacuum
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- ============================================================================
-- INSTRUCTIONS
-- ============================================================================
--
-- STEP 1: Before deployment
--   - Run all QUERY 1-8 and note their "Planning Time" and "Execution Time"
--   - Save results as BASELINE.txt
--
-- STEP 2: Deploy indexes
--   - Apply migration 20260705160000_performance_optimization_indexes.sql
--   - Run: VACUUM ANALYZE orders; VACUUM ANALYZE wallet_transactions; etc
--
-- STEP 3: After deployment
--   - Run all QUERY 1-8 again
--   - Compare times to baseline
--   - Expected: 70-90% improvement
--
-- STEP 4: Regression check
--   - Run WRITE TEST 1-3
--   - Compare INSERT/UPDATE times
--   - Should be <10% slower (acceptable)
--
-- STEP 5: Cleanup
--   - If any index unused: DROP INDEX IF EXISTS
--   - Run VACUUM ANALYZE again
--
-- Success Criteria:
--   ✅ Read queries: 70-90% faster
--   ✅ Write queries: <10% slower
--   ✅ No unused indexes
--   ✅ Table stats current

