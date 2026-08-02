# Payments & Post-Order Specifications

## 1. Checkout Sheet & Razorpay Payment

### Purpose
To provide a frictionless and secure checkout experience, enabling users to finalize their orders by selecting payment methods and handling all transactions through Razorpay seamlessly within a bottom sheet.

### Features
- Order summary including items, taxes, delivery fees, and total.
- Selection of payment methods (UPI, Credit/Debit Cards, NetBanking, Wallets).
- Integration with Razorpay SDK for payment processing.
- Promo code application.
- Address confirmation.

### States
- **Initial:** Displays order summary and payment options.
- **Processing Payment:** Razorpay interface is active, app is waiting for webhook/callback.
- **Payment Success:** Razorpay returns a success token, moving to Order Success.
- **Failure States:**
  - **UPI Timeout:** User didn't authorize within the time limit.
  - **Bank Timeout:** Bank server did not respond.
  - **Duplicate Payment:** Same order ID paid multiple times.
  - **Insufficient Funds:** Payment declined by the bank.
  - **Network Error:** Connection lost during payment.
  - **User Cancelled:** User closed the Razorpay modal.
- **Pending/Verifying:** Payment status is unknown, verifying with backend.

### Buttons
- `Pay Now`: Initiates the Razorpay checkout.
- `Apply Coupon`: Validates and applies discount.
- `Change Address`: Navigates back to address selection.
- `Retry Payment`: Appears on failure states.

### Navigation
- Success -> Route to Order Success Screen.
- Failure -> Stays on Checkout Sheet with error message and Retry button.
- Dismiss -> Closes the bottom sheet, returning to the cart.

### Empty State
- N/A (Checkout cannot be empty; requires a valid cart).

### Loading
- Shimmer effect when loading cart details.
- Spinner overlay during "Pay Now" processing before Razorpay SDK opens.
- "Verifying Payment" spinner after Razorpay returns control but backend verification is pending.

### Offline
- Disable "Pay Now" button.
- Show non-dismissible banner: "No internet connection. Please check your network to complete payment."

### Analytics
- `checkout_started`
- `payment_method_selected` (Property: Method type)
- `payment_initiated`
- `payment_success`
- `payment_failed` (Property: Error code/reason)

### Backend APIs
- `POST /api/orders/create` (Initializes order and returns Razorpay order ID).
- `POST /api/payments/verify` (Verifies Razorpay signature).
- `POST /api/cart/apply-coupon` (Validates promo code).

### Acceptance Criteria
- User can view a complete breakdown of costs.
- Tapping "Pay Now" successfully opens the Razorpay SDK.
- All failure states (UPI timeout, bank timeout, cancellation) display clear error messages and a "Retry" button.
- Successfully verified payments navigate to the Order Success screen.
- Payment status is polled/verified securely via the backend, never relying solely on client-side callbacks.

---

## 2. Order Success

### Purpose
To confirm the successful placement of an order, provide immediate reassurance, and guide the user to post-order actions.

### Features
- Success animation (e.g., green checkmark or confetti).
- Order ID and estimated delivery time display.
- Next-action routing (Track Order, View Invoice, Contact via WhatsApp).

### States
- **Success Confirm:** Standard success view.
- **Payment Pending/Cash on Delivery:** Alternate wording (e.g., "Order Placed! Please pay on delivery").

### Buttons
- `Track Order`: Navigates to the tracking screen.
- `Download Invoice`: Downloads PDF receipt.
- `WhatsApp Shop`: Opens WhatsApp chat with support/shop.
- `Back to Home`: Returns to the main dashboard.

### Navigation
- Track Order -> Notifications & Tracking screen.
- WhatsApp Shop -> External app link.
- Back to Home -> Home Screen (clearing navigation stack).

### Empty State
- N/A.

### Loading
- Brief loading spinner if fetching finalized order details (e.g., estimated delivery time calculation).

### Offline
- Displays cached success screen, disables "Download Invoice" and "Track Order".

### Analytics
- `order_success_viewed`
- `action_track_order_clicked`
- `action_download_invoice_clicked`
- `action_whatsapp_shop_clicked`

### Backend APIs
- `GET /api/orders/{id}/summary` (Fetches finalized delivery estimates).
- `GET /api/orders/{id}/invoice` (Generates PDF).

### Acceptance Criteria
- Displays a clear success message and Order ID.
- Provides functional buttons to track the order, download the invoice, or contact support on WhatsApp.
- Navigation back to home resets the cart and clears the checkout flow from the stack.

---

## 3. Notifications & Tracking

### Purpose
To keep the user informed about their order status in real-time through an in-app timeline and multi-channel notifications (Push, Email, SMS, WhatsApp).

### Features
- Visual timeline of order states.
- Delivery agent details (if applicable).
- Event matrix integration for multi-channel alerts.

### States
- **Accepted:** Shop confirmed the order.
- **Packed:** Items are ready for dispatch.
- **Out for Delivery:** Agent has picked up the order.
- **Delivered:** Order reached the customer.
- **Cancelled/Refunded:** Order stopped before delivery.

### Buttons
- `Call Agent`: Available only in "Out for Delivery" state.
- `Need Help?`: Opens support chat/FAQ.

### Navigation
- Back -> Order History or Home.
- Need Help -> Support Screen.

### Empty State
- N/A (Tracking requires a valid order ID).

### Loading
- Skeleton UI for timeline steps and map/agent details while fetching.

### Offline
- Show last known status with a "Last updated at [Time]" label.
- "You are offline" banner.

### Analytics
- `tracking_screen_viewed`
- `tracking_status_checked` (Property: Current Status)
- `call_agent_clicked`

### Backend APIs
- `GET /api/orders/{id}/tracking`
- `Websockets/SSE` for real-time status updates.

### Acceptance Criteria
- Order timeline accurately reflects the current status.
- Event matrix triggers correctly for each state:
  - Accepted: Push, Email
  - Packed: Push
  - Out for Delivery: Push, SMS, WhatsApp
  - Delivered: Push, Email, WhatsApp
- UI updates in real-time when the status changes on the backend.
- "Call Agent" button is only visible when the order is Out for Delivery.

---

## 4. Order History & Reorder

### Purpose
To allow users to view their past and current orders, check details, and easily reorder previously purchased items.

### Features
- Paginated list of past orders.
- Filtering (Active vs. Past orders).
- One-tap "Reorder" functionality.
- Detailed view of past orders (items, totals, payment method).

### States
- **List View:** Shows concise order cards.
- **Detail View:** Expanded items and invoice options.

### Buttons
- `View Details`: Opens full order summary.
- `Reorder`: Adds identical items to the cart.
- `Rate Order`: Prompts for feedback on delivered orders.

### Navigation
- View Details -> Order Detail Screen.
- Reorder -> Cart Screen (with items populated).
- Back -> Profile/Home.

### Empty State
- Illustration showing no past orders.
- `Start Shopping` button leading to Home/Categories.

### Loading
- Skeleton loaders for the list of orders.
- Pagination spinner at the bottom when fetching older orders.

### Offline
- Show cached list of orders.
- Disable "Reorder" and "Rate Order".
- Show offline banner.

### Analytics
- `order_history_viewed`
- `order_details_viewed`
- `reorder_clicked`
- `order_rated`

### Backend APIs
- `GET /api/orders/history?page={page}`
- `POST /api/cart/reorder/{order_id}`

### Acceptance Criteria
- User can view a list of all past orders, sorted by date.
- Tapping "Reorder" successfully checks item availability and adds them to the current cart.
- Empty state displays correctly for new users without any orders.
- Infinite scrolling/pagination works smoothly for users with many orders.
