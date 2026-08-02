# Inventory Display Fix Report

**Date:** 2026-07-09  
**Issue:** Products not showing inventory to users  
**Status:** PARTIALLY FIXED ✅ + TODO ⚠️

---

## Problem Analysis

### Root Cause #1: Missing UI Display ✅ FIXED
**Location:** `lib/product_card.dart`

The inventory data **WAS being fetched** and stored in `ProductModel`, but **NOT displayed** in the product card UI.

**What was happening:**
- Line 53: Inventory calculated: `final stockVal = product.branchStock[branchId] ?? product.stockQuantity;`
- But **never shown** to users
- Only out-of-stock overlay appeared, no positive stock indicators

**Fix Applied:**
Added two inventory display layers to `product_card.dart`:

#### Layer 1: Stock Status Indicator (Under product unit/size)
```
✓ In stock (if > 10 items)
⚠️ Low stock (if 1-10 items)
✗ Out of stock (if 0 items)
```

#### Layer 2: Low Stock Badge (Next to price)
Shows "Only 3" badge in red when stock < 5 items.

**Files Modified:**
- `lib/product_card.dart` - Added inventory UI elements

---

## Problem Analysis

### Root Cause #2: Inventory Sync from Supabase → Firestore ⚠️ POTENTIAL ISSUE

**Architecture Required (per CLAUDE.md):**
```
Supabase PostgreSQL (source of truth)
    ↓
Backend (Supabase Edge Functions OR Render)
    ↓
Firestore (read-only sync layer)
    ↓
Flutter App (displays from Firestore)
```

**Current Status:**
- ✅ ProductModel has all inventory fields:
  - `availableStock` - Available for checkout
  - `reservedStock` - In checkout / pending payment
  - `soldStock` - Completed orders
  - `stockQuantity` - Legacy total stock
  - `branchStock` - Per-branch inventory

- ✅ Inventory fetched from Firestore correctly
- ✅ InventorySyncService listens to Firestore changes
- ❓ **BUT: No evidence of backend syncing Supabase → Firestore**

---

## What Needs to Happen (Backend)

### Option A: Supabase Edge Function (Recommended)

Create `supabase/functions/sync-inventory/index.ts`:

```typescript
import { createClient } from "@supabase/supabase-js";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_KEY")!
);

const db = getFirestore(initializeApp());

Deno.serve(async (req) => {
  // 1. Fetch all products from Supabase
  const { data: products, error } = await supabase
    .from("products")
    .select("*");

  if (error) return new Response(error.message, { status: 500 });

  // 2. For each product, sync inventory to Firestore
  for (const product of products) {
    await db.collection("products").doc(product.id).update({
      availableStock: product.available_stock,
      reservedStock: product.reserved_stock,
      soldStock: product.sold_stock,
      stockQuantity: product.stock_quantity,
      branchStock: product.branch_stock || {},
      branchStockMap: product.branch_stock_map || {},
      updatedAt: new Date(),
    });
  }

  return new Response(
    JSON.stringify({
      success: true,
      synced: products.length,
    })
  );
});
```

**Trigger:** 
- Scheduled (every 5 minutes) via cron
- OR on-demand via HTTP POST to `/sync-inventory`
- OR as webhook from order checkout completion

### Option B: Render Backend (Alternative)

Create `/api/sync-inventory` endpoint in your Render backend:

```python
from flask import Flask, jsonify
from datetime import datetime
from supabase_client import supabase
from firestore_client import db

app = Flask(__name__)

@app.route('/api/sync-inventory', methods=['POST'])
def sync_inventory():
    """Sync all inventory from Supabase to Firestore"""
    try:
        # Fetch products from Supabase
        response = supabase.table('products').select('*').execute()
        products = response.data
        
        # Batch update Firestore
        batch = db.batch()
        for product in products:
            doc_ref = db.collection('products').document(product['id'])
            batch.update(doc_ref, {
                'availableStock': product.get('available_stock', 0),
                'reservedStock': product.get('reserved_stock', 0),
                'soldStock': product.get('sold_stock', 0),
                'stockQuantity': product.get('stock_quantity', 0),
                'branchStock': product.get('branch_stock', {}),
                'branchStockMap': product.get('branch_stock_map', {}),
                'updatedAt': datetime.now(),
            })
        
        batch.commit()
        return jsonify({'success': True, 'synced': len(products)})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Schedule this to run every 5 minutes
```

---

## Data Flow Verification

### 1. Check Supabase
```sql
-- Verify products have inventory in Supabase PostgreSQL
SELECT id, name, available_stock, reserved_stock, sold_stock, stock_quantity
FROM products
LIMIT 5;
```

### 2. Check Firestore
```javascript
// In Firebase Console or DevTools
db.collection('products').doc('PRODUCT_ID').get()
// Should show:
// - availableStock
// - reservedStock
// - soldStock
// - stockQuantity
// - branchStock
```

### 3. Check App Display
After fix, product card should show:
```
Fresh Organic Potatoes            ₹40        ← only 2   ← (LOW STOCK BADGE)
1 kg                     ⚠️ Low stock
[Quantity: -  0  +] [ADD]
```

---

## Implementation Checklist

### Flutter Frontend ✅
- [x] Add inventory status indicator to product card
- [x] Add low stock badge (< 5 items)
- [x] Display stock count on low-stock items
- [x] Show out-of-stock overlay
- [x] Show in-stock indicator with checkmark

### Backend Sync ⚠️ TODO
- [ ] Create Supabase Edge Function OR Render API endpoint
- [ ] Test sync: Supabase → Firestore
- [ ] Set up scheduled sync (every 5 minutes)
- [ ] Add error logging for sync failures
- [ ] Test scenario: Update stock in Supabase, verify Firestore updates within 5min

### Testing
- [ ] Product with 0 stock shows "✗ Out of stock"
- [ ] Product with 1-10 stock shows "⚠️ Low stock" + badge
- [ ] Product with > 10 stock shows "✓ In stock"
- [ ] Update Supabase stock, verify app updates within 5 minutes
- [ ] Test branch-specific inventory (`branchStock` map)

---

## Quick Test

**Manual Testing Now:**
1. Run the app after applying the fix
2. Go to customer home screen
3. Look at product cards:
   - Check for stock status indicator below product unit
   - Check for "Only X" badge next to price on low-stock items
   - Verify out-of-stock products show overlay + disabled button

**Expected Visual:**
```
┌─────────────────────┐
│   [Product Image]   │
├─────────────────────┤
│ Fresh Organic Potato│
│ 1 kg        ⚠️ Low  │  ← NEW: Status indicator
│                     │
│ ₹40      Only 2     │  ← NEW: Low stock badge
│                     │
│ [Qty: -  0  +] [ADD]│
└─────────────────────┘
```

---

## Files Changed

| File | Change | Type |
|------|--------|------|
| `lib/product_card.dart` | Added stock status indicator & low-stock badge | UI Fix ✅ |
| `supabase/functions/sync-inventory/index.ts` | Sync backend (NOT YET CREATED) | Backend TODO ⚠️ |

---

## Notes

1. **Inventory model is complete** - ProductModel has all necessary fields
2. **Data IS being fetched** - Products load with inventory from Firestore
3. **Display was missing** - This is now fixed ✅
4. **Sync from Supabase needs to be implemented** - This is the backend TODO ⚠️

**Priority:** Implement backend sync ASAP so inventory stays up-to-date when owner updates stock in admin panel.

---

## Related Code References

- **Inventory Model:** `lib/models/product_model.dart` lines 132-135
- **Inventory Fetch:** `lib/providers/product_provider.dart` line 314
- **Inventory Sync:** `lib/services/inventory_sync_service.dart`
- **Product Card Display:** `lib/product_card.dart` (just updated)
