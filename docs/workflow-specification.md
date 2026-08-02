# Workflow Specification: One-Shop Experience Redesign

This document outlines the desired state and new workflows for the Flutter frontend, resolving friction points identified in the Customer Journey Audit.

## 1. Authentication (Login / Signup)
**Goal:** Keep the user grounded on the current screen without routing away.
**New Flow:**
- **Trigger:** User taps "Login/Signup" or attempts to checkout without an active session.
- **Action:** A persistent modal bottom sheet (`AuthBottomSheet`) slides up over the current context (e.g., Cart or Home).
- **State Machine:**
  - `PhoneInputState`: User enters their phone number.
  - `OTPVerificationState`: Seamless transition to a pin-code input view within the same sheet.
  - `SuccessState`: Brief checkmark animation, sheet dismisses, user continues exactly where they left off.
- **Error Handling:** If Google/Apple sign-in fails, a localized error message appears inline within the bottom sheet, avoiding disruptive Snackbars.

## 2. Product Browsing / Home Screen
**Goal:** Improve performance and refine the visual presentation.
**New Flow:**
- **UI:** Implement a clean, modern aesthetic utilizing glassmorphism for sticky headers and smooth hero transitions for product images.
- **State Machine:**
  - `LoadingState`: Shimmer effects instead of circular progress indicators.
  - `LoadedState`: Lazy loading via pagination using a single Supabase query, removing `refreshProducts()` swipe-to-refresh over-fetching.
- **Micro-animations:** Add subtle scale effects to `ProductCard` on tap down.

## 3. Cart Management
**Goal:** Optimistic updates and better state integrity.
**New Flow:**
- **UI:** A persistent, floating "Cart Summary" pill at the bottom of the screen (showing total cost and item count) that expands into a full `CartBottomSheet`.
- **State Machine:**
  - `AddingItemState`: Optimistic UI update. The quantity changes instantly on the screen while the backend syncs in the background. If the sync fails, rollback to previous quantity and show a gentle toast.
  - Remove the brittle 30-second `_cartFrozen` mechanism. Inventory is only frozen once the user explicitly hits "Proceed to Payment".

## 4. Checkout & Order Confirmation
**Goal:** Consolidate the 1,000+ line 3-step stepper into a fluid, unified checkout sheet.
**New Flow:**
- **UI:** The expanded `CartBottomSheet` transitions smoothly into a `CheckoutSheet`.
- **Data Fetching:** 
  - **Bulk Inventory Validation:** Instead of iterating `for item in cartItems`, call a new Supabase RPC (`rpc_validate_cart_inventory`) passing a JSON array of item IDs and quantities. This happens instantly.
- **State Machine:**
  - `AddressSelectionState`: Displays default address. User can tap to change via a small inline picker.
  - `PaymentState`: Integrates Razorpay directly.
  - `OrderProcessingState`: Displays a modern, delightful processing animation.
  - `SuccessState`: Triggers confetti animation and routes to an `OrderSuccessScreen`.
- **Error Handling:** If Razorpay crashes or fails, gracefully return to `PaymentState` without locking the app.
