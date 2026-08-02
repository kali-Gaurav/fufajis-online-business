# Fufaji Customer App: Interaction & Animation Specification
## Micro-Interactions for Premium Feel

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec

---

## 1. Core Animation Principles

### Duration
- **Quick interactions** (button press, checkbox): 150-200ms
- **Navigation**: 300ms
- **Expansions/Collapsions**: 250ms
- **Success/Celebration**: 1.5-2s
- **Never instant**: Feels broken
- **Never slow** (>500ms): Feels sluggish

### Easing
- **Standard Curve**: `Cubic(0.4, 0.0, 0.2, 1.0)` (Material Design standard)
- **Entry (slow start)**: `Cubic(0.0, 0.0, 0.2, 1.0)`
- **Exit (fast end)**: `Cubic(0.4, 0.0, 1.0, 1.0)`
- **Custom**: No bouncing/overshooting (feels toy-like)

### Principles
- Animations should be *felt*, not seen
- Every animation serves a purpose (feedback, guidance, delight)
- No gratuitous motion (respect `prefers-reduced-motion` system setting)
- Consistent timing across all interactions

---

## 2. Interaction Specifications

### 2.1 Add to Cart (Button Press)

**Trigger**: User taps "Add" button on product card

**Animation Sequence** (Total: 200ms):
1. **Button Press Down** (0-50ms):
   - Scale: 100% → 95%
   - Opacity: 100% → 90%
   - Feedback: Haptic pulse (light vibration)

2. **Button Release & Bounce** (50-150ms):
   - Scale: 95% → 105% → 100%
   - Color: Brand Green → Darker Green → Brand Green
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

3. **Toast Notification** (Simultaneous with bounce):
   - Slide in from bottom: -60px → 0px (100ms)
   - Text: "✓ Added to cart"
   - Auto-dismiss: 3s (fade out last 200ms)
   - No sound (respect system mute)

4. **Cart Badge Update** (Simultaneous):
   - Number increments: `2` → `3`
   - Scale: 100% → 120% → 100%
   - Color flash: Brief highlight (50ms)

**Haptic Feedback**:
- Light vibration on tap (system default)
- No sound feedback (respects mute switch)

**Visual Feedback**:
- Button color changes provide immediate confirmation
- Toast message confirms action
- Cart badge update shows global state change

---

### 2.2 Quantity Control (Increment/Decrement)

**Trigger**: User taps [-] or [+] button

**Animation Sequence** (Total: 200ms):
1. **Button Press** (0-50ms):
   - Same as "Add to Cart" button press

2. **Number Change Animation** (50-150ms):
   - Old number fades out + slides up: opacity 100% → 0%, y: 0 → -10px
   - New number fades in + slides down: opacity 0% → 100%, y: 10px → 0
   - Duration: 100ms
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

3. **Price Update** (Simultaneous):
   - Subtotal updates smoothly
   - Brief color highlight (yellow/green) to draw attention (100ms)

**Total Price Re-calculation**:
- Show updated total instantly
- Highlight change if price differs significantly (>₹10)

**Edge Cases**:
- **At Minimum (qty=1, minus pressed)**: 
  - Button press feedback, but no change
  - Show subtle toast: "Minimum quantity is 1"
  
- **At Maximum (qty=max, plus pressed)**:
  - Button press feedback, but no change
  - Show subtle toast: "Maximum available: 5"

---

### 2.3 Variant Selection (Radio Button Change)

**Trigger**: User taps variant (e.g., different weight)

**Animation Sequence** (Total: 250ms):
1. **Variant Card Highlight** (0-150ms):
   - Selected variant: Background highlights with brand green (10% opacity)
   - Border: Becomes 2px brand green
   - Non-selected variants: Fade to 50% opacity
   - Easing: Cubic(0.0, 0.0, 0.2, 1.0)

2. **Price Update Animation** (100-250ms):
   - Price re-calculates
   - Display new total with brief color highlight
   - Highlight: 2-3 second glow effect (yellow/orange)

3. **Quantity Reset** (If applicable):
   - If user changes variant, reset quantity to 1
   - Show animation: fade out old quantity, fade in 1
   - Duration: 100ms

**Ripple Effect**:
- Material Design ripple on selected variant (50ms fade)
- Gives tactile confirmation

---

### 2.4 Cart Item Swipe-to-Delete

**Trigger**: User swipes item left in cart

**Animation Sequence** (Total: 300ms):
1. **Swipe Detection** (0-100ms):
   - Drag item left
   - Show red background emerging
   - Show "Delete" text in red

2. **Release & Confirm** (100-200ms):
   - If swipe > 50% of item width:
     - Item slides fully left (off-screen): -x movement to full-width
     - Item fades out simultaneously
     - Duration: 200ms
   - If swipe < 50%:
     - Item snaps back to origin
     - Duration: 150ms

3. **List Reorganization** (200-300ms):
   - Items below the deleted item slide up
   - Close gap (20ms per item)
   - Cart summary recalculates with animation

**Confirmation Option**:
- Show undo toast for 5s after deletion
- Tap "Undo" → item slides back to position
- Auto-dismiss after 5s

---

### 2.5 Checkout Step Transitions

**Trigger**: User taps "Next" button at each checkout step

**Animation Sequence** (Total: 300ms):
1. **Current Screen Exit** (0-150ms):
   - Slide out to left: x position 0 → -100% of screen width
   - Opacity: 100% → 0%
   - Easing: Cubic(0.4, 0.0, 1.0, 1.0) (accelerate)

2. **Next Screen Entry** (100-300ms):
   - Slide in from right: x position +100% → 0
   - Opacity: 0% → 100%
   - Easing: Cubic(0.0, 0.0, 0.2, 1.0) (decelerate)

3. **Form Reset** (Simultaneous):
   - Input fields clear (if not pre-filled)
   - Focus moves to first input field
   - Virtual keyboard shows (on mobile)

**Backward Navigation**:
- If user taps "Back" → reverse animation (slides back to right)
- Same duration and easing

**Progress Indicator**:
- Step indicator updates: 1 → 2 → 3
- Dot animation: Fade and scale up
- Duration: 200ms

---

### 2.6 Payment Processing

**Trigger**: User taps "Confirm & Pay"

**Animation Sequence** (Total: Variable, 1-3s):
1. **Button Disable & Loading** (0-300ms):
   - Button text fades to empty
   - Loading spinner appears (Material circular spinner)
   - Button color dims slightly

2. **Processing Screen** (Full-screen overlay, 1-3s):
   - Show "Processing your payment..." text
   - Animated card/UPI icon (optional)
   - No interaction allowed (spinner blocks)

3. **On Success** (300-2000ms):
   - Spinner transitions to checkmark (Lottie animation, 800ms)
   - Background flashes green (100ms)
   - Confetti animation starts (Lottie, 1.5s)
   - Message: "✅ Payment Successful!"
   - Auto-advance to confirmation screen after 1.5s

4. **On Failure** (300-1000ms):
   - Spinner transitions to X icon (Lottie, 500ms)
   - Background flashes red (100ms)
   - Error modal slides up with message
   - Retry button becomes active

**Celebration Animation** (Success):
- Lottie: Confetti falling (2s loop, once)
- Sound: Optional subtle chime (respect mute)
- Haptic: Three success pulses (50ms each, 100ms apart)

---

### 2.7 Order Tracking - Real-Time Updates

**Trigger**: Order status changes (e.g., "Packed" → "Shipped")

**Animation Sequence** (Total: 400ms):
1. **Old Status Fade Out** (0-150ms):
   - Current status icon opacity: 100% → 0%
   - Current status text opacity: 100% → 0%

2. **New Status Fade In** (150-400ms):
   - New status icon appears and scales: 0% → 100%
   - New status text appears: opacity 0% → 100%
   - Timeline dot highlights: Brief color flash

3. **Timeline Update** (0-400ms):
   - Completed status dot: changes to checkmark icon + green color
   - Arrow to next step: Animates (draws line, 300ms)

4. **Rider Location Update** (Continuous):
   - Map updates smoothly (no jumping)
   - Marker smoothly moves to new location (300ms)
   - Distance text updates: Brief highlight (100ms)

**No Frequent Polling**:
- Updates only when Firestore data changes
- Prevents jank from constant redraws

---

### 2.8 Notification Toast

**Trigger**: System messages (added to cart, payment failed, delivery confirmed, etc.)

**Animation Sequence** (Total: Auto-dismiss in 3-5s):
1. **Entrance** (0-200ms):
   - Slide in from bottom: y position +60px → 0
   - Opacity: 0% → 100%
   - Easing: Cubic(0.0, 0.0, 0.2, 1.0)

2. **Display** (200ms-2.8s):
   - Static position
   - No movement

3. **Exit** (2.8-3s):
   - Fade out: opacity 100% → 0%
   - Optional: Slide down slightly

**Toast Types**:
- **Success** (green): ✓ message (light haptic)
- **Error** (red): ✗ message (error sound optional)
- **Info** (blue): ℹ️ message (no sound)
- **Warning** (orange): ⚠️ message (alert sound optional)

**Stacking**:
- Multiple toasts: Stack vertically with 8px gap
- Max 3 toasts visible at once
- Oldest auto-dismiss first

---

### 2.9 Search Results Loading

**Trigger**: User types search query → debounce 300ms → API call

**Animation Sequence** (Total: Depends on API response, max 3s):
1. **Input Throttle** (0-300ms):
   - No visual feedback (debouncing)
   - Cursor continues typing

2. **Request Send** (300-500ms):
   - Small spinner appears to right of search bar
   - Input disabled (prevent double-submit)
   - Results section shows skeleton loaders

3. **Results Arrival** (Variable, typically 500-2000ms):
   - Skeleton loaders fade out: opacity 100% → 0%
   - Result cards fade in: opacity 0% → 100%
   - Stagger effect: Each card fades in 50ms apart
   - Total stagger for 10 cards: 500ms

4. **Empty Results**:
   - Skeleton loaders fade out
   - "No results" message fades in
   - Suggestion appears with link to similar product

**Swipe Down to Refresh**:
- Show pull-to-refresh spinner at top (Material style)
- Release → API call
- Results update with fade animation

---

### 2.10 Drawer / Sidebar Navigation

**Trigger**: Tap hamburger menu

**Animation Sequence** (Total: 300ms):
1. **Menu Open**:
   - Drawer slides in from left: -100% → 0%
   - Scrim (background dimming) fades in: opacity 0% → 70% grey
   - Duration: 300ms
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

2. **Menu Close** (Tap scrim or tap menu item):
   - Drawer slides out to left: 0% → -100%
   - Scrim fades out: 70% → 0%
   - Duration: 250ms

3. **Menu Item Selection**:
   - Item highlights: Background tint appears (50ms)
   - Item text scales slightly (95% → 100%, 100ms)
   - Navigate with new screen entering (300ms transition)

---

### 2.11 Bottom Sheet (Filter, Sorting)

**Trigger**: Tap "Filter" or "Sort" button

**Animation Sequence** (Total: 300ms):
1. **Sheet Slide Up**:
   - From bottom: y position +100% screen height → 0%
   - Opacity: 0% → 100%
   - Duration: 300ms
   - Easing: Cubic(0.0, 0.0, 0.2, 1.0)

2. **Scrim Fade In** (Simultaneous):
   - Background dimming: opacity 0% → 60% black
   - Prevents interaction with content behind

3. **Sheet Close** (Tap scrim, swipe down, or tap Close button):
   - Sheet slides down: 0% → +100% screen height
   - Opacity: 100% → 0%
   - Duration: 250ms

4. **Sheet Content Update** (If filters applied):
   - Sheet remains open
   - Apply button briefly highlights
   - Sheet closes automatically (after 200ms)
   - Results update with fade animation

---

### 2.12 Favorite / Like Toggle

**Trigger**: Tap heart icon

**Animation Sequence** (Total: 300ms):
1. **Heart Unfilled → Filled** (0-150ms):
   - Heart scales: 100% → 120% → 100%
   - Color: Grey → Red (Brand red for favorites)
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

2. **Particles** (0-300ms):
   - Small hearts burst outward (5-10 particles)
   - Particles fade out as they travel: opacity 100% → 0%
   - Travel distance: 30-50px outward
   - Duration: 300ms

3. **Count Update** (0-150ms):
   - Favorite count increments: `42` → `43`
   - Text briefly highlights (color flash)

**Reverse Animation** (Filled → Unfilled):
- Heart scales down: 100% → 80% → 100%
- Color fade: Red → Grey
- No particle effect

---

### 2.13 Image Carousel / Gallery

**Trigger**: Tap product image → expands to full-screen carousel

**Animation Sequence** (Total: 300ms):
1. **Image Zoom & Expand** (0-300ms):
   - Start: Original image position, normal size
   - End: Full screen, center
   - Zoom: 100% → 300% (smooth scale)
   - Opacity: 100% → 100% (no fade needed)
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

2. **Controls Fade In** (100-300ms):
   - Close button (X) fades in: top-left
   - Page indicator (dots) fades in: bottom
   - Opacity: 0% → 100%

3. **Swipe Navigation** (Per image transition):
   - Current image slides out to left: 0% → -100%
   - Next image slides in from right: +100% → 0%
   - Duration: 300ms
   - Easing: Cubic(0.4, 0.0, 0.2, 1.0)

4. **Page Indicator Update**:
   - Dot highlights: Old dot fades out, new dot fades in
   - Dot scale: 100% → 120% → 100% (brief pulse)

**Close Animation** (Tap X or swipe down):
- Image shrinks + fades: to original position
- Duration: 250ms
- Return to product detail screen

---

## 3. Micro-Interactions (Subtle, Detailed)

### 3.1 Button Hover States (Web/Tablet)
- Background color shifts 5-10% darker
- Shadow increases slightly (depth effect)
- Cursor becomes pointer
- Duration: 150ms (smooth, not instant)

### 3.2 Input Field Focus
- Border animates: 1px → 2px
- Border color: Grey → Brand Green
- Background: Optional subtle tint (light green)
- Duration: 150ms
- Focus ring appears (accessibility)

### 3.3 Checkbox Animation
- Unchecked → Checked:
  - Border scales: 100% → 110% → 100%
  - Checkmark draws in (optional, 100ms)
  - Background fills: Transparent → Brand Green
  - Duration: 200ms

### 3.4 Dropdown Open Animation
- List items slide down (staggered):
  - Each item appears 30ms apart
  - Opacity: 0% → 100%
  - Y position: -10px → 0px
  - Total duration: 150 + (30 × # items)

### 3.5 Tooltip Appear/Disappear
- Appear: Fade in + slide up (0-150ms)
- Display: 2-3s static
- Disappear: Fade out (100ms)
- Never interrupt user input

---

## 4. Animation Implementation Guide

### Flutter Libraries
- **Lottie**: Pre-built animations (payment success, confetti, celebration)
- **Rive**: Complex interactive animations (optional, future)
- **Built-in**: Positioned, Opacity, Scale, SlideTransition, etc.

### Performance Considerations
- **Max Simultaneous Animations**: 3-4 (avoid jank)
- **Frame Rate**: Target 60fps (monitor with DevTools)
- **Profile on Device**: Always test on real device, not emulator
- **Reduce Motion**: Always check `MediaQuery.of(context).disableAnimations`

### Best Practices
- Use **Curves** for natural motion (not linear)
- **Delay staggering** for lists (50-100ms between items)
- **Haptic feedback** for button presses (light, not strong)
- **Sound effects** optional and mutable (respect system settings)
- **Test on slow devices**: Ensure animations don't feel janky on mid-range phones

---

## 5. Accessibility Considerations

### prefers-Reduced-Motion
All animations must respect system preference:
```dart
final prefs = MediaQuery.of(context);
final duration = prefs.disableAnimations ? Duration.zero : Duration(ms: 300);
```

### Haptic Feedback
- Light feedback: 20-50ms duration
- No feedback on every interaction (causes fatigue)
- Optional, never required for action completion

### Color-Only Feedback
- **Never rely on color changes alone** for state changes
- Always pair color with icon/text/shape changes
- Example: Button press should scale + color change

---

## 6. Animation Checklist

Before shipping:
- [ ] All animations respect `prefers-reduced-motion`
- [ ] No animation longer than 500ms (except celebrations)
- [ ] Haptic feedback is subtle, not overdone
- [ ] All animations are 60fps on real device
- [ ] Toast notifications auto-dismiss (not sticky by default)
- [ ] Loading spinners are skeleton loaders (not progress wheels)
- [ ] No flashing or strobing content
- [ ] Gesture animations are responsive (<150ms feedback)
- [ ] Navigation transitions are consistent (300ms ±50ms)
- [ ] Accessibility is maintained (contrast, focus, labels)

---

## End of Interaction & Animation Specification

This specification ensures Fufaji feels premium, responsive, and delightful. All animations must be implemented via this guide.
