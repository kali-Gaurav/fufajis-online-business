# Customer Journey Audit: Login to Order Confirmation

## 1. Authentication (Login / Signup)
**Current Flow:**
- Users land on `LoginScreen` (`login_screen.dart`), which features a single-scroll layout avoiding keyboard overflow.
- Security check: Root/jailbreak detection logs events and displays warnings.
- Login Options: Google, Apple, Phone (OTP), and Guest Mode.
- Google/Apple sign-ins pass the `selectedRole` and authenticate via `AuthProvider`.
- Phone login validates the input, calls `sendOTP`, and navigates to the OTP screen (`/otp/:contact`).

**Pain Points & Friction:**
- No direct signup separation; it relies on the provider to handle new vs. returning users.
- A failed Google/Apple login triggers a Snackbar or Dialog but doesn't auto-recover gracefully. 
- Passing `selectedRole` as a URL query parameter (`?role=...`) in GoRouter can be brittle if URL encoding/decoding fails.

## 2. Product Browsing / Home Screen
**Current Flow:**
- `HomeScreen` acts as a single storefront (not a marketplace).
- Adapts to user type: standard users see a rich layout (offers, quick actions, flash sales), while elderly users see a simplified "Smart Kitchen" mode with large voice order buttons.
- Features real-time shop status (open/closed) and pinned search/location header.

**Pain Points & Friction:**
- Extensive usage of nested slivers and timers (e.g., search hints rotating every 3s) can cause unnecessary rebuilds and affect scrolling performance.
- Reliance on `productProvider.refreshProducts()` via a swipe-to-refresh might not handle pagination properly if the product catalog grows large.

## 3. Cart Management
**Current Flow:**
- Managed via `CartProvider` (`cart_provider.dart`) and displayed in `CartScreen`.
- Features swipe-to-delete, minimum order progress bar for free delivery, and an AI-driven up-sell slider ("Complete Your Basket").
- Cart freezing mechanism implemented (`_cartFrozen`) with a 30-second auto-unfreeze timeout to prevent lock-ups during checkout.
- Item hashing (`_computeItemHash`) verifies cart integrity upon load.

**Pain Points & Friction:**
- The 30-second cart freeze might expire if the user takes too long in the Razorpay checkout flow, leading to potential state mismatch.
- Missing explicit loading indicators for individual item quantity adjustments; users might spam the add/remove buttons.

## 4. Checkout & Order Confirmation
**Current Flow:**
- `CheckoutScreen` uses a 3-step stepper: Address, Payment, Review.
- Dynamically fetches weather alerts to show delivery warnings.
- Re-validates cart inventory via `Supabase RPC` right before payment processing to catch stock changes.
- Orders are processed via `OrderProvider`, recording transactions and pushing local/in-app notifications.

**Pain Points & Friction:**
- `CheckoutScreen` is highly monolithic (over 1,000 lines), making it hard to maintain.
- Inventory revalidation happens via a loop over cart items (`for item in cartItems`). This can be slow and cause N+1 database queries; a bulk RPC call would be much more efficient.
- `Razorpay` state locking (`_isRazorpayActive`) is fragile. If the payment process crashes or gets stuck, the user might be permanently blocked from retrying unless they restart the app.

## Opportunities for "One-Shop Experience" UX Redesign
- **Unified Checkout Sheet:** Instead of a full-screen 3-step stepper, use a persistent bottom sheet for checkout that slides up from the Cart, reducing context switching.
- **Bulk Inventory Validation:** Replace the iterative stock check with a single bulk query to ensure instant checkout transitions.
- **Optimistic UI Updates:** Implement optimistic updates for cart quantities with rollback mechanisms to make the app feel instantly responsive.
- **Seamless Auth:** Move OTP verification into a modal/bottom sheet over the `LoginScreen` instead of a separate page route to keep users grounded in the experience.
