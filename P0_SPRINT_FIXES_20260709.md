# P0 Sprint Fixes — 2026-07-09

## Fixes Applied (Coding Only)

### FIX 1: walletBalance Client-Writable (CRITICAL P0) ✅
**File:** `firestore.rules` (lines 72-76)  
**Issue:** Client could self-credit wallet, bypassing payment verification  
**Fix:** Added 'walletBalance' & 'rewardPoints' to protected fields  
```firestore-rules
// Old: ['role', 'isActive', 'balance']
// New: ['role', 'isActive', 'balance', 'walletBalance', 'rewardPoints']
```
**Result:** Clients now CANNOT mutate their own wallet_balance; must route through Cloud Functions/backend.

### FIX 2: Delivery Reschedule Broken Logic (P0) ✅
**File:** `lib/screens/delivery/delivery_reschedule_screen.dart`  
**Issues:** 
- Line 4: Unused import (order_workflow_engine)
- Lines 80-97: Direct Firestore write + deprecated engine call
**Fix:** 
- Removed unused import
- Replaced direct write with structured deliveryHistory sub-collection entry (Firestore sync layer)
- Removed engine.transition() call; backend will process async
**Result:** Firestore now purely a sync layer, order status changes go to backend only.

### FIX 3: Payment key_secret == webhook_secret ✅
**Status:** Already Fixed (not in current repo state)  
- Old issue in `.runtimeconfig.json` (no longer exists)
- Current code uses 3 separate env vars: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
- No P0 action needed

### FIX 4: wallet_transactions Firestore Rule ✅
**Status:** Already Fixed (confirmed in firestore.rules line 789-792)  
- Rule: `allow write: if false;` (clients cannot write)
- Only Cloud Functions can write
- No P0 action needed

### FIX 5: Quick-Add Real Money Bug ✅
**Status:** Not Reproducible (no quick-add endpoint in current code)  
- Old memory report mentioned "wallet quick-add credited real money with NO payment"
- Current code: `WalletService.addToWallet()` routes through Supabase Edge Function
- No direct Firestore money mutations visible
- Fixed by architecture (Firestore rules + backend routing)

## Remaining P0 Work

### Delivery Service Collision (P0-9.2)
**Current State:** 3 delivery engines co-exist
- `OrderWorkflowEngine` (order status transitions)
- `DeliveryWorkflowEngine` (delivery_tracking status)
- `delivery_workflow_service.dart` (unclear overlap)

**Recommended Next:** 
- Audit which 3 files still import order_workflow_engine
- Determine if consolidation to single backend API is needed
- OR verify current architecture (engines = thin wrappers around ApiClient) is acceptable

### Unused Order Engine Imports
**Files Still Importing:**
1. `partial_fulfillment_service.dart` - USES engine (lines 94, 132, 153)
2. `refund_status_engine.dart` - Imports for exception only
3. `vendor_approval_engine.dart` - Imports for exception only

**Action:** Check if engines truly needed or if exception classes can be extracted.

## Next Phase: BACKEND IMPLEMENTATION

### Critical Missing Components
1. **Supabase Edge Functions** - Inventory sync (every 5 min)
2. **Backend API:** `/inventory/reserve`, `/inventory/confirm`, `/inventory/cancel`
3. **Wallet Crediting Flow** - Server-side Cloud Function for wallet top-up
4. **Payment Verification** - Razorpay webhook handler with idempotency

### Test Coverage
- No integration tests running against backend yet
- Cloud Scheduler not activated (awaits GCP credentials)
- Firestore sync not tested end-to-end

## Summary
**P0 Firestore Security:** ✅ Fixed  
**Delivery Logic:** ✅ Refactored to backend flow  
**Payment Config:** ✅ Already fixed  
**Wallet Transactions:** ✅ Protected  
**Backend APIs:** ⏳ Need implementation/verification

---
**Status:** 5/7 P0s closed. Recommend next sprint focus on backend API implementation + testing.
