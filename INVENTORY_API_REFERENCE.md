# Inventory API Reference for Fufaji Backend
## Database: Supabase PostgreSQL

This document provides quick integration examples for using the new atomic inventory operations.

---

## Table of Contents
1. [Overview](#overview)
2. [Setup](#setup)
3. [API Procedures](#api-procedures)
4. [Usage Examples](#usage-examples)
5. [Error Handling](#error-handling)
6. [Testing](#testing)

---

## Overview

The inventory system uses three layers:
- **available_stock** - Units available for ordering
- **reserved_stock** - Units reserved during checkout (payment pending)
- **sold_stock** - Units confirmed after successful payment

### Flow Diagram
```
CHECKOUT:
  available_stock -= qty
  reserved_stock += qty

PAYMENT SUCCESS:
  reserved_stock -= qty
  sold_stock += qty

ORDER CANCEL:
  available_stock += qty
  reserved_stock -= qty
```

All operations are **atomic with row-level locking** to prevent race conditions.

---

## Setup

### 1. Connection
```typescript
// Supabase client
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(PROJECT_URL, ANON_KEY)

// For server/backend use
const supabaseAdmin = createClient(PROJECT_URL, SERVICE_ROLE_KEY)
```

### 2. Import Database Types
```typescript
// Ensure you have generated types from your schema
// npx supabase gen types typescript --local > types.ts
```

---

## API Procedures

### 1. Reserve Product Stock
**Purpose:** Reserve stock during checkout (available → reserved)

**Signature:**
```sql
reserve_product_stock(
  p_product_id UUID,
  p_shop_id UUID,
  p_quantity INT,
  p_order_id UUID DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Checkout reservation'
) RETURNS TABLE (
  success BOOLEAN,
  error_message TEXT,
  available_stock INT,
  reserved_stock INT
)
```

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `p_product_id` | UUID | Yes | Product ID |
| `p_shop_id` | UUID | Yes | Shop ID |
| `p_quantity` | INT | Yes | Quantity to reserve |
| `p_order_id` | UUID | No | Order reference |
| `p_user_id` | UUID | No | User who initiated |
| `p_reason` | TEXT | No | Audit trail reason |

**Returns:**
- `success` - TRUE if reservation succeeded
- `error_message` - Error description if failed
- `available_stock` - Remaining available stock
- `reserved_stock` - New reserved stock count

---

### 2. Confirm Product Sale
**Purpose:** Confirm payment and move reserved → sold

**Signature:**
```sql
confirm_product_sale(
  p_product_id UUID,
  p_shop_id UUID,
  p_quantity INT,
  p_order_id UUID DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Payment confirmed'
) RETURNS TABLE (
  success BOOLEAN,
  error_message TEXT,
  reserved_stock INT,
  sold_stock INT
)
```

**Parameters:**
Same as `reserve_product_stock`

**Returns:**
- `success` - TRUE if confirmation succeeded
- `error_message` - Error description if failed
- `reserved_stock` - Remaining reserved stock
- `sold_stock` - New sold stock count

---

### 3. Cancel Product Reservation
**Purpose:** Cancel reservation and release stock (reserved → available)

**Signature:**
```sql
cancel_product_reservation(
  p_product_id UUID,
  p_shop_id UUID,
  p_quantity INT,
  p_order_id UUID DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'Order cancelled'
) RETURNS TABLE (
  success BOOLEAN,
  error_message TEXT,
  available_stock INT,
  reserved_stock INT
)
```

---

## Usage Examples

### Example 1: Checkout Flow (Node.js)

```typescript
// Step 1: Reserve stock during checkout
async function reserveStockForCheckout(
  productId: string,
  shopId: string,
  quantity: number,
  orderId: string,
  userId: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .rpc('reserve_product_stock', {
      p_product_id: productId,
      p_shop_id: shopId,
      p_quantity: quantity,
      p_order_id: orderId,
      p_user_id: userId,
      p_reason: `Checkout: Order ${orderId}`
    })

  if (error) {
    console.error('Stock reservation failed:', error.message)
    return false
  }

  const result = data[0]
  if (!result.success) {
    console.error('Reservation error:', result.error_message)
    return false
  }

  console.log(`Reserved ${quantity} units. Available now: ${result.available_stock}`)
  return true
}

// Step 2: Confirm sale after payment success
async function confirmSaleAfterPayment(
  productId: string,
  shopId: string,
  quantity: number,
  orderId: string,
  paymentId: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .rpc('confirm_product_sale', {
      p_product_id: productId,
      p_shop_id: shopId,
      p_quantity: quantity,
      p_order_id: orderId,
      p_user_id: paymentId,
      p_reason: `Payment confirmed: ${paymentId}`
    })

  if (error) {
    console.error('Sale confirmation failed:', error.message)
    return false
  }

  const result = data[0]
  if (!result.success) {
    console.error('Confirmation error:', result.error_message)
    return false
  }

  console.log(`Sale confirmed. Sold stock now: ${result.sold_stock}`)
  return true
}

// Step 3: Cancel reservation if payment fails
async function cancelReservationOnPaymentFailure(
  productId: string,
  shopId: string,
  quantity: number,
  orderId: string,
  reason: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .rpc('cancel_product_reservation', {
      p_product_id: productId,
      p_shop_id: shopId,
      p_quantity: quantity,
      p_order_id: orderId,
      p_reason: `Payment failed: ${reason}`
    })

  if (error) {
    console.error('Reservation cancellation failed:', error.message)
    return false
  }

  const result = data[0]
  if (!result.success) {
    console.error('Cancellation error:', result.error_message)
    return false
  }

  console.log(`Reservation cancelled. Available stock restored: ${result.available_stock}`)
  return true
}

// Usage
async function processCheckout(order) {
  const { product_id, shop_id, quantity, id: orderId, customer_id } = order

  // 1. Reserve stock
  const reserved = await reserveStockForCheckout(
    product_id,
    shop_id,
    quantity,
    orderId,
    customer_id
  )

  if (!reserved) {
    throw new Error('Failed to reserve stock')
  }

  // 2. Process payment
  try {
    const paymentId = await processPaymentWithRazorpay(order)
    
    // 3. Confirm sale
    const confirmed = await confirmSaleAfterPayment(
      product_id,
      shop_id,
      quantity,
      orderId,
      paymentId
    )

    if (!confirmed) {
      throw new Error('Failed to confirm sale')
    }

    return { success: true, orderId }
  } catch (paymentError) {
    // 4. Cancel reservation if payment fails
    await cancelReservationOnPaymentFailure(
      product_id,
      shop_id,
      quantity,
      orderId,
      paymentError.message
    )

    throw paymentError
  }
}
```

### Example 2: Check Stock Availability

```typescript
// Query available stock
async function checkAvailableStock(
  productId: string,
  shopId: string
): Promise<{
  available: number
  reserved: number
  sold: number
  total: number
}> {
  const { data, error } = await supabase
    .from('products')
    .select('available_stock, reserved_stock, sold_stock')
    .eq('id', productId)
    .eq('shop_id', shopId)
    .single()

  if (error) throw error

  return {
    available: data.available_stock,
    reserved: data.reserved_stock,
    sold: data.sold_stock,
    total: data.available_stock + data.reserved_stock + data.sold_stock
  }
}

// Usage
const stock = await checkAvailableStock(productId, shopId)
console.log(`Available: ${stock.available}, Reserved: ${stock.reserved}, Sold: ${stock.sold}`)
```

### Example 3: Audit Trail Query

```typescript
// Get mutation history for a product
async function getInventoryHistory(
  productId: string,
  shopId: string,
  limit: number = 100
) {
  const { data, error } = await supabase
    .from('inventory_audit_log')
    .select('*')
    .eq('product_id', productId)
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error

  return data.map(record => ({
    type: record.mutation_type,
    quantity: record.quantity_change,
    before: {
      available: record.available_before,
      reserved: record.reserved_before,
      sold: record.sold_before
    },
    after: {
      available: record.available_after,
      reserved: record.reserved_after,
      sold: record.sold_after
    },
    trigger: record.triggered_by,
    orderId: record.order_id,
    reason: record.reason,
    timestamp: new Date(record.created_at)
  }))
}

// Usage
const history = await getInventoryHistory(productId, shopId, 50)
history.forEach(record => {
  console.log(
    `${record.timestamp}: ${record.type} (${record.quantity}) - ${record.reason}`
  )
})
```

### Example 4: Low Stock Alerts

```typescript
// Query products with low stock
async function getLowStockProducts(shopId: string) {
  const { data, error } = await supabase
    .from('v_inventory_consistency')
    .select('id, name, sku, available_stock, minimum_stock, stock_status')
    .eq('shop_id', shopId)
    .eq('stock_status', 'LOW_STOCK')
    .order('available_stock', { ascending: true })

  if (error) throw error

  return data
}

// Usage
const lowStockProducts = await getLowStockProducts(shopId)
lowStockProducts.forEach(product => {
  console.log(
    `⚠️  ${product.name} (${product.sku}): ${product.available_stock}/${product.minimum_stock}`
  )
})
```

---

## Error Handling

### Common Errors

```typescript
interface InventoryError {
  success: false
  error_message: string
}

// Error scenarios to handle:
const errors = {
  INSUFFICIENT_STOCK: 'Insufficient available stock. Have: X, need: Y',
  PRODUCT_NOT_FOUND: 'Product not found',
  INSUFFICIENT_RESERVED: 'Insufficient reserved stock. Have: X, need: Y',
  DATABASE_ERROR: '[Technical database error]'
}

// Best practice error handling
async function safeReserveStock(
  productId: string,
  shopId: string,
  quantity: number
): Promise<{ success: boolean; message: string }> {
  try {
    const { data, error } = await supabaseAdmin.rpc('reserve_product_stock', {
      p_product_id: productId,
      p_shop_id: shopId,
      p_quantity: quantity
    })

    if (error) {
      return {
        success: false,
        message: `Database error: ${error.message}`
      }
    }

    const result = data[0]
    if (!result.success) {
      return {
        success: false,
        message: result.error_message
      }
    }

    return {
      success: true,
      message: `Reserved ${quantity} units successfully`
    }
  } catch (err) {
    console.error('Unexpected error:', err)
    return {
      success: false,
      message: 'An unexpected error occurred'
    }
  }
}
```

### Retry Strategy

```typescript
// Exponential backoff for transient failures
async function reserveWithRetry(
  productId: string,
  shopId: string,
  quantity: number,
  maxRetries: number = 3
): Promise<boolean> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await reserveProductStock(productId, shopId, quantity)
      if (result) return true
    } catch (error) {
      if (attempt === maxRetries) throw error
      
      const delay = Math.pow(2, attempt - 1) * 1000 // 1s, 2s, 4s
      console.log(`Attempt ${attempt} failed. Retrying in ${delay}ms...`)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }
  return false
}
```

---

## Testing

### Unit Tests (TypeScript/Jest)

```typescript
describe('Inventory Operations', () => {
  let productId: string
  let shopId: string

  beforeAll(() => {
    // Create test data
    productId = 'test-product-id'
    shopId = 'test-shop-id'
  })

  test('should reserve stock successfully', async () => {
    const result = await reserveStockForCheckout(
      productId,
      shopId,
      5,
      'order-123',
      'user-123'
    )
    expect(result).toBe(true)
  })

  test('should fail to reserve when stock insufficient', async () => {
    const result = await reserveStockForCheckout(
      productId,
      shopId,
      99999, // More than available
      'order-456',
      'user-456'
    )
    expect(result).toBe(false)
  })

  test('should confirm sale after reservation', async () => {
    await reserveStockForCheckout(
      productId,
      shopId,
      5,
      'order-789',
      'user-789'
    )

    const result = await confirmSaleAfterPayment(
      productId,
      shopId,
      5,
      'order-789',
      'payment-123'
    )
    expect(result).toBe(true)
  })

  test('should cancel reservation and restore stock', async () => {
    const orderId = 'order-cancel-test'
    
    await reserveStockForCheckout(
      productId,
      shopId,
      3,
      orderId,
      'user-test'
    )

    const result = await cancelReservationOnPaymentFailure(
      productId,
      shopId,
      3,
      orderId,
      'Test cancellation'
    )
    expect(result).toBe(true)
  })

  test('should audit all mutations', async () => {
    const history = await getInventoryHistory(productId, shopId)
    expect(history.length).toBeGreaterThan(0)
    expect(history[0]).toHaveProperty('type')
    expect(history[0]).toHaveProperty('quantity')
    expect(history[0]).toHaveProperty('timestamp')
  })
})
```

### Integration Tests

```typescript
describe('Checkout Flow', () => {
  test('complete checkout with payment', async () => {
    const order = {
      id: 'integration-test-order',
      customer_id: 'customer-123',
      product_id: 'product-123',
      shop_id: 'shop-123',
      quantity: 2
    }

    const result = await processCheckout(order)
    expect(result.success).toBe(true)
  })

  test('checkout with payment failure rolls back reservation', async () => {
    // Mock payment failure
    // Verify stock is released
  })
})
```

---

## Performance Considerations

### Indexes
All frequently queried columns have indexes:
- `idx_products_shop_id` - For shop filtering
- `idx_products_low_stock` - For low stock alerts
- `idx_products_reserved` - For tracking reserved items
- `idx_audit_product` - For audit trail queries

### Query Optimization

```typescript
// GOOD: Uses indexed column
SELECT * FROM products WHERE shop_id = ? AND available_stock < minimum_stock

// SLOW: Full table scan
SELECT * FROM products WHERE available_stock * price > 1000
```

### Monitoring

```sql
-- Check slow queries
SELECT query, mean_time, calls
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;

-- Monitor audit log size
SELECT pg_size_pretty(pg_total_relation_size('inventory_audit_log'));
```

---

## Schema Reference

### Products Table (New Columns)
| Column | Type | Default | Constraints |
|--------|------|---------|-------------|
| `available_stock` | INT | 0 | NOT NULL, >= 0 |
| `reserved_stock` | INT | 0 | NOT NULL, >= 0 |
| `sold_stock` | INT | 0 | NOT NULL, >= 0 |
| `branch_stock` | JSONB | {} | For multi-branch |
| `branch_stock_map` | JSONB | {} | Alternative format |
| `minimum_stock` | INT | 10 | Reorder threshold |
| `sku` | VARCHAR(100) | NULL | UNIQUE per shop |
| `last_stock_check` | TIMESTAMP | NULL | Audit purposes |

### Inventory Audit Log Table
| Column | Type | Purpose |
|--------|------|---------|
| `id` | UUID | Primary key |
| `product_id` | UUID | Foreign key |
| `shop_id` | UUID | Foreign key |
| `mutation_type` | VARCHAR | RESERVE, CONFIRM_SALE, CANCEL, etc. |
| `quantity_change` | INT | Amount changed |
| `available_before/after` | INT | State tracking |
| `reserved_before/after` | INT | State tracking |
| `sold_before/after` | INT | State tracking |
| `triggered_by` | VARCHAR | checkout, payment_success, etc. |
| `order_id` | UUID | Reference to order |
| `user_id` | UUID | Who initiated |
| `reason` | TEXT | Audit trail |
| `created_at` | TIMESTAMP | When it happened |

---

## Troubleshooting

### Q: Getting "insufficient stock" error but stock shows available?
**A:** Check if there are concurrent operations. Use `verify_inventory_consistency()` to audit.

### Q: Audit log is growing too large
**A:** Archive old records (>90 days) using retention policy in migration guide.

### Q: Performance degradation after migration
**A:** Run `ANALYZE products; ANALYZE inventory_audit_log;`

### Q: Transaction deadlock errors
**A:** Reduce transaction timeout and implement exponential backoff retry.

---

## Additional Resources

- **Schema:** `supabase/migrations/20260709000001_10_products_inventory_fields.sql`
- **Guide:** `SUPABASE_INVENTORY_MIGRATION_GUIDE.md`
- **Architecture:** `docs/INVENTORY_SCHEMA.sql`
- **Project Rules:** `CLAUDE.md` (Section 5: INVENTORY RULE)
