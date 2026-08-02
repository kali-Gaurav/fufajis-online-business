# Cart & Checkout Specification

## 1. Cart

### Purpose
To display the items the user intends to purchase, allowing them to review, modify quantities, and proceed to checkout, with seamless optimistic UI updates.

### Features
- Real-time cart calculation (subtotal, taxes, delivery fee estimates).
- Optimistic updates for quantity increments/decrements.
- Removal of items with undo snackbar.
- Promocode application entry.

### States
- **Default**: List of items with calculated totals.
- **Updating**: Faded item row when quantity is changed, reverting on failure.
- **Error**: Inline error message if an item is out of stock.

### Buttons
- `+` / `-` Quantity Buttons
- `Remove` Button
- `Apply Coupon` Button
- `Proceed to Checkout` Primary Action Button

### Navigation
- Tap on item: Navigate to Product Detail Screen.
- `Proceed to Checkout`: Opens Authentication Bottom Sheet (if guest) or navigates to Address Management (if authenticated).

### Empty State
- Illustration of an empty basket.
- Title: "Your cart is empty."
- Subtitle: "Looks like you haven't added anything yet."
- `Browse Products` Button.

### Loading
- Skeleton loader mirroring the cart item list and summary card.

### Offline
- Display cached cart contents.
- Disable `Proceed to Checkout` button.
- Show "No internet connection" banner.

### Analytics
- `view_cart`: Triggered when screen is opened.
- `add_to_cart` / `remove_from_cart`: Triggered on quantity changes.
- `begin_checkout`: Triggered on proceeding.

### Backend APIs
- `GET /api/cart`: Fetch current cart.
- `POST /api/cart/update`: Sync cart changes.
- `POST /api/cart/validate`: Validate cart items before checkout.

### Acceptance Criteria
- Cart total updates instantly on quantity change using optimistic updates.
- If backend sync fails, quantity reverts and an error snackbar is shown.
- Empty state provides a clear path back to shopping.

---

## 2. Authentication Bottom Sheet

### Purpose
To authenticate users seamlessly without navigating away from the checkout flow, ensuring they maintain context of their transaction.

### Features
- Phone number input with country code.
- OTP verification.
- Session restoration for previously logged-in users with expired tokens.
- Persistent context (stays over the cart).

### States
- **Input State**: Phone number field.
- **Verification State**: OTP input fields with countdown timer.
- **Success State**: Brief checkmark animation before dismissing.

### Buttons
- `Send OTP` Button
- `Verify OTP` Button
- `Resend OTP` Text Button
- `Close` Icon Button

### Navigation
- Success: Closes bottom sheet and automatically proceeds to Address Management.
- Close: Dismisses sheet, returning user to Cart.

### Empty State
- N/A

### Loading
- Circular progress indicator on the primary action button (`Send OTP` / `Verify OTP`).

### Offline
- Disable primary actions.
- Show inline error message: "Please connect to the internet to sign in."

### Analytics
- `auth_sheet_opened`
- `otp_requested`
- `login_success` / `login_failed`

### Backend APIs
- `POST /api/auth/request-otp`
- `POST /api/auth/verify-otp`

### Acceptance Criteria
- Bottom sheet must not obscure the cart total.
- OTP autofill should be supported on compatible devices.
- On successful login, the cart must re-validate and proceed to the next step automatically.

---

## 3. Address Management

### Purpose
To allow users to select, add, or edit delivery addresses with precise location mapping for accurate order fulfillment.

### Features
- GPS location fetching and map pin drop.
- List of saved addresses (Home, Work, Other).
- Form for detailed address (Flat, Building, Landmark).
- Optional delivery notes (e.g., "Leave at door").

### States
- **List View**: Display saved addresses.
- **Map View**: Full-screen or modal map for location selection.
- **Form View**: Address detail input fields.

### Buttons
- `Add New Address` Button
- `Use Current Location` Button
- `Save Address` Button
- `Select this Address` Button
- `Edit` / `Delete` Icons

### Navigation
- Selection: Returns to checkout flow with selected address.
- `Back`: Returns to Cart.

### Empty State
- Map placeholder or illustration indicating no saved addresses.
- Prominent `Add Your First Address` button.

### Loading
- Skeleton loaders for saved address list.
- Shimmer effect on map while loading tiles.

### Offline
- Display previously saved addresses (read-only).
- Disable adding new addresses or fetching GPS.
- Show offline banner.

### Analytics
- `view_addresses`
- `add_address_started`
- `add_address_completed`
- `select_address`

### Backend APIs
- `GET /api/user/addresses`
- `POST /api/user/addresses`
- `PUT /api/user/addresses/{id}`

### Acceptance Criteria
- GPS must prompt for permissions if not granted.
- Map must allow user to drag the pin for exact placement.
- Saved address must display clearly with its tag (Home/Work) and landmark.

---

## 4. Delivery Selection

### Purpose
To provide users with flexible delivery options, transparent dynamic pricing, and scheduling capabilities.

### Features
- Selection between Standard, Fast, and Village delivery tiers.
- Dynamic fee calculation based on distance and selected tier.
- Time slot scheduling for future deliveries.

### States
- **Tier Selection**: Radio list or cards for Standard/Fast/Village.
- **Time Scheduling**: Date/Time picker for scheduled deliveries.

### Buttons
- `Select Tier` Radio Buttons/Cards
- `Choose Time Slot` Dropdown/Button
- `Continue to Payment` Primary Button

### Navigation
- `Continue to Payment`: Navigates to the Payment gateway/screen.
- `Back`: Returns to Address Management.

### Empty State
- N/A

### Loading
- Skeleton loader while calculating dynamic delivery fees.
- Disabled `Continue to Payment` button with loading spinner during calculation.

### Offline
- Disable the entire screen to prevent selecting invalid slots.
- Show "Internet connection required to calculate delivery options."

### Analytics
- `view_delivery_options`
- `select_delivery_tier`
- `schedule_delivery`
- `proceed_to_payment`

### Backend APIs
- `POST /api/checkout/delivery-options` (Fetch available tiers and dynamic pricing).
- `GET /api/checkout/time-slots` (Fetch available scheduling slots).

### Acceptance Criteria
- Delivery fees must update immediately when a different tier is selected.
- If Village delivery is selected, clear messaging about extended timeframes must be shown.
- Unavailable time slots must be visually disabled.
