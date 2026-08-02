# Fufaji Customer App: Technical Implementation Plan
## Flutter Architecture, Providers, Routing & APIs

**Version**: 1.0  
**Date**: 2026-07-09  
**Owner**: Gaurav (Fufaji)  
**Status**: Foundation Spec  
**Related**: All cx_*.md specs

---

## 1. Tech Stack Confirmation

### Frontend
- **Framework**: Flutter (Dart)
- **Version**: Latest stable (≥3.10)
- **Platforms**: Android (primary), iOS (future)

### State Management
- **Provider** (flutter_riverpod or provider package)
- **Freezed** for immutable data models
- **JSON Serializable** for API models

### Local Data
- **Firestore** (real-time sync layer, read-only cache)
- **Shared Preferences** (simple key-value, auth tokens)
- **Hive** (optional, for larger offline cache)

### Networking
- **Dio** (HTTP client, interceptors for auth & error handling)
- **Retrofit** (type-safe API layer, code generation)

### Backend Services
- **Supabase Edge Functions** (transactional operations)
- **Render Backend** (heavy workloads, webhooks, cron jobs)

### Notifications
- **Firebase Cloud Messaging** (push notifications)
- **Firebase In-App Messaging** (optional)

### Payment
- **Razorpay Flutter** (payment gateway)

### Other Libraries
- **Google Maps API** (address autocomplete)
- **Lottie** (animations)
- **Riverpod Hooks** (reactive programming)
- **Mockito** / **Mocktail** (testing)

---

## 2. Project Structure

```
fufaji_customer_app/
├── lib/
│   ├── main.dart
│   ├── config/
│   │   ├── routes.dart                 # Navigation routing
│   │   ├── theme.dart                  # Design tokens, colors, typography
│   │   ├── constants.dart              # App-wide constants
│   │   └── environment.dart            # Dev/prod configs
│   │
│   ├── models/
│   │   ├── product.dart                # Product, variant models
│   │   ├── order.dart                  # Order, OrderItem models
│   │   ├── cart.dart                   # Cart, CartItem models
│   │   ├── user.dart                   # User, wallet models
│   │   ├── delivery.dart               # Delivery slot, rider models
│   │   └── *.g.dart                    # Generated JSON serialization
│   │
│   ├── providers/
│   │   ├── auth_provider.dart          # Firebase Auth, login/logout
│   │   ├── user_provider.dart          # User profile, wallet balance
│   │   ├── product_provider.dart       # Product listing, search
│   │   ├── cart_provider.dart          # Cart state, real-time validation
│   │   ├── order_provider.dart         # Orders, order history
│   │   ├── delivery_provider.dart      # Delivery slots, zones
│   │   ├── notification_provider.dart  # FCM setup, notification state
│   │   └── location_provider.dart      # Current location for delivery
│   │
│   ├── services/
│   │   ├── api_service.dart            # Dio setup, interceptors, base URLs
│   │   ├── auth_service.dart           # Firebase Auth wrapper
│   │   ├── firestore_service.dart      # Firestore read/listen (no writes)
│   │   ├── supabase_service.dart       # Supabase Edge Functions calls
│   │   ├── razorpay_service.dart       # Razorpay payment wrapper
│   │   ├── storage_service.dart        # Shared Preferences, Hive
│   │   ├── location_service.dart       # Google Maps, geolocation
│   │   └── notification_service.dart   # FCM token management
│   │
│   ├── screens/
│   │   ├── splash_screen.dart          # Startup, session check
│   │   ├── auth/
│   │   │   ├── login_screen.dart
│   │   │   ├── register_screen.dart
│   │   │   └── reset_password_screen.dart
│   │   ├── home/
│   │   │   ├── home_screen.dart
│   │   │   └── home_controller.dart    # Business logic
│   │   ├── search/
│   │   │   ├── search_screen.dart
│   │   │   └── search_results_screen.dart
│   │   ├── product/
│   │   │   ├── product_detail_screen.dart
│   │   │   └── reviews_screen.dart
│   │   ├── cart/
│   │   │   ├── cart_screen.dart
│   │   │   └── cart_controller.dart
│   │   ├── checkout/
│   │   │   ├── address_screen.dart
│   │   │   ├── delivery_slot_screen.dart
│   │   │   ├── payment_screen.dart
│   │   │   └── order_confirmation_screen.dart
│   │   ├── order/
│   │   │   ├── order_tracking_screen.dart
│   │   │   ├── order_history_screen.dart
│   │   │   └── order_detail_screen.dart
│   │   ├── account/
│   │   │   ├── account_screen.dart
│   │   │   ├── wallet_screen.dart
│   │   │   ├── profile_screen.dart
│   │   │   └── settings_screen.dart
│   │   └── common/
│   │       ├── error_screen.dart
│   │       ├── offline_screen.dart
│   │       └── loading_screen.dart
│   │
│   ├── widgets/
│   │   ├── common/
│   │   │   ├── custom_button.dart      # Primary, secondary, text buttons
│   │   │   ├── custom_input.dart       # Text input, password, dropdown
│   │   │   ├── custom_card.dart        # Product, summary cards
│   │   │   ├── skeleton_loader.dart    # Loading placeholder
│   │   │   ├── toast.dart              # Toast notification
│   │   │   ├── modal.dart              # Confirmation modal
│   │   │   └── error_widget.dart       # Error display
│   │   ├── product/
│   │   │   ├── product_card.dart       # Grid card
│   │   │   ├── product_detail_card.dart
│   │   │   ├── variant_selector.dart   # Weight/size/quantity options
│   │   │   └── quantity_control.dart   # [-] [Qty] [+]
│   │   ├── cart/
│   │   │   ├── cart_item.dart
│   │   │   ├── cart_summary.dart
│   │   │   └── delivery_threshold.dart
│   │   ├── checkout/
│   │   │   ├── step_indicator.dart
│   │   │   ├── address_input.dart
│   │   │   ├── slot_selector.dart
│   │   │   └── payment_method_selector.dart
│   │   └── order/
│   │       ├── order_status_timeline.dart
│   │       ├── rider_info.dart
│   │       └── live_map.dart
│   │
│   ├── utils/
│   │   ├── extensions.dart             # Dart extensions (String, DateTime)
│   │   ├── formatters.dart             # Price, date formatting
│   │   ├── validators.dart             # Form validation
│   │   ├── logger.dart                 # Logging utility
│   │   ├── error_handler.dart          # Error classification
│   │   └── app_lifecycle.dart          # Lifecycle handling
│   │
│   └── l10n/
│       ├── en.arb                      # English strings
│       └── hi.arb                      # Hindi strings (future)
│
├── test/
│   ├── unit/
│   │   ├── models/
│   │   ├── providers/
│   │   └── services/
│   ├── widget/
│   │   └── screens/
│   └── integration/
│
├── pubspec.yaml
└── README.md
```

---

## 3. State Management Architecture (Provider)

### 3.1 Core Providers (Riverpod)

```dart
// providers/auth_provider.dart
final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(ref.read(authServiceProvider));
});

// providers/user_provider.dart
final userProvider = FutureProvider<User>((ref) async {
  final userId = ref.watch(authProvider.select((state) => state.user?.uid));
  if (userId == null) throw Exception('Not authenticated');
  return ref.read(userServiceProvider).getUser(userId);
});

// providers/product_provider.dart
final productsProvider = FutureProvider<List<Product>>((ref) async {
  return ref.read(productServiceProvider).getProducts();
});

// providers/cart_provider.dart
final cartProvider = StateNotifierProvider<CartNotifier, CartState>((ref) {
  return CartNotifier(
    ref.read(cartServiceProvider),
    ref.read(storageServiceProvider),
  );
});

// providers/order_provider.dart
final ordersProvider = FutureProvider<List<Order>>((ref) async {
  final userId = ref.watch(authProvider.select((state) => state.user?.uid));
  if (userId == null) return [];
  return ref.read(orderServiceProvider).getOrders(userId);
});
```

### 3.2 Provider Relationships

```
authProvider (Session, Auth State)
  ↓ (depends on)
  → userProvider (Logged-in user profile, wallet)
  → productProvider (Products, filtered by user preferences)
  → orderProvider (Orders for this user)
  → cartProvider (Cart items for this user)
  
cartProvider (Local cart state)
  ↓ (depends on)
  → productProvider (Product details, prices, stock)
  → deliveryProvider (Delivery fee calculation)
  
checkoutProvider (Checkout state machine)
  ↓ (depends on)
  → cartProvider (Final cart totals)
  → deliveryProvider (Selected slot)
  → paymentProvider (Payment status)
```

### 3.3 Cart Provider Detailed

```dart
// models/cart.dart
@freezed
class CartItem with _$CartItem {
  const factory CartItem({
    required String cartItemId,
    required String productId,
    required String variantId,
    required int quantity,
    required double price,
    required DateTime addedAt,
  }) = _CartItem;
}

@freezed
class CartState with _$CartState {
  const factory CartState({
    required List<CartItem> items,
    required double subtotal,
    required double deliveryCharge,
    required double tax,
    required double walletApplied,
    required double total,
    required bool isValidating,
    required String? errorMessage,
  }) = _CartState;
}

// providers/cart_provider.dart
class CartNotifier extends StateNotifier<CartState> {
  CartNotifier(this._cartService, this._storage)
    : super(CartState.initial());

  final CartService _cartService;
  final StorageService _storage;

  // Add item
  Future<void> addItem(String productId, String variantId, int quantity) async {
    state = state.copyWith(isValidating: true);
    try {
      // Validate stock (Firestore real-time)
      final available = await _cartService.checkStock(productId, variantId);
      if (available < quantity) throw StockException();
      
      // Add to local state
      final newItem = CartItem(...);
      state = state.copyWith(
        items: [...state.items, newItem],
      );
      
      // Persist to Firestore & SharedPreferences
      await _storage.saveCart(state.items);
      await _cartService.syncCart(state.items);
      
      // Recalculate
      _recalculateCart();
    } catch (e) {
      state = state.copyWith(errorMessage: e.toString());
    }
  }

  // Validate cart every 10s (real-time check)
  Future<void> validateCart() async {
    for (final item in state.items) {
      // Check stock, price, availability
      final validItem = await _cartService.validateItem(item);
      if (!validItem.isValid) {
        // Show warning/error
      }
    }
    _recalculateCart();
  }

  void _recalculateCart() {
    // Recalculate subtotal, tax, delivery, wallet
    final subtotal = state.items.fold(0, (sum, item) => sum + (item.price * item.quantity));
    final tax = subtotal * 0.05; // Example: 5% tax
    final deliveryCharge = subtotal >= 200 ? 0 : 30;
    // ... etc
    state = state.copyWith(
      subtotal: subtotal,
      tax: tax,
      deliveryCharge: deliveryCharge,
      total: subtotal + tax + deliveryCharge - walletApplied,
    );
  }
}
```

### 3.4 Real-Time Listeners

```dart
// In app.dart or main screen
@override
void initState() {
  super.initState();
  
  // Listen for cart changes (every 10s)
  ref.listen(cartProvider, (previous, next) {
    if (next.errorMessage != null) {
      showErrorDialog(context, next.errorMessage!);
    }
  });

  // Listen for product price changes
  ref.listen(cartProductsProvider, (previous, next) {
    if (previous?.price != next?.price) {
      showToast('Price updated');
    }
  });

  // Listen for order status (Firestore)
  ref.listen(orderTrackingProvider, (previous, next) {
    if (previous?.status != next?.status) {
      showToast('Order status: ${next?.status}');
      _playNotificationSound();
    }
  });
}
```

---

## 4. API Integration Architecture

### 4.1 Dio Setup (HTTP Client)

```dart
// services/api_service.dart
class ApiService {
  late Dio dio;
  final StorageService _storage;

  ApiService(this._storage) {
    dio = Dio(BaseOptions(
      baseUrl: AppEnvironment.apiBaseUrl,
      connectTimeout: Duration(seconds: 10),
      receiveTimeout: Duration(seconds: 10),
      contentType: 'application/json',
    ));

    // Interceptors
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          // Add auth token
          final token = await _storage.getAuthToken();
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (error, handler) {
          // Handle 401 → re-login
          if (error.response?.statusCode == 401) {
            _storage.clearAuthToken();
            // Navigate to login
          }
          return handler.next(error);
        },
      ),
    );

    // Logging (dev only)
    if (AppEnvironment.isDev) {
      dio.interceptors.add(LoggingInterceptor());
    }
  }

  // Generic GET request
  Future<T> get<T>(
    String endpoint,
    T Function(Map<String, dynamic>) fromJson,
  ) async {
    try {
      final response = await dio.get(endpoint);
      return fromJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }

  // Generic POST request
  Future<T> post<T>(
    String endpoint,
    Map<String, dynamic> data,
    T Function(Map<String, dynamic>) fromJson,
  ) async {
    try {
      final response = await dio.post(endpoint, data: data);
      return fromJson(response.data);
    } on DioException catch (e) {
      throw ApiException.fromDioException(e);
    }
  }
}
```

### 4.2 Retrofit (Type-Safe APIs)

```dart
// services/api_client.dart
@RestApi()
abstract class ApiClient {
  factory ApiClient(Dio dio) = _ApiClient;

  // Products
  @GET('/products')
  Future<List<Product>> getProducts();

  @GET('/products/{id}')
  Future<Product> getProduct(@Path('id') String id);

  @POST('/products/search')
  Future<List<Product>> searchProducts(@Body() SearchQuery query);

  // Orders
  @GET('/orders')
  Future<List<Order>> getOrders();

  @POST('/orders')
  Future<Order> createOrder(@Body() CreateOrderRequest req);

  @GET('/orders/{id}')
  Future<Order> getOrder(@Path('id') String id);

  @PUT('/orders/{id}/cancel')
  Future<void> cancelOrder(@Path('id') String id);

  // Cart
  @POST('/cart/validate')
  Future<CartValidationResponse> validateCart(@Body() List<CartItem> items);

  // Checkout
  @POST('/checkout/address/validate')
  Future<AddressValidationResponse> validateAddress(
    @Body() Address address,
  );

  @POST('/checkout/slots')
  Future<List<DeliverySlot>> getDeliverySlots(
    @Body() GetSlotsRequest req,
  );

  @POST('/checkout/confirm')
  Future<CheckoutResponse> confirmCheckout(
    @Body() CheckoutRequest req,
  );

  // Payments
  @POST('/payments/create-order')
  Future<RazorpayOrderResponse> createRazorpayOrder(
    @Body() PaymentRequest req,
  );

  @POST('/payments/verify')
  Future<PaymentVerificationResponse> verifyPayment(
    @Body() PaymentVerificationRequest req,
  );
}
```

### 4.3 Service Layer

```dart
// services/product_service.dart
class ProductService {
  final ApiClient _apiClient;
  final FirestoreService _firestore;

  ProductService(this._apiClient, this._firestore);

  // Get products with Firestore cache fallback
  Future<List<Product>> getProducts() async {
    try {
      // Try Render backend first
      final products = await _apiClient.getProducts();
      // Sync to Firestore for offline access
      await _firestore.syncProducts(products);
      return products;
    } on ApiException {
      // Fallback to Firestore cache
      return _firestore.getProducts();
    }
  }

  // Search products (fuzzy, full-text)
  Future<List<Product>> searchProducts(String query) async {
    return _apiClient.searchProducts(SearchQuery(q: query));
  }
}

// services/order_service.dart
class OrderService {
  final ApiClient _apiClient;
  final FirestoreService _firestore;

  OrderService(this._apiClient, this._firestore);

  // Create order (calls Supabase Edge Function)
  Future<Order> createOrder(CreateOrderRequest req) async {
    final order = await _apiClient.createOrder(req);
    // Sync to Firestore for real-time tracking
    await _firestore.syncOrder(order);
    return order;
  }

  // Track order (real-time via Firestore listener)
  Stream<Order> trackOrder(String orderId) {
    return _firestore.watchOrder(orderId);
  }
}

// services/cart_service.dart
class CartService {
  final ApiClient _apiClient;
  final FirestoreService _firestore;

  CartService(this._apiClient, this._firestore);

  // Validate entire cart (stock, price, availability)
  Future<CartValidationResponse> validateCart(List<CartItem> items) async {
    return _apiClient.validateCart(items);
  }

  // Check individual item stock (real-time)
  Future<int> checkStock(String productId, String variantId) async {
    final product = await _firestore.getProduct(productId);
    final variant = product.variants
        .firstWhere((v) => v.id == variantId);
    return variant.availableStock;
  }
}
```

---

## 5. Firestore Integration (Read-Only Sync Layer)

### 5.1 Firestore Structure

```
/users/{uid}/
  ├── profile (name, phone, email)
  ├── walletBalance (real-time, updated by backend webhook)
  └── preferences (language, notifications)

/products/
  ├── {productId}
  │   ├── name, description, price, images
  │   ├── variants (array of {size, price, stock})
  │   ├── reviews (array, read-only)
  │   └── updatedAt (sync marker)

/orders/{uid}/
  ├── {orderId}
  │   ├── items (array)
  │   ├── status (pending, confirmed, shipped, delivered)
  │   ├── total
  │   ├── deliveryAddress
  │   ├── riderInfo (name, phone, location, vehicle)
  │   └── updatedAt

/carts/{uid}/
  ├── items (array)
  └── updatedAt
```

### 5.2 Firestore Listeners

```dart
// services/firestore_service.dart
class FirestoreService {
  final FirebaseFirestore _firestore;

  // Listen to product changes (real-time sync)
  Stream<Product> watchProduct(String productId) {
    return _firestore
        .collection('products')
        .doc(productId)
        .snapshots()
        .map((doc) => Product.fromJson(doc.data()!));
  }

  // Listen to order status (real-time tracking)
  Stream<Order> watchOrder(String orderId) {
    return _firestore
        .collection('orders')
        .doc(getCurrentUserId())
        .collection('orders')
        .doc(orderId)
        .snapshots()
        .map((doc) => Order.fromJson(doc.data()!));
  }

  // Listen to rider location (real-time map updates)
  Stream<RiderLocation> watchRiderLocation(String orderId) {
    return _firestore
        .collection('orders')
        .doc(getCurrentUserId())
        .collection('orders')
        .doc(orderId)
        .collection('riderTracking')
        .doc('current')
        .snapshots()
        .map((doc) => RiderLocation.fromJson(doc.data()!));
  }

  // Sync products (called after API fetch)
  Future<void> syncProducts(List<Product> products) async {
    final batch = _firestore.batch();
    for (final product in products) {
      batch.set(
        _firestore.collection('products').doc(product.id),
        product.toJson(),
        SetOptions(merge: true),
      );
    }
    await batch.commit();
  }
}
```

---

## 6. Routing Architecture

### 6.1 Go Router Setup

```dart
// config/routes.dart
final GoRouter appRouter = GoRouter(
  debugLogDiagnostics: true,
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const SplashScreen(),
    ),
    GoRoute(
      path: '/login',
      builder: (context, state) => const LoginScreen(),
      routes: [
        GoRoute(
          path: 'register',
          builder: (context, state) => const RegisterScreen(),
        ),
        GoRoute(
          path: 'forgot-password',
          builder: (context, state) => const ForgotPasswordScreen(),
        ),
      ],
    ),
    GoRoute(
      path: '/home',
      builder: (context, state) => const HomeScreen(),
      routes: [
        GoRoute(
          path: 'product/:id',
          builder: (context, state) {
            final productId = state.pathParameters['id']!;
            return ProductDetailScreen(productId: productId);
          },
        ),
        GoRoute(
          path: 'search',
          builder: (context, state) {
            final query = state.uri.queryParameters['q'];
            return SearchResultsScreen(query: query);
          },
        ),
      ],
    ),
    GoRoute(
      path: '/cart',
      builder: (context, state) => const CartScreen(),
      routes: [
        GoRoute(
          path: 'checkout',
          builder: (context, state) => const CheckoutFlow(),
          routes: [
            GoRoute(
              path: 'address',
              builder: (context, state) => const AddressScreen(),
            ),
            GoRoute(
              path: 'slot',
              builder: (context, state) => const DeliverySlotScreen(),
            ),
            GoRoute(
              path: 'payment',
              builder: (context, state) => const PaymentScreen(),
            ),
            GoRoute(
              path: 'confirmation',
              builder: (context, state) {
                final orderId = state.uri.queryParameters['orderId']!;
                return OrderConfirmationScreen(orderId: orderId);
              },
            ),
          ],
        ),
      ],
    ),
    GoRoute(
      path: '/orders',
      builder: (context, state) => const OrderHistoryScreen(),
      routes: [
        GoRoute(
          path: ':id',
          builder: (context, state) {
            final orderId = state.pathParameters['id']!;
            return OrderTrackingScreen(orderId: orderId);
          },
        ),
      ],
    ),
    GoRoute(
      path: '/account',
      builder: (context, state) => const AccountScreen(),
      routes: [
        GoRoute(
          path: 'wallet',
          builder: (context, state) => const WalletScreen(),
        ),
        GoRoute(
          path: 'settings',
          builder: (context, state) => const SettingsScreen(),
        ),
      ],
    ),
  ],
  errorBuilder: (context, state) => ErrorScreen(error: state.error),
  redirect: (context, state) async {
    // Check auth before protected routes
    final isAuthenticated = ref.read(authProvider).isAuthenticated;
    if (!isAuthenticated && state.fullPath != '/login') {
      return '/login';
    }
    return null;
  },
);
```

### 6.2 Deep Linking

```dart
// Handle deep links
GoRouter(
  routes: [
    // ... routes above
  ],
  initialLocation: '/',
  // Handle deep links (e.g., "fufaji://product/onion-001")
  urlPathStrategy: UrlPathStrategy.hash,
);
```

---

## 7. Notifications Architecture

### 7.1 Firebase Cloud Messaging (FCM) Setup

```dart
// services/notification_service.dart
class NotificationService {
  final FirebaseMessaging _fcm;
  final StorageService _storage;

  NotificationService(this._fcm, this._storage);

  Future<void> initialize() async {
    // Request permission (iOS)
    final settings = await _fcm.requestPermission(
      alert: true,
      announcement: false,
      badge: true,
      carryForward: true,
      criticalAlert: false,
      provisional: false,
      sound: true,
    );

    if (settings.authorizationStatus == AuthorizationStatus.authorized) {
      // Get FCM token
      final token = await _fcm.getToken();
      if (token != null) {
        // Send to backend (store in PostgreSQL user_fcm_tokens)
        await _sendTokenToBackend(token);
      }

      // Listen for incoming messages
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);
      FirebaseMessaging.onMessageOpenedApp.listen(_handleMessageOpenedApp);
    }
  }

  // Handle message in foreground
  Future<void> _handleForegroundMessage(RemoteMessage message) async {
    final notification = message.notification;
    if (notification == null) return;

    // Show local notification overlay (top banner)
    _showLocalNotification(
      title: notification.title,
      body: notification.body,
      payload: message.data,
    );

    // Update app state (show badge, etc.)
    if (message.data['type'] == 'order_status') {
      final orderId = message.data['orderId'];
      ref.refresh(orderTrackingProvider(orderId));
    }
  }

  // Handle notification tap
  Future<void> _handleMessageOpenedApp(RemoteMessage message) async {
    // Navigate to relevant screen
    if (message.data['type'] == 'order_status') {
      appRouter.go('/orders/${message.data['orderId']}');
    } else if (message.data['type'] == 'promo') {
      appRouter.go('/home');
    }
  }

  // Show local notification (Android/iOS native)
  Future<void> _showLocalNotification(
    {required String title, required String body, required Map<String, dynamic> payload}
  ) async {
    // Use flutter_local_notifications
    await flutterLocalNotificationsPlugin.show(
      0, // notification ID
      title,
      body,
      NotificationDetails(
        android: AndroidNotificationDetails(
          'order_channel',
          'Order Updates',
          importance: Importance.max,
          priority: Priority.high,
        ),
      ),
      payload: jsonEncode(payload),
    );
  }

  // Unsubscribe on logout
  Future<void> cleanup() async {
    await _fcm.deleteToken();
  }
}
```

### 7.2 Notification Triggers (Backend)

**Order Confirmation** (On payment success):
```
{
  "type": "order_confirmation",
  "orderId": "ORD-20260709-12345",
  "title": "Order Confirmed!",
  "body": "Your order will be delivered today at 7:30 PM",
  "data": {"orderId": "...", "route": "/orders/..."}
}
```

**Order Status Update** (When status changes):
```
{
  "type": "order_status",
  "orderId": "ORD-20260709-12345",
  "title": "Your order is being packed",
  "body": "Estimated delivery: 7:30 PM",
  "data": {"orderId": "...", "status": "processing"}
}
```

**Rider Arriving** (15 min before arrival):
```
{
  "type": "rider_arriving",
  "orderId": "ORD-20260709-12345",
  "title": "Rider arriving soon!",
  "body": "Raj Kumar is 15 minutes away. Get ready!",
  "data": {"orderId": "..."}
}
```

**Delivery Feedback** (After delivery):
```
{
  "type": "delivery_feedback",
  "orderId": "ORD-20260709-12345",
  "title": "How was your delivery?",
  "body": "Rate your experience",
  "data": {"orderId": "..."}
}
```

---

## 8. Error Handling & Logging

### 8.1 Error Classification

```dart
// utils/error_handler.dart
abstract class AppException implements Exception {
  final String message;
  AppException(this.message);
}

class ApiException extends AppException {
  final int? statusCode;
  final dynamic originalError;
  
  ApiException({
    required String message,
    this.statusCode,
    this.originalError,
  }) : super(message);

  factory ApiException.fromDioException(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
        return ApiException(
          message: 'Connection timeout. Check your internet.',
          statusCode: null,
          originalError: e,
        );
      case DioExceptionType.receiveTimeout:
        return ApiException(
          message: 'Server response timeout. Try again later.',
          statusCode: null,
          originalError: e,
        );
      case DioExceptionType.badResponse:
        return ApiException(
          message: _getErrorMessage(e.response?.statusCode),
          statusCode: e.response?.statusCode,
          originalError: e,
        );
      // ... other cases
      default:
        return ApiException(
          message: 'Network error. Please try again.',
          originalError: e,
        );
    }
  }

  static String _getErrorMessage(int? statusCode) {
    switch (statusCode) {
      case 400:
        return 'Invalid request. Please check your input.';
      case 401:
        return 'Session expired. Please log in again.';
      case 403:
        return 'Access denied. You don\'t have permission.';
      case 404:
        return 'Resource not found.';
      case 429:
        return 'Too many requests. Please wait a moment.';
      case 500:
        return 'Server error. Please try again later.';
      case 503:
        return 'Service unavailable. Maintenance in progress.';
      default:
        return 'An error occurred. Please try again.';
    }
  }
}

class StockException extends AppException {
  StockException() : super('Insufficient stock available.');
}

class PaymentException extends AppException {
  final String reason;
  PaymentException({required this.reason})
    : super('Payment failed: $reason');
}

class AuthException extends AppException {
  AuthException(String message) : super(message);
}
```

### 8.2 Logging

```dart
// utils/logger.dart
class AppLogger {
  static void info(String msg) => print('[INFO] $msg');
  static void error(String msg, [dynamic error, StackTrace? stack]) {
    print('[ERROR] $msg');
    if (error != null) print(error);
    if (stack != null) print(stack);
    // Send to Crashlytics (production)
    FirebaseCrashlytics.instance.recordError(error, stack);
  }
  static void debug(String msg) => print('[DEBUG] $msg');
}
```

---

## 9. Testing Strategy

### 9.1 Unit Tests (Providers, Services)

```dart
// test/unit/providers/cart_provider_test.dart
void main() {
  group('CartProvider', () {
    test('addItem increases cart size', () async {
      final container = ProviderContainer();
      await container.read(cartProvider.notifier).addItem(
        'product-1', 'variant-1', 1,
      );
      expect(
        container.read(cartProvider).items.length,
        equals(1),
      );
    });

    test('validateCart detects stock changes', () async {
      // Mock service to return reduced stock
      final container = ProviderContainer(
        overrides: [
          cartServiceProvider.overrideWithValue(MockCartService()),
        ],
      );
      await container.read(cartProvider.notifier).validateCart();
      expect(
        container.read(cartProvider).errorMessage,
        isNotNull,
      );
    });
  });
}
```

### 9.2 Widget Tests (UI Components)

```dart
// test/widget/widgets/product_card_test.dart
void main() {
  testWidgets('ProductCard displays product info', (tester) async {
    const product = Product(...);
    await tester.pumpWidget(
      MaterialApp(home: Scaffold(body: ProductCard(product))),
    );
    expect(find.text(product.name), findsOneWidget);
    expect(find.text('₹${product.price}'), findsOneWidget);
  });

  testWidgets('ProductCard [Add] button works', (tester) async {
    await tester.pumpWidget(...);
    await tester.tap(find.text('Add'));
    await tester.pump();
    expect(find.text('✓ Added to cart'), findsOneWidget);
  });
}
```

### 9.3 Integration Tests

```dart
// test/integration/checkout_flow_test.dart
void main() {
  testWidgets('Complete checkout flow', (tester) async {
    // Start app, login
    // Add items to cart
    // Proceed to checkout
    // Enter address, select slot, pay
    // Verify order confirmation
  });
}
```

---

## 10. Performance Optimization

### 10.1 Image Optimization
- Use `CachedNetworkImage` for product images
- Optimize images to max 500KB per image
- Lazy-load images (only visible on screen)

### 10.2 List Performance
- Use `ListView.builder` (not `Column`)
- Pagination: Load 20 items, load more on scroll
- Skeleton loaders instead of spinners

### 10.3 API Optimization
- Debounce search input (300ms)
- Cache product data (5 min expiry)
- Use CDN for images (Cloudflare)

### 10.4 Memory
- Dispose providers on logout
- Unsubscribe from Firestore listeners
- Clear image cache periodically

---

## 11. Deployment Checklist

Before shipping:
- [ ] All unit tests passing (>80% coverage)
- [ ] Widget tests for critical screens passing
- [ ] Error handling implemented for all API calls
- [ ] Logging set up (Crashlytics, Sentry)
- [ ] FCM notifications tested on device
- [ ] Offline mode tested (no network)
- [ ] Slow network tested (throttled connection)
- [ ] Deep linking working
- [ ] Analytics tracking implemented
- [ ] Performance profiled (60fps on mid-range device)
- [ ] Security: No secrets in code, use environment variables
- [ ] Privacy: Clear data deletion on logout
- [ ] Accessibility audit passed (a11y)
- [ ] AppStore/PlayStore app signing configured

---

## End of Technical Implementation Plan

This architecture ensures scalability, maintainability, and reliability. All agents will implement features following this blueprint.
