import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../config/supabase_config.dart';
import 'package:go_router/go_router.dart';
import '../../constants/order_status.dart';
import '../../providers/cart_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/order_provider.dart';
import '../../providers/payment_provider.dart';
import '../../providers/wallet_provider.dart';
import '../../models/user_model.dart';
import '../../models/delivery_type.dart';
import '../../models/payment_method.dart';
import '../../models/order_model.dart';
import '../../services/weather_service.dart';
import '../../services/upi_payment_service.dart';
import '../../utils/app_theme.dart';
import '../../utils/monetary_value.dart';
import '../../widgets/checkout/checkout_step_indicator.dart';
import '../../widgets/checkout/delivery_details_step.dart';
import '../../widgets/checkout/order_review_step.dart';
import '../../providers/location_provider.dart';
import '../../providers/shop_config_provider.dart';
import '../../services/shop_config_service.dart';
import '../../services/razorpay_service.dart';
import 'checkout_auth_sheet.dart';
import 'payment_verification_dialog.dart';
import '../../services/billing_service.dart';
import '../../services/notification_retry_service.dart';
import '../../widgets/missing_animations.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  // â”€â”€ 2-step checkout: 0 = Delivery Details, 1 = Review Order â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  int _currentStep = 0;
  final int _totalSteps = 2;

  Address? _selectedAddress;
  // Always COD and Scheduled â€” enforced in UI, preserved for backend
  final DeliveryType _selectedDeliveryType = DeliveryType.scheduled;
  final PaymentMethod _selectedPaymentMethod = PaymentMethod.cod;

  String? _voiceLandmarkPath;
  DateTime _scheduledDeliveryDate = DateTime.now();
  String? _selectedTimeSlot;

  WeatherAlert? _weatherAlert;
  String? _stableOrderId;
  String? _stableOrderNumber;
  bool _isPlacingOrder = false;

  final List<String> _stepTitles = ['Delivery Details', 'Review Order'];

  DateTime _getToday() {
    final nowUtc = DateTime.now().toUtc();
    return nowUtc.add(const Duration(hours: 5, minutes: 30));
  }

  @override
  void initState() {
    super.initState();
    _loadWeather();
    UpiPaymentService.init();
    _scheduledDeliveryDate = _getToday();
  }

  Future<void> _loadWeather() async {
    final alert = await WeatherService.getCurrentWeather();
    if (mounted) {
      setState(() => _weatherAlert = alert);
    }
  }

  @override
  Widget build(BuildContext context) {
    final paymentProvider = Provider.of<PaymentProvider>(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Checkout', style: TextStyle(fontWeight: FontWeight.w700)),
        elevation: 0,
        backgroundColor: AppTheme.cream,
        foregroundColor: AppTheme.grey900,
        centerTitle: true,
      ),
      body: paymentProvider.isProcessing
          ? const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  LiquidProgressBar(value: 0.6, width: 200, height: 12, color: AppTheme.primary),
                  SizedBox(height: 24),
                  CircularProgressIndicator(color: AppTheme.primary),
                  SizedBox(height: 20),
                  Text(
                    'Processing Payment...',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.grey900,
                    ),
                  ),
                  SizedBox(height: 8),
                  Text(
                    'Please do not press back',
                    style: TextStyle(color: AppTheme.grey500, fontSize: 13),
                  ),
                ],
              ),
            )
          : Column(
              children: [
                // Step indicator
                CheckoutStepIndicator(
                  currentStep: _currentStep,
                  totalSteps: _totalSteps,
                  stepTitles: _stepTitles,
                ),
                const Divider(height: 1),

                // Weather warning banner
                if (_weatherAlert != null && _weatherAlert!.hasWarning)
                  _buildWeatherWarningBanner(),

                // Step content with animated crossfade
                Expanded(
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 300),
                    switchInCurve: Curves.easeOutCubic,
                    switchOutCurve: Curves.easeInCubic,
                    transitionBuilder: (child, animation) {
                      final slideAnim = Tween<Offset>(
                        begin: const Offset(0.08, 0),
                        end: Offset.zero,
                      ).animate(animation);
                      return FadeTransition(
                        opacity: animation,
                        child: SlideTransition(position: slideAnim, child: child),
                      );
                    },
                    child: SingleChildScrollView(
                      key: ValueKey(_currentStep),
                      padding: const EdgeInsets.all(16),
                      child: _buildStepContent(),
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  Widget _buildWeatherWarningBanner() {
    final alert = _weatherAlert!;
    final isExtreme = alert.condition == 'Thunderstorm' || alert.condition == 'Tornado';

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: isExtreme
              ? [const Color(0xFFD32F2F), const Color(0xFFFF5252)]
              : [AppTheme.primary, AppTheme.primaryDark],
        ),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              isExtreme ? Icons.warning_amber_rounded : Icons.cloud,
              color: Colors.white,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isExtreme ? 'Severe Weather Alert' : 'Weather Advisory',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 13,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  alert.warningMessage,
                  style: const TextStyle(color: Colors.white70, fontSize: 11),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          IconButton(
            onPressed: () => setState(() => _weatherAlert = null),
            icon: const Icon(Icons.close, color: Colors.white, size: 18),
          ),
        ],
      ),
    );
  }

  Widget _buildStepContent() {
    switch (_currentStep) {
      case 0:
        return DeliveryDetailsStep(
          selectedAddress: _selectedAddress,
          selectedDate: _scheduledDeliveryDate,
          selectedSlot: _selectedTimeSlot,
          selectedPaymentMethod: _selectedPaymentMethod,
          onAddressSelected: (addr) => setState(() => _selectedAddress = addr),
          onDateSelected: (date) => setState(() => _scheduledDeliveryDate = date),
          onSlotSelected: (slot) => setState(() => _selectedTimeSlot = slot),
          onPaymentMethodSelected: (_) {}, // Always COD â€” no-op
          onVoiceLandmarkRecorded: (path) => setState(() => _voiceLandmarkPath = path),
          onContinue: () => setState(() => _currentStep = 1),
        );
      case 1:
        return _buildReviewStep();
      default:
        return const SizedBox.shrink();
    }
  }

  Widget _buildReviewStep() {
    if (_selectedAddress == null || _selectedTimeSlot == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 48, color: AppTheme.error),
            const SizedBox(height: 16),
            const Text('Missing delivery details. Please go back.'),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () => setState(() => _currentStep = 0),
              child: const Text('Go Back'),
            ),
          ],
        ),
      );
    }

    return OrderReviewStep(
      deliveryAddress: _selectedAddress!,
      paymentMethod: _selectedPaymentMethod,
      deliveryType: _selectedDeliveryType,
      scheduledDeliveryDate: _scheduledDeliveryDate,
      timeSlot: _selectedTimeSlot!,
      onPlaceOrder: () => _placeOrder(),
      onBack: () => setState(() => _currentStep = 0),
    );
  }

  Future<void> _placeOrder() async {
    if (_isPlacingOrder) return;

    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (!authProvider.isLoggedIn) {
      showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        builder: (context) => CheckoutAuthSheet(
          onSuccess: () {
            // After auth success, wait a frame and retry placing order
            WidgetsBinding.instance.addPostFrameCallback((_) {
              _placeOrder();
            });
          },
        ),
      );
      return;
    }

    setState(() => _isPlacingOrder = true);

    final cartProvider = Provider.of<CartProvider>(context, listen: false);
    final orderProvider = Provider.of<OrderProvider>(context, listen: false);
    final walletProvider = Provider.of<WalletProvider>(context, listen: false);
    final paymentProvider = Provider.of<PaymentProvider>(context, listen: false);
    final user = authProvider.currentUser;

    if (_selectedAddress == null) {
      setState(() => _isPlacingOrder = false);
      return;
    }

    try {
      final userId = user?.id ?? 'user_001';
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      _stableOrderId ??= 'ord_${userId}_$timestamp';
      _stableOrderNumber ??= 'ORD$timestamp';

      try {
        final doc = await SupabaseConfig.client
            .from('orders')
            .select('id')
            .eq('id', _stableOrderId!)
            .maybeSingle();
        if (doc != null) {
          cartProvider.clearCart(user?.id);
          if (mounted) {
            context.go(
              '/customer/order-confirmation?orderId=$_stableOrderId&orderNumber=$_stableOrderNumber',
            );
          }
          return;
        }
      } catch (e) {
        debugPrint('Error recovering order state: $e');
      }

      if (!mounted) return;
      final locationProvider = Provider.of<LocationProvider>(context, listen: false);
      final configProvider = Provider.of<ShopConfigProvider>(context, listen: false);

      final distanceKm =
          locationProvider.distanceFromShopInMeters(
            latitude: _selectedAddress!.latitude,
            longitude: _selectedAddress!.longitude,
          ) /
          1000.0;

      final branches = configProvider.branches;
      final nearestBranch = ShopConfigService().getNearestBranch(
        _selectedAddress!.latitude,
        _selectedAddress!.longitude,
        branches,
      );

      final billing = BillingService.calculateBill(
        items: cartProvider.cartItems
            .map(
              (item) => OrderItem(
                id: item.id,
                productId: item.productId,
                productName: item.productName,
                productImage: item.productImage,
                unit: item.unit,
                quantity: item.quantity,
                price: item.price,
                originalPrice: item.originalPrice,
                discountPercentage: item.discountPercentage,
                totalPrice: item.totalPrice,
                shopId: item.shopId,
                shopName: item.shopName,
              ),
            )
            .toList(),
        deliveryType: _selectedDeliveryType,
        config: configProvider.shopConfig!,
        branch: nearestBranch,
        distanceKm: distanceKm,
        couponDiscount: cartProvider.discount,
      );

      final order = OrderModel(
        id: _stableOrderId!,
        orderNumber: _stableOrderNumber!,
        customerId: userId,
        customerName: user?.name ?? 'Customer',
        customerPhone: user?.phoneNumber ?? '',
        items: billing.items,
        subtotal: MonetaryValue(billing.subtotal),
        deliveryCharge: MonetaryValue(billing.deliveryCharge),
        tax: MonetaryValue(billing.tax),
        discount: MonetaryValue(cartProvider.discount),
        couponCode: cartProvider.appliedCoupon?.code,
        couponDiscount: cartProvider.appliedCoupon != null
            ? MonetaryValue(cartProvider.discount)
            : null,
        walletAmountUsed: MonetaryValue(cartProvider.walletAmountUsed),
        totalAmount: MonetaryValue(billing.grandTotal),
        paymentMethod: _selectedPaymentMethod,
        selectedPaymentMethod: _selectedPaymentMethod,
        deliveryType: _selectedDeliveryType,
        deliveryAddress: _selectedAddress!,
        voiceLandmarkUrl: _voiceLandmarkPath,
        // Always use the configurable slot ID (not display string)
        scheduledDeliveryDate: _scheduledDeliveryDate,
        timeSlot: _selectedTimeSlot,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
      );

      if (_selectedPaymentMethod == PaymentMethod.cod) {
        // Generate a 4-digit delivery verification OTP
        final otp = (1000 + Random().nextInt(9000)).toString();
        final codOrder = order.copyWith(otp: otp, paymentStatus: 'pending');
        await orderProvider.createOrder(codOrder);
        // NOTE: COD cashback is awarded on delivery confirmation (not here)
        // to prevent abuse. The delivery_detail_screen triggers cashback
        // when the rider marks the order as delivered.
        cartProvider.clearCart(user?.id);
        if (mounted) {
          context.go(
            '/customer/order-confirmation?orderId=${codOrder.id}&orderNumber=${codOrder.orderNumber}',
          );
        }
      } else if (_selectedPaymentMethod == PaymentMethod.credit) {
        final success = await paymentProvider.processCreditPayment(
          order.totalAmount.toDouble(),
          user!,
          authProvider,
        );
        if (success) {
          await orderProvider.createOrder(order);
          cartProvider.clearCart(user.id);
          if (mounted) {
            context.go(
              '/customer/order-confirmation?orderId=${order.id}&orderNumber=${order.orderNumber}',
            );
          }
        } else {
          if (mounted) {
            setState(() => _isPlacingOrder = false);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(paymentProvider.errorMessage ?? 'Credit check failed')),
            );
          }
        }
      } else if (_selectedPaymentMethod == PaymentMethod.razorpay) {
        // 1. Create the pending order locally first
        final pendingOrder = order.copyWith(status: OrderStatus.pending, paymentStatus: 'pending');
        await orderProvider.createOrder(pendingOrder);

        // 2. Launch Razorpay flow
        final rzpService = RazorpayService();
        rzpService.initialize(
          onSuccess: (response) async {
            rzpService.dispose();
            if (mounted) {
              setState(() => _isPlacingOrder = false);
              // 3. Show dialog to poll for webhook verification
              showDialog(
                context: context,
                barrierDismissible: false,
                builder: (context) => PaymentVerificationDialog(
                  orderId: pendingOrder.id,
                  orderNumber: pendingOrder.orderNumber,
                ),
              );
            }
          },
          onFailure: (response) async {
            rzpService.dispose();
            if (mounted) {
              setState(() => _isPlacingOrder = false);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(response.userFriendlyMessage),
                  backgroundColor: AppTheme.error,
                ),
              );
            }
          },
          onExternalWallet: (response) {
            // External wallet selected â€“ create pending order and confirm later
          },
        );
        rzpService.createOrder(
          amount: order.totalAmount.toDouble(),
          orderId: pendingOrder.id,
          customerId: user?.id ?? '',
          customerPhone: user?.phoneNumber ?? '',
          customerName: user?.name ?? 'Customer',
          customerEmail: user?.email ?? 'customer@fufajionline.com',
        );
        // Return here; callbacks above will handle navigation
        return;
      } else if (_selectedPaymentMethod == PaymentMethod.upi) {
        final upiUri = UpiPaymentService.generateUpiUri(
          orderId: order.orderNumber,
          amount: order.totalAmount.toDouble(),
          note: 'Fufaji Store Order ${order.orderNumber}',
        );
        final launched = await UpiPaymentService.launchUpiIntent(upiUri);
        if (launched) {
          final pendingOrder = order.copyWith(status: OrderStatus.pending);
          await orderProvider.createOrder(pendingOrder);
          cartProvider.clearCart(user?.id);
          if (mounted) {
            context.go(
              '/customer/order-confirmation?orderId=${pendingOrder.id}&orderNumber=${pendingOrder.orderNumber}',
            );
          }
        } else {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Could not launch UPI app. Please try another method.')),
            );
          }
        }
      } else if (_selectedPaymentMethod == PaymentMethod.wallet) {
        if (walletProvider.walletBalance < order.totalAmount.toDouble()) {
          setState(() => _isPlacingOrder = false);
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(const SnackBar(content: Text('Insufficient wallet balance')));
          return;
        }
        // FIX (Module 7 P0): route through the canonical OrderService.createOrder
        // path instead of WalletProvider.payWithWalletAndCreateOrder, which created
        // orders without ever deducting product stock. OrderService.createOrder's
        // transaction debits the wallet (walletAmountUsed) AND deducts stock
        // atomically, so setting walletAmountUsed to the full total here gets both
        // for free via the same path every other payment method already uses.
        final walletOrder = order.copyWith(
          status: OrderStatus.confirmed,
          paymentStatus: 'wallet_paid',
          walletAmountUsed: order.totalAmount,
        );
        final createdOrder = await orderProvider.createOrder(walletOrder);
        if (createdOrder != null) {
          // Cashback on wallet payment is awarded after delivery (not here)
          cartProvider.clearCart(user?.id);
          if (mounted) {
            context.go(
              '/customer/order-confirmation?orderId=${createdOrder.id}&orderNumber=${createdOrder.orderNumber}',
            );
          }
        } else {
          try {
            await NotificationRetryService().triggerAdminAlert(
              type: 'payment_failure',
              severity: 'high',
              title: 'Wallet Payment Failed',
              description:
                  'Wallet payment for user ${user?.id ?? "unknown"} of â‚¹${order.totalAmount.toStringAsFixed(0)} failed during transaction.',
            );
          } catch (e) {
            debugPrint('Error logging wallet failure alert: $e');
          }
          if (mounted) {
            setState(() => _isPlacingOrder = false);
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Order creation failed. Please try again.')),
            );
          }
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isPlacingOrder = false);
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Error: ${e.toString()}')));
      }
    } finally {
      if (mounted) setState(() => _isPlacingOrder = false);
    }
  }
}
