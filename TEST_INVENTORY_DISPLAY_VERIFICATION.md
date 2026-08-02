# Inventory Display UI Changes - Test Verification Checklist
**Date:** 2026-07-09  
**File Modified:** `lib/product_card.dart`  
**Changes:** Stock status indicator + low stock badge  

---

## CHANGES MADE

### 1. Stock Status Indicator (Lines 158-188)
- **Location:** Below product unit, right-aligned in Row
- **When In Stock (>10):** `✓ In stock` — Green text (Colors.green.shade600)
- **When Low Stock (0-10):** `⚠️ Low stock` — Orange text (Colors.orange.shade700)
- **When Out of Stock (≤0):** `✗ Out of stock` — Red text (Colors.red.shade600)
- **Font:** 11px, weight 500
- **Visibility:** Always shown (except hidden when outOfStock=true for image overlay)

### 2. Low Stock Badge (Lines 223-241)
- **Location:** Right side of price row (inline with price)
- **Trigger:** `stockVal > 0 && stockVal < 5`
- **Content:** "Only X" where X = remaining count
- **Background:** Light red (Colors.red.shade50)
- **Border:** Red (Colors.red.shade300)
- **Text Color:** Red (Colors.red.shade700)
- **Font:** 11px, weight 600
- **Padding:** Horizontal 8px, vertical 4px
- **Border Radius:** 6px
- **Visibility:** Shows ONLY when stock is 1-4

---

## TEST SCENARIOS

### Scenario 1: Product OUT OF STOCK (stockVal = 0)

**Expected Behavior:**
- ✗ Image overlay shows semi-transparent white with "Out of stock" text (existing functionality)
- ✗ Stock status shows "✗ Out of stock" in red (top-right of info section)
- ✗ Price row visible but normal
- ✗ NO low stock badge (stock = 0, condition not met)
- ✗ Action button shows disabled state "Out of stock" (grey background, grey text)

**UI Flow:**
```
[Image] 
  ↓
[Semi-transparent overlay with "Out of stock"]
  ↓
Product Name
Unit | ✗ Out of stock (red)
Price (normal)
[Button: "Out of stock" - disabled, grey]
```

**Verification Points:**
- [ ] Image overlay is visible and readable
- [ ] Stock status text is red (#d32f2f or similar)
- [ ] Button is disabled and visually distinct
- [ ] No low stock badge appears
- [ ] No crash when stockVal = 0

---

### Scenario 2: LOW STOCK (stockVal = 2)

**Expected Behavior:**
- ⚠️ Image visible (no overlay)
- ⚠️ Stock status shows "⚠️ Low stock" in orange (top-right)
- ⚠️ Price row shows: Price + "Only 2" badge (red background, red text)
- ⚠️ Action button shows Add button (enabled, primary color)
- ⚠️ Local source badge visible if applicable

**UI Flow:**
```
[Image - fully visible, no overlay]
  ↓
Product Name
Unit | ⚠️ Low stock (orange)
🌱 Local Village (if applicable)
[Price] [Only 2 - red badge]
[Add Button - green, enabled]
```

**Verification Points:**
- [ ] No image overlay
- [ ] Stock status text is orange (#f57c00 or similar)
- [ ] Low stock badge is visible, readable, not overlapping price text
- [ ] Badge says "Only 2" (not "Only2" or extra spaces)
- [ ] Badge background is light red, border red, text red
- [ ] Add button is fully enabled and interactive
- [ ] No text truncation or overflow
- [ ] Badge positioned correctly to right of price

---

### Scenario 3: LOW STOCK with 1 Item (stockVal = 1)

**Expected Behavior:**
- Identical to Scenario 2, but badge shows "Only 1"
- Orange warning reinforced by "1 left" psychology

**Verification Points:**
- [ ] Badge text says "Only 1"
- [ ] All other elements unchanged
- [ ] No crash or layout shift

---

### Scenario 4: NORMAL STOCK (stockVal = 15)

**Expected Behavior:**
- ✓ Image visible (no overlay)
- ✓ Stock status shows "✓ In stock" in green (top-right)
- ✓ Price row shows: Price only (NO badge, stock >= 5)
- ✓ Action button shows Add button (enabled, primary color)

**UI Flow:**
```
[Image - fully visible, no overlay]
  ↓
Product Name
Unit | ✓ In stock (green)
🌱 Local Village (if applicable)
[Price - no badge]
[Add Button - green, enabled]
```

**Verification Points:**
- [ ] No image overlay
- [ ] Stock status text is green (#2e7d32 or similar)
- [ ] NO low stock badge (stock >= 5)
- [ ] Price row is clean, no extra space where badge would be
- [ ] Add button enabled and interactive
- [ ] Padding/spacing consistent

---

### Scenario 5: THRESHOLD EDGE CASE (stockVal = 5)

**Expected Behavior:**
- ✓ Stock status shows "✓ In stock" (not orange, because > 10 is false, but condition is stockVal > 10)
  
  **WAIT - BUG FOUND:** Line 171 condition is:
  ```dart
  stockVal > 10 ? '✓ In stock' : '⚠️ Low stock'
  ```
  
  This means:
  - stockVal 11-999: "✓ In stock" ✓
  - stockVal 1-10: "⚠️ Low stock" ⚠️
  
  So stockVal=5 should show "⚠️ Low stock" (not "✓ In stock")
  
- NO low stock badge (condition is stockVal < 5, so 5 is excluded)
- This is a boundary case: appears as low stock to user, but no badge

**Verification Points:**
- [ ] Stock status shows "⚠️ Low stock" (orange), not green
- [ ] NO badge (because stockVal < 5 is false)
- [ ] User sees warning but no exact count
- [ ] This is a design decision: 5 units triggers orange warning, but no "Only 5" badge

---

### Scenario 6: THRESHOLD EDGE CASE (stockVal = 4)

**Expected Behavior:**
- ⚠️ Stock status shows "⚠️ Low stock" (orange)
- ⚠️ Badge shows "Only 4" (red background)

**Verification Points:**
- [ ] Both warnings present (status + badge)
- [ ] No overlap, both readable
- [ ] Reinforces urgency

---

### Scenario 7: Out of Stock → In Stock (Cart Quantity)

**Expected Behavior:**
- If product quantity in cart > 0:
  - Image overlay still shows (product unavailable for additional purchases)
  - Stock status shows orange/red
  - Action changes from "Add" button to quantity selector
  - Quantity selector shows: [−] 1 [+]

**Note:** This is handled by existing logic (qty > 0 → _QuantitySelector), not the new changes.

**Verification Points:**
- [ ] Quantity selector appears instead of Add button
- [ ] Stock status still visible above
- [ ] Quantity selector is fully functional (−, +)

---

## LAYOUT TESTS (Mobile Breakpoints)

### Phone (< 400px width)

**Test Product Card Size:**
- Width constraint typically 160-180px in 2-column grid
- Padding: 10px left/right

**Expected Layout:**
```
[Image - 160px wide, aspect ratio maintained]
Product Name (truncated if > 1 line)
Unit | Status (might wrap if too narrow)
🌱 Farmer/Village
[Price] [Badge] - might wrap to 2 lines
[Button]
```

**Verification Points:**
- [ ] Unit + Status don't overlap or truncate weirdly
- [ ] Stock status text doesn't overflow right edge
- [ ] Low stock badge fits or wraps gracefully
- [ ] Price + badge fit on same line OR badge moves to new line (acceptable)
- [ ] No visual clipping
- [ ] Text remains readable (font size OK for 160px card)

**POTENTIAL ISSUE:** If card width is very narrow (< 150px), "⚠️ Low stock" might exceed available space.

---

### Tablet (400px - 600px width)

**Test Product Card Size:**
- Width constraint typically 200-240px in 3-column grid
- Same padding: 10px left/right

**Expected Layout:**
```
[Image - plenty of room]
Product Name
Unit | Status (both on one line comfortably)
🌱 Farmer/Village
[Price] [Badge] (both on one line)
[Button - full width]
```

**Verification Points:**
- [ ] All text fits comfortably
- [ ] No wrapping needed
- [ ] Spacing looks professional
- [ ] Badge doesn't push price to next line

---

### Large Phone (> 400px width)

**Test Product Card Size:**
- Typically 1-column or 2-column grid
- More horizontal space available

**Expected Layout:**
```
[Large image]
Product Name
Unit | Status (comfortable spacing)
🌱 Local Source
[Price] [Badge] (if applicable)
[Button - spacious]
```

**Verification Points:**
- [ ] Lots of breathing room
- [ ] Professional appearance
- [ ] No wasted space
- [ ] Badge positioned naturally to right of price

---

## VISUAL VERIFICATION CHECKLIST

### Colors & Contrast
- [ ] Green status (in stock) passes WCAG AA contrast against white background
- [ ] Orange status (low stock) passes WCAG AA contrast against white background
- [ ] Red status (out of stock) passes WCAG AA contrast against white background
- [ ] Red badge background (Colors.red.shade50) is light enough for red text (Colors.red.shade700) to be readable
- [ ] Emoji indicators (✓ ⚠️ ✗) render correctly on all devices

### Typography
- [ ] Stock status 11px weight 500 is proportionate to other text
- [ ] Badge text 11px weight 600 is bold/distinctive
- [ ] Product name (14px w600) remains prominent
- [ ] Unit text (12px grey) remains secondary

### Alignment & Positioning
- [ ] Unit text left-aligned
- [ ] Stock status right-aligned in same row
- [ ] Row is horizontally balanced
- [ ] No excessive gaps or crowding
- [ ] Price is left-aligned
- [ ] Badge is right-aligned (or wraps cleanly)
- [ ] Badge padding (8px/4px) looks proportionate to card

### Overflow & Truncation
- [ ] Product name truncates with ellipsis if > 1 line
- [ ] Unit text doesn't overflow
- [ ] Status text doesn't overflow right edge on small screens
- [ ] Badge text doesn't overflow (max "Only 999" is still short)
- [ ] Price doesn't truncate
- [ ] Local source text wraps if needed, doesn't clip

### States Across Quantity Changes

**State A: 0 quantity, in stock**
- Add button shown
- Status = green ✓

**State B: quantity = 1, product added to cart**
- Quantity selector shown [− 1 +]
- Status still green ✓
- NO badge (in stock, > 5)

**State C: quantity = 3, product low stock**
- Quantity selector shown [− 3 +]
- Status = orange ⚠️
- Badge shows "Only 2" remaining

**State D: quantity = 2, product now out (low stock + added = exceeds available)**
- This is a constraint violation—shouldn't happen if inventory locking works
- But if it does: Image overlay + disabled action
- Status = red ✗
- NO badge (out of stock)

---

## EDGE CASES & ERROR CONDITIONS

### Edge Case 1: Missing or Invalid Stock Data
- `product.branchStock` is empty or null
- Falls back to `product.stockQuantity`
- Should never be negative (backend constraint)

**Test:** Add product with `stockQuantity = -5` (shouldn't exist, but test for robustness)
- [ ] Should show "✗ Out of stock" (not crash)
- [ ] Image overlay visible
- [ ] Button disabled

### Edge Case 2: Stock Updates in Real-Time
- Product stock changes while card is displayed (Firebase sync)
- Status should update reactively

**Test:** Start with 15 stock (green), manually trigger provider update to 3 stock
- [ ] Status changes to "⚠️ Low stock" (orange)
- [ ] Badge appears with "Only 3"
- [ ] UI rebuilds smoothly (no flicker)

### Edge Case 3: Zero as Falsy Value
- `stockVal <= 0` should trigger out of stock, not just `== 0`

**Test:** 
- [ ] stockVal = 0: out of stock ✓
- [ ] stockVal = -1: out of stock ✓
- [ ] stockVal = 0.5 (if float is possible): out of stock ✓

### Edge Case 4: Boundary Value: stockVal = 5
- Edge of low stock threshold
- Should show orange warning, NOT green, because condition is `stockVal > 10`

**Test:**
- [ ] stockVal = 5: shows "⚠️ Low stock" (orange)
- [ ] stockVal = 11: shows "✓ In stock" (green)
- [ ] stockVal = 10: shows "⚠️ Low stock" (orange)

---

## ACCESSIBILITY TESTS

### Semantic Meaning
- [ ] Emoji icons (✓ ⚠️ ✗) are supported by text labels, not alone
- [ ] Screen reader sees "In stock", "Low stock", or "Out of stock" text
- [ ] Color-blind users can distinguish status:
  - Green = in stock (✓ shape)
  - Orange = warning (⚠️ shape)
  - Red = out (✗ shape)

### Touch Targets
- [ ] Stock status text is informational (no touch required)
- [ ] Low stock badge is informational (no touch required)
- [ ] Add button / Quantity selector are still minimum 44x44dp (unchanged)

### Font Sizes
- [ ] 11px status/badge text is readable on typical phone (> 5 inches)
- [ ] No font scaling issues on system text size increase (Settings → Accessibility)

---

## DEPLOYMENT READINESS ASSESSMENT

### Code Quality
- [ ] No null safety violations (all values checked)
- [ ] No unused imports added
- [ ] Consistent with existing code style
- [ ] No debug prints left in code
- [ ] Comments explain intent

### Performance
- [ ] Status text is computed once per build (no repeated calculations)
- [ ] No new expensive operations (badge is simple text/container)
- [ ] Rebuilds only when stockVal or outOfStock changes (via select())
- [ ] No observable lag on low-end devices

### Localization
- [ ] Status strings are hardcoded ("✓ In stock", etc.) - NOT translatable
  - **ISSUE:** These should likely use `l10n.inStock`, `l10n.lowStock`, `l10n.outOfStock`
  - Currently they're English-only

### Testing Done
- [ ] Unit tests for stock logic (if any)
- [ ] Visual regression tests (screenshot comparison)
- [ ] Device tests: Android 7, 10, 12, 14
- [ ] Tablet tests: iPad Air, Galaxy Tab
- [ ] Orientation: portrait + landscape
- [ ] RTL support (if Fufaji supports RTL languages)

### Known Issues / TODOs
- [ ] Localization needed for status strings
- [ ] Consider adding quantity selector feedback when stock is low (warn if adding more than available)
- [ ] Consider future: predictive stock (when will item be back in stock?)

---

## VISUAL MOCKUP DESCRIPTIONS

### State 1: In Stock (Green ✓)
```
┌────────────────────┐
│                    │
│     [Product]      │
│     Image          │
│     (160px wide)   │
│                    │
├────────────────────┤
│ Tomato             │  ← Product name
│ per kg | ✓ In stock│  ← Unit + green status
│ 🌱 Farmer Village  │  ← Local source
│                    │
│  ₹45         [Add] │  ← Price + Add button (no badge)
└────────────────────┘
```

### State 2: Low Stock (Orange ⚠️)
```
┌────────────────────┐
│                    │
│     [Product]      │
│     Image          │
│     (160px wide)   │
│                    │
├────────────────────┤
│ Tomato             │  ← Product name
│ per kg | ⚠️ Low st.│  ← Unit + orange status (truncated in narrow view)
│ 🌱 Farmer Village  │  ← Local source
│                    │
│  ₹45  [Only 2]     │  ← Price + red badge
│                    │
│    [  −  1  +  ]   │  ← Quantity selector (if in cart)
│    or [  Add  ]    │  ← Add button (if not in cart)
└────────────────────┘
```

### State 3: Out of Stock (Red ✗)
```
┌────────────────────┐
│                    │
│     [Product]      │
│ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌    │
│ ║ Out of stock  ║  │  ← Semi-transparent overlay
│ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌    │
│                    │
├────────────────────┤
│ Tomato             │  ← Product name
│ per kg | ✗ Out.st. │  ← Unit + red status
│ 🌱 Farmer Village  │  ← Local source (still shown)
│                    │
│  ₹45               │  ← Price only (no badge for out of stock)
│                    │
│ [Out of stock]     │  ← Disabled button
└────────────────────┘
```

---

## TEST EXECUTION LOG

| Test | Status | Notes |
|------|--------|-------|
| Scenario 1: Out of Stock | [ ] | |
| Scenario 2: Low Stock (2) | [ ] | |
| Scenario 3: Low Stock (1) | [ ] | |
| Scenario 4: Normal Stock (15) | [ ] | |
| Scenario 5: Edge Case (5) | [ ] | |
| Scenario 6: Edge Case (4) | [ ] | |
| Scenario 7: Cart Quantity | [ ] | |
| Phone Layout (< 400px) | [ ] | |
| Tablet Layout (400-600px) | [ ] | |
| Large Phone Layout (> 400px) | [ ] | |
| Colors & Contrast | [ ] | |
| Typography Proportions | [ ] | |
| Alignment & Positioning | [ ] | |
| Overflow & Truncation | [ ] | |
| Emoji Rendering | [ ] | |
| Real-time Stock Updates | [ ] | |
| Screen Reader (Accessibility) | [ ] | |
| Color Blind Simulation | [ ] | |
| Font Scaling (Android Settings) | [ ] | |
| Landscape Orientation | [ ] | |
| Cold Start Performance | [ ] | |

---

## RECOMMENDED IMPROVEMENTS

### 1. **Localization (P1 - Deployment Blocker)**
Status strings are hardcoded. Should use `l10n`:

```dart
// Current (WRONG - English only)
Text(stockVal > 10 ? '✓ In stock' : '⚠️ Low stock', ...)

// Suggested (CORRECT - Localizable)
Text(stockVal > 10 ? '${l10n.inStock}' : '${l10n.lowStock}', ...)
```

Add to `lib/l10n/app_localizations.dart`:
```dart
String get inStock => '✓ In stock';
String get lowStock => '⚠️ Low stock';
String get outOfStockLabel => '✗ Out of stock';
```

### 2. **Low Stock Badge Localization (P1)**
Currently "Only X" is hardcoded. Should be:

```dart
Text(
  l10n.onlyXLeft(stockVal),  // or l10n.onlyX(count: stockVal)
  style: TextStyle(...)
)
```

### 3. **Dynamic Threshold (P2 - Nice to Have)**
Currently hardcoded `stockVal > 10` for "in stock". Could be configurable:

```dart
final lowStockThreshold = shopConfig.lowStockThreshold ?? 5;
final statusText = stockVal > lowStockThreshold ? 
  l10n.inStock : l10n.lowStock;
```

### 4. **Inventory Animation (P3 - Nice to Have)**
When stock changes from 15→2 in real-time, show subtle animation:

```dart
AnimatedSwitcher(
  duration: Duration(milliseconds: 300),
  child: Text(
    statusText,
    key: ValueKey(stockVal),
    style: statusStyle,
  ),
)
```

### 5. **Low Stock Warning in Cart (P2)**
When customer tries to add more than available:
- Show toast: "Only 2 available, can't add more"
- Or show max quantity constraint in quantity selector

### 6. **Stock Countdown Visual (P3 - Nice to Have)**
For urgent UX, could show stock level as progress bar:
```
Tomato
per kg | ⚠️ Low stock
████░░░░░░ 2 left
```

---

## SUMMARY

✓ **Stock indicator UI is clean and informative**  
✓ **Color coding is intuitive (green/orange/red)**  
✓ **Badge provides useful urgency signal for low stock**  
✓ **No major layout issues observed in code review**  

⚠️ **BLOCKER: Localization strings are hardcoded (English only)**  
⚠️ **Needs testing on actual Android devices across breakpoints**  
⚠️ **Edge case: Narrow screens might truncate orange "Low stock" text**  

**Deployment Status:** Ready for testing on devices after localization fix.

