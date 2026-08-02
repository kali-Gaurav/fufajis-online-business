# Fufaji Customer App: Edge Cases & Empty States
## Graceful Degradation & Error Handling

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec

---

## 1. Empty States

### 1.1 Empty Home Screen
**Scenario**: User has never browsed products or ordered  
**Visual**:
```
┌─────────────────────────────────┐
│ ← FUFAJI         💰  🛒          │
├─────────────────────────────────┤
│                                 │
│   🏪 Welcome to Fufaji!         │
│                                 │
│   Your shopping hub for         │
│   fresh groceries & essentials  │
│                                 │
│   [START SHOPPING]              │
│                                 │
├─────────────────────────────────┤
│ Featured Products (Sample):     │
│                                 │
│ [Product Card 1]                │
│ [Product Card 2]                │
│ [Product Card 3]                │
│
└─────────────────────────────────┘
```

**Behavior**:
- Show welcome message with logo/illustration
- Display 3-5 featured/popular products
- [START SHOPPING] button → auto-scroll to products or open search
- No "Continue Shopping" section (no history)

---

### 1.2 Empty Search Results
**Scenario**: Search query returns no matches

**Visual**:
```
┌─────────────────────────────────┐
│ ← Search... [X]                 │
├─────────────────────────────────┤
│                                 │
│   🔍 No results found           │
│                                 │
│   Couldn't find "onoins"        │
│                                 │
│   Did you mean "Onion"?         │
│   [Tap to search]               │
│                                 │
│   💡 Tips:                      │
│   • Check spelling              │
│   • Try another term            │
│   • Use product category        │
│                                 │
├─────────────────────────────────┤
│ [← BACK TO HOME]                │
│
└─────────────────────────────────┘
```

**Behavior**:
- Show icon + "No results found" message
- Display original search term (shows user search was recognized)
- Offer AI suggestion (typo-corrected term) with link to re-search
- Show browsing tips
- Link to browse all products or go home

---

### 1.3 Empty Cart
**Scenario**: User opens cart, but it's empty

**Visual**:
```
┌─────────────────────────────────┐
│ ← CART                  (0)      │
├─────────────────────────────────┤
│                                 │
│   🛒 Your cart is empty        │
│                                 │
│   Start adding your favorites   │
│   to see them here              │
│                                 │
│   [START SHOPPING]              │
│                                 │
├─────────────────────────────────┤
│                                 │
│ 💡 Quick Tips:                  │
│ • Tap any product to add        │
│ • Use search to find items fast │
│ • View your order history       │
│                                 │
└─────────────────────────────────┘
```

**Behavior**:
- Show friendly message with illustration
- [START SHOPPING] → Navigate to Home
- Show quick tips for new users

---

### 1.4 Empty Order History
**Scenario**: New user with no orders

**Visual**:
```
┌─────────────────────────────────┐
│ ← ORDER HISTORY                 │
├─────────────────────────────────┤
│                                 │
│   📦 No orders yet              │
│                                 │
│   You haven't placed any orders │
│   Start shopping to build your  │
│   history!                      │
│                                 │
│   [PLACE FIRST ORDER]           │
│                                 │
│                                 │
│ Quick Reorder:                  │
│ Popular items near you:         │
│ [Product 1] [Product 2]         │
│ [Product 3]                     │
│                                 │
└─────────────────────────────────┘
```

**Behavior**:
- Show empty state message
- [PLACE FIRST ORDER] → Navigate to Home
- Suggest popular/recommended products below

---

### 1.5 Empty Wallet
**Scenario**: Customer has no wallet credits

**Visual**:
```
┌─────────────────────────────────┐
│ ← WALLET                        │
├─────────────────────────────────┤
│ YOUR BALANCE:                   │
│         ₹0                      │
│                                 │
│ 💰 No balance yet               │
│                                 │
│ Add money to your wallet for    │
│ instant discounts & faster      │
│ checkout!                       │
│                                 │
│ [ADD MONEY]                     │
│                                 │
├─────────────────────────────────┤
│ Ways to earn wallet credit:     │
│ ✓ Cashback on every order      │
│ ✓ Referral bonuses             │
│ ✓ Special promotions           │
│                                 │
└─────────────────────────────────┘
```

**Behavior**:
- Show ₹0 balance prominently
- Explain benefits of wallet
- [ADD MONEY] → Razorpay gateway to top up
- Show ways to earn credits

---

### 1.6 Empty Favorites List
**Scenario**: Customer hasn't marked any favorites

**Visual**:
```
┌─────────────────────────────────┐
│ ← FAVORITES                     │
├─────────────────────────────────┤
│                                 │
│   ❤️ No favorites yet          │
│                                 │
│   Heart your favorite products  │
│   to quickly re-find them!      │
│                                 │
│   [START BROWSING]              │
│                                 │
│ Suggested favorites:            │
│ [Best Sellers]  [New Items]     │
│                                 │
└─────────────────────────────────┘
```

**Behavior**:
- Show heart icon + message
- Explain how to use favorites (heart icon on products)
- [START BROWSING] → Navigate to Home
- Show suggestions below

---

## 2. Out of Stock States

### 2.1 Product Out of Stock (Home / Search)
**Scenario**: Product is unavailable, but customer is browsing

**Visual**:
```
┌──────────────┐
│              │
│   [Image]    │ ← Semi-transparent (50% opacity)
│              │ ← Semi-transparent overlay: "OUT OF STOCK"
├──────────────┤
│ Onion - 1kg  │
│ ₹45 [Notify] │ ← Button changed from [Add]
└──────────────┘
```

**Behavior**:
- Product image has overlay + "OUT OF STOCK" text
- All prices/details still visible (for reference)
- [Notify Me] button instead of [Add]
- Tap [Notify Me]:
  ```
  "Get notified when this is back in stock?"
  [Notify via Email] [Notify via SMS]
  [NOTIFY ME]
  ```
  - Backend stores notification preference
  - When stock replenished, backend sends notification

---

### 2.2 Product Out of Stock (Detail Screen)
**Scenario**: Customer opened detail screen, but product is now out of stock

**Visual**:
```
┌─────────────────────────────────┐
│ ← PRODUCT               [Share] │
├─────────────────────────────────┤
│                                 │
│        [Product Image]          │ ← Dimmed (50% opacity)
│        ⚠️ OUT OF STOCK          │ ← Red overlay text
│                                 │
│ Onion - Red, Fresh              │
│ ⭐⭐⭐⭐⭐ 4.8 (42 reviews)      │
│                                 │
│ ─────────────────────────────   │
│                                 │
│ This product is temporarily     │
│ out of stock.                   │
│                                 │
│ [NOTIFY ME]  [SIMILAR PRODUCTS] │
│                                 │
│ Customer Reviews:               │
│ ⭐⭐⭐⭐⭐ "Fresh and sweet!"    │
│ (Reviews still visible)         │
│
└─────────────────────────────────┘
```

**Behavior**:
- Image dimmed, overlay shows "OUT OF STOCK"
- [Add to Cart] button replaced with:
  - [NOTIFY ME] → Set notification preference
  - [SIMILAR PRODUCTS] → Show related products
- Show message: "This product is temporarily out of stock"
- Reviews remain visible (for future reference)

---

### 2.3 Cart Item Out of Stock
**Scenario**: Customer had item in cart, but it's now out of stock

**Modal**:
```
┌─────────────────────────────┐
│ ⚠️ Out of Stock             │
├─────────────────────────────┤
│                             │
│ Onion (1kg) is now out of   │
│ stock.                      │
│                             │
│ Would you like to:          │
│ [REMOVE]  [KEEP ANYWAY]     │
│                             │
│ Similar products:           │
│ • Onion (500g) - ₹25       │
│ • Garlic - ₹40              │
│                             │
└─────────────────────────────┘
```

**Behavior**:
- Show modal on cart load
- [REMOVE] → Delete item from cart, show undo toast
- [KEEP ANYWAY] → Keep in cart, checkout will fail (re-check at payment)
- Show suggestions for similar products

---

### 2.4 Checkout Out of Stock
**Scenario**: User reaches checkout, but an item is now out of stock

**Modal**:
```
┌─────────────────────────────┐
│ ✗ CHECKOUT CANCELLED        │
├─────────────────────────────┤
│                             │
│ Onion (1kg) is out of stock │
│ and cannot be ordered.      │
│                             │
│ Please update your cart.    │
│                             │
│ [← BACK TO CART]            │
│                             │
│ Suggested alternatives:     │
│ • Onion (500g) - ₹25       │
│ • Potato - ₹35              │
│                             │
└─────────────────────────────┘
```

**Behavior**:
- Show clear error: "Item out of stock, can't checkout"
- [← BACK TO CART] → Return to cart for adjustment
- Highlight problematic item in cart
- Show alternatives

---

## 3. Offline States

### 3.1 No Network Connection
**Scenario**: App has no internet (WiFi or cellular)

**Visual**:
```
┌─────────────────────────────────┐
│ Home                            │
├─────────────────────────────────┤
│                                 │
│ ⚠️ You're Offline              │
│                                 │
│ Browsing cached products only. │
│ Some features may be limited.  │
│                                 │
│ [RETRY CONNECTION]              │
│                                 │
├─────────────────────────────────┤
│                                 │
│ SAVED PRODUCTS (from cache):    │
│ [Product 1] [Product 2]         │
│ [Product 3]                     │
│                                 │
│ (All other interactive features │
│  are disabled)                  │
│
└─────────────────────────────────┘
```

**Behavior**:
- Show banner at top: "⚠️ You're offline. Some features are limited."
- Display cached home screen (products from last sync)
- Disable:
  - Adding to cart (or queue locally)
  - Searching (no API call)
  - Checkout
  - Order tracking
- Allow:
  - Browsing cached products
  - Reading order history (if cached)
- [RETRY CONNECTION] → Attempt network reconnect

**What's Cached**:
- Last 50 viewed products
- Product images (thumbnails)
- Home screen products
- Order history (last 10 orders)
- Wallet balance (may be stale)

---

### 3.2 Slow Network / Timeout
**Scenario**: Network is very slow, requests timeout

**Behavior**:
- Show: "Connecting..." → after 5s → "Connection timeout. Retry?"
- [RETRY] → Retry request
- [CANCEL] → Go back
- No operation proceeds if timeout

**Per Screen**:
- **Search**: "Searching..." spinner → timeout after 5s
- **Add to Cart**: Queue locally, sync when online
- **Checkout**: Block checkout if network unavailable
- **Order Tracking**: Show "Couldn't fetch updates. Retry?"

---

### 3.4 API Error Responses
**Scenario**: Backend returns error (500, auth error, etc.)

**Generic Error Modal**:
```
┌─────────────────────────────┐
│ ✗ Something Went Wrong      │
├─────────────────────────────┤
│                             │
│ We encountered an error.    │
│ Please try again later.     │
│                             │
│ Error Code: 500             │
│ (for support)               │
│                             │
│ [RETRY]  [GO HOME]          │
│                             │
└─────────────────────────────┘
```

**Specific Errors**:
| Error Code | Message | Action |
|-----------|---------|--------|
| 400 | Invalid request | Check input, show field error |
| 401 | Unauthorized | Re-login |
| 403 | Access denied | Show message, go home |
| 404 | Not found | Product may have been removed |
| 429 | Too many requests | Wait, then retry |
| 500 | Server error | Retry, or contact support |
| Network timeout | Connection timeout | Retry or go offline mode |

---

## 4. Rare States

### 4.1 Duplicate Order Attempt
**Scenario**: Payment succeeded, but user taps "Pay" again before confirmation screen appears

**Prevention** (Client-side):
- Disable [Confirm & Pay] button during processing
- Show "Processing payment..." overlay blocking all input
- No double-tap possible

**Recovery** (If somehow triggered):
- Backend (Razorpay webhook handler) is idempotent
- Duplicate payment rejected
- Show modal: "Your payment is already being processed. Please wait."

---

### 4.2 Partial Order Placed
**Scenario**: User completes payment, but network drops before order confirmation

**Recovery**:
- Backend still receives Razorpay webhook
- Order confirmed in database
- User's next app open:
  - Check for unconfirmed orders
  - Sync with backend
  - Show: "Order ORD-123 placed! Check status in Order History"

---

### 4.3 Session Expired During Checkout
**Scenario**: User's Firebase token expired mid-checkout

**Prevention**:
- Refresh token before checkout (implicit in SDK)
- Re-authenticate if needed

**Recovery**:
- Modal: "Session expired. Please log in again."
- [LOG IN]  → Re-auth, cart persists
- [← BACK] → Go to home, cart persists

---

### 4.4 Product Becomes Unavailable During Checkout
**Scenario**: Product discontinued mid-checkout (rare admin action)

**Modal**:
```
┌─────────────────────────────┐
│ ⚠️ Product Removed           │
├─────────────────────────────┤
│                             │
│ Onion is no longer available│
│ for ordering.               │
│                             │
│ [← BACK TO CART]            │
│                             │
└─────────────────────────────┘
```

**Behavior**:
- Cancel checkout
- Remove item from cart
- Show notification
- Allow removal or substitution

---

### 4.5 Price Spike During Checkout
**Scenario**: Product price increased significantly between cart and checkout

**Modal** (If price increased >20%):
```
┌─────────────────────────────┐
│ ⚠️ Price Updated             │
├─────────────────────────────┤
│                             │
│ Onion (1kg):                │
│ was ₹45 → now ₹60           │
│                             │
│ Proceed with new price?     │
│ [CANCEL]  [PROCEED]         │
│                             │
└─────────────────────────────┘
```

**Behavior**:
- Alert customer to price change
- [CANCEL] → Back to cart (no payment)
- [PROCEED] → Continue with new price

---

## 5. Loading States (Skeleton Loaders)

**Never Use**:
- Circular spinners / progress indicators
- Percentage loading bars
- "Loading X%" text

**Always Use**:
- Skeleton loaders (animated placeholder shapes)
- Shimmer effect (moving gradient)

**Examples**:

### Home Screen Loading
```
┌──────────────┬──────────────┐
│ [Skeleton]   │ [Skeleton]   │  ← Grey placeholder
│              │              │  ← Animated shimmer
├──────────────┼──────────────┤
│ [Skeleton]   │ [Skeleton]   │
└──────────────┴──────────────┘
```
- Product card skeletons: 2-3 rows
- Shimmer animation: 1.5s loop

### Product Detail Loading
```
┌─────────────────────────────┐
│ [Skeleton Image, 50% height]│
├─────────────────────────────┤
│ [Skeleton Title Line]       │  ← Short grey line
│                             │
│ [Skeleton Rating]           │  ← Short grey line
│                             │
│ [Skeleton Description]      │  ← Multiple short lines
│ [Skeleton Description]      │
│                             │
│ [Skeleton Button]           │
│                             │
└─────────────────────────────┘
```

### Cart Loading
```
┌──────────────────────────────┐
│ [Skeleton Item 1]            │
│                              │
│ [Skeleton Item 2]            │
│                              │
│ ────────────────────────     │
│ [Skeleton Summary]           │
│ [Skeleton Summary]           │
│                              │
│ [Skeleton Button]            │
└──────────────────────────────┘
```

---

## 6. Error Message Guidelines

### Tone
- **Friendly, not scary**: "Looks like we hit a snag" (not "ERROR 500")
- **Actionable**: Always tell user what to do next
- **Brief**: 1-2 sentences max

### Format
```
[Icon] [Clear Message]

[Action description / Optional help]

[Button 1]  [Button 2]
```

### Examples

**Retry-able Error**:
```
⚠️ Couldn't load products

Check your connection and try again.

[RETRY]  [← HOME]
```

**Input Error**:
```
Invalid email address

Please check and try again.

[← BACK]
```

**Insufficient Stock**:
```
Only 5 left in stock

Would you like to reduce quantity?

[YES]  [REMOVE ITEM]
```

---

## 7. Accessibility in Error States

### Color Blind Safe
- Never rely on red/green alone
- Always pair with icon (✓, ✗, ⚠️)
- Use accessible colors

### Screen Reader
- Errors announced automatically
- Error messages in proper semantic tags
- Focus moves to error message (for visibility)

### Keyboard Navigation
- Focus on error modal
- Can dismiss with Escape key
- Action buttons tab-focusable

---

## 8. Edge Case Checklist

Before shipping, verify:
- [ ] Empty home screen (new user)
- [ ] Empty search results
- [ ] Empty cart
- [ ] No order history
- [ ] Out of stock product (detail, cart, checkout)
- [ ] Offline browsing works
- [ ] Slow network handled gracefully
- [ ] API errors show friendly messages
- [ ] Skeleton loaders used (never spinners)
- [ ] Session expiry handled
- [ ] Price changes detected
- [ ] Duplicate payment prevented
- [ ] Error messages are accessible
- [ ] All modals can be dismissed
- [ ] Helpful suggestions provided in empty states

---

## End of Edge Cases & Empty States Specification

Graceful degradation and clear error messaging ensure Fufaji feels robust and user-friendly, even in unusual situations.
