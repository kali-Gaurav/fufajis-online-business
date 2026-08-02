import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import '../../providers/auth_provider.dart';
import '../../providers/order_provider.dart';
import '../../providers/location_provider.dart';
import '../../providers/shop_config_provider.dart';
import '../../providers/cart_provider.dart';
import '../../services/checkout_configuration_service.dart';
import '../../models/user_model.dart';
import '../../models/payment_method.dart';
import '../../utils/app_theme.dart';
import 'voice_landmark_widget.dart';

/// Step 1 of checkout: Delivery Address + Delivery Time + Payment.
///
/// This widget is a **thin renderer**. All business logic (slot availability,
/// cutoffs, fee calculation, recommendations) is delegated to
/// [CheckoutConfigurationService]. The UI never calculates those things itself.
class DeliveryDetailsStep extends StatefulWidget {
  final Address? selectedAddress;
  final DateTime selectedDate;
  final String? selectedSlot;
  final PaymentMethod selectedPaymentMethod;
  final ValueChanged<Address> onAddressSelected;
  final ValueChanged<DateTime> onDateSelected;
  final ValueChanged<String> onSlotSelected;
  final ValueChanged<PaymentMethod> onPaymentMethodSelected;
  final ValueChanged<String?> onVoiceLandmarkRecorded;
  final VoidCallback onContinue;

  const DeliveryDetailsStep({
    super.key,
    this.selectedAddress,
    required this.selectedDate,
    this.selectedSlot,
    required this.selectedPaymentMethod,
    required this.onAddressSelected,
    required this.onDateSelected,
    required this.onSlotSelected,
    required this.onPaymentMethodSelected,
    required this.onVoiceLandmarkRecorded,
    required this.onContinue,
  });

  @override
  State<DeliveryDetailsStep> createState() => _DeliveryDetailsStepState();
}

class _DeliveryDetailsStepState extends State<DeliveryDetailsStep> {
  List<Address> _addresses = [];
  bool _loadingAddresses = false;

  // Computed from CheckoutConfigurationService — never calculated in UI
  CheckoutOptions? _checkoutOptions;
  bool _optionsReady = false;

  @override
  void initState() {
    super.initState();
    _loadAddresses();
    WidgetsBinding.instance.addPostFrameCallback((_) => _rebuildCheckoutOptions());
  }

  Future<void> _loadAddresses() async {
    setState(() => _loadingAddresses = true);
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final list = await authProvider.getAddresses();
    if (!mounted) return;
    setState(() {
      _addresses = list;
      if (_addresses.isNotEmpty && widget.selectedAddress == null) {
        final defaultAddr = _addresses.firstWhere(
          (a) => a.isDefault,
          orElse: () => _addresses.first,
        );
        widget.onAddressSelected(defaultAddr);
      }
      _loadingAddresses = false;
    });
  }

  /// Rebuilds [CheckoutOptions] from the service and auto-selects the
  /// recommended slot (or the user's previously-used slot).
  void _rebuildCheckoutOptions() {
    if (!mounted) return;

    final configProvider = Provider.of<ShopConfigProvider>(context, listen: false);
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final orderProvider = Provider.of<OrderProvider>(context, listen: false);
    final cartProvider = Provider.of<CartProvider>(context, listen: false);

    final service = CheckoutConfigurationService(
      config: configProvider.deliveryConfiguration,
    );

    final options = service.getCheckoutOptions(subtotal: cartProvider.subtotal);

    // Personalize: prefer the user's last-used slot if available
    final userId = authProvider.currentUser?.id;
    String? lastUsedSlotId;
    if (userId != null) {
      lastUsedSlotId = orderProvider.getLastUsedSlot(userId);
    }

    AvailableDeliveryOption? preferred;
    if (lastUsedSlotId != null) {
      try {
        preferred = options.allOptions.firstWhere((o) => o.slot.id == lastUsedSlotId);
      } catch (_) {}
    }
    preferred ??= options.recommended;

    setState(() {
      _checkoutOptions = options;
      _optionsReady = true;
    });

    // Auto-select the best slot if not already chosen
    if (preferred != null && widget.selectedSlot == null) {
      widget.onDateSelected(preferred.date);
      widget.onSlotSelected(preferred.slot.id);
    }

    service.trackEvent(CheckoutEvent.slotViewed);
  }

  DateTime _getToday() {
    final nowUtc = DateTime.now().toUtc();
    return nowUtc.add(const Duration(hours: 5, minutes: 30));
  }

  @override
  Widget build(BuildContext context) {
    final locationProvider = Provider.of<LocationProvider>(context);
    final isWithinZone = widget.selectedAddress != null &&
        locationProvider.isAddressWithinDeliveryRadius(widget.selectedAddress!);

    // Show spinner until checkout options are computed
    if (!_optionsReady || _checkoutOptions == null) {
      return const SizedBox(
        height: 200,
        child: Center(child: CircularProgressIndicator(color: AppTheme.primary)),
      );
    }

    final options = _checkoutOptions!;
    final canContinue = isWithinZone && widget.selectedSlot != null && options.canDeliver;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ── Delivery Address ──────────────────────────────────────────────
        _buildSectionHeader(
          'Delivery Address',
          onAction: () => context.go('/customer/addresses'),
          actionLabel: 'Change',
        ),
        _buildAddressSection(),

        const SizedBox(height: 24),

        // ── Delivery Time ─────────────────────────────────────────────────
        _buildSectionHeader('Delivery'),
        if (!options.canDeliver)
          _buildAlertCard(
            Icons.schedule,
            'No slots available',
            options.unavailableReason ?? 'Please try again tomorrow.',
            AppTheme.warning,
          )
        else ...[
          _buildDateSelector(options),
          const SizedBox(height: 16),
          _buildTimeSlotList(options),
        ],

        const SizedBox(height: 24),

        // ── Payment Method ────────────────────────────────────────────────
        _buildSectionHeader('Payment Method'),
        _buildPaymentSection(options),

        const SizedBox(height: 32),

        // ── Continue Button ───────────────────────────────────────────────
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: canContinue ? widget.onContinue : null,
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primary,
              foregroundColor: Colors.white,
              disabledBackgroundColor: AppTheme.grey200,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              elevation: 0,
            ),
            child: const Text(
              'Continue to Review',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
          ),
        ),
      ],
    );
  }

  // ── Section Header ──────────────────────────────────────────────────────

  Widget _buildSectionHeader(String title, {VoidCallback? onAction, String? actionLabel}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppTheme.grey900,
            ),
          ),
          if (onAction != null)
            TextButton(
              onPressed: onAction,
              child: Text(
                actionLabel ?? 'Change',
                style: const TextStyle(color: AppTheme.primary, fontWeight: FontWeight.bold),
              ),
            ),
        ],
      ),
    );
  }

  // ── Address Section ─────────────────────────────────────────────────────

  Widget _buildAddressSection() {
    if (_loadingAddresses) {
      return const Center(child: CircularProgressIndicator());
    }

    if (widget.selectedAddress == null) {
      return _buildAlertCard(
        Icons.location_off,
        'No address selected',
        'Please add or select a delivery address',
        AppTheme.error,
      );
    }

    final addr = widget.selectedAddress!;
    final locationProvider = Provider.of<LocationProvider>(context, listen: false);
    final isInZone = locationProvider.isAddressWithinDeliveryRadius(addr);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isInZone ? AppTheme.grey200 : AppTheme.error.withValues(alpha: 0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                addr.label.toLowerCase() == 'home' ? Icons.home : Icons.work,
                color: AppTheme.primary,
              ),
              const SizedBox(width: 12),
              Text(
                addr.label,
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(addr.fullAddress, style: const TextStyle(color: AppTheme.grey600, fontSize: 14)),
          if (!isInZone) ...[
            const SizedBox(height: 12),
            Text(
              locationProvider.deliveryZoneMessageFor(addr),
              style: const TextStyle(
                color: AppTheme.error,
                fontSize: 12,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
          const SizedBox(height: 12),
          VoiceLandmarkWidget(onRecordingComplete: widget.onVoiceLandmarkRecorded),
        ],
      ),
    );
  }

  // ── Date Selector ───────────────────────────────────────────────────────

  Widget _buildDateSelector(CheckoutOptions options) {
    final dates = options.availableDates;
    if (dates.isEmpty) return const SizedBox.shrink();
    final today = _getToday();

    return Row(
      children: dates.map((date) {
        final isSelected = widget.selectedDate.day == date.day &&
            widget.selectedDate.month == date.month &&
            widget.selectedDate.year == date.year;
        final label = date.day == today.day ? 'Today' : 'Tomorrow';
        return Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: _buildDateButton(label, date, isSelected),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildDateButton(String label, DateTime date, bool isSelected) {
    return InkWell(
      onTap: () => widget.onDateSelected(date),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primary : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: isSelected ? AppTheme.primary : AppTheme.grey300),
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: TextStyle(
            fontWeight: FontWeight.bold,
            color: isSelected ? Colors.white : AppTheme.grey700,
          ),
        ),
      ),
    );
  }

  // ── Time Slot List ──────────────────────────────────────────────────────

  Widget _buildTimeSlotList(CheckoutOptions options) {
    final configProvider = Provider.of<ShopConfigProvider>(context, listen: false);
    final slots = options.optionsForDate(widget.selectedDate);

    if (slots.isEmpty) {
      return _buildAlertCard(
        Icons.schedule_outlined,
        'No slots today',
        'All slots for today have passed. Please select Tomorrow.',
        AppTheme.grey500,
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Available Time',
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppTheme.grey600),
        ),
        const SizedBox(height: 12),
        ...slots.map((option) {
          final isSelected = widget.selectedSlot == option.slot.id;
          final isRecommended = option.isRecommended;

          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              onTap: () {
                widget.onSlotSelected(option.slot.id);
                CheckoutConfigurationService(
                  config: configProvider.deliveryConfiguration,
                ).trackEvent(
                  isRecommended
                      ? CheckoutEvent.recommendedSlotAccepted
                      : CheckoutEvent.slotSelected,
                  properties: {'slotId': option.slot.id},
                );
              },
              borderRadius: BorderRadius.circular(12),
              child: Container(
                // Min 56dp height for accessibility (>48dp touch target)
                constraints: const BoxConstraints(minHeight: 56),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(
                  color: isSelected ? AppTheme.primary.withValues(alpha: 0.07) : Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isSelected ? AppTheme.primary : AppTheme.grey300,
                    width: isSelected ? 2 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      isSelected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                      color: isSelected ? AppTheme.primary : AppTheme.grey400,
                      size: 20,
                    ),
                    const SizedBox(width: 12),
                    Text(
                      option.slot.displayName,
                      style: TextStyle(
                        fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
                        color: AppTheme.grey900,
                        fontSize: 15,
                      ),
                    ),
                    const Spacer(),
                    if (isRecommended)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppTheme.success.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.star, color: AppTheme.success, size: 12),
                            SizedBox(width: 4),
                            Text(
                              'Recommended',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: AppTheme.success,
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  // ── Payment Section ─────────────────────────────────────────────────────

  Widget _buildPaymentSection(CheckoutOptions options) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.grey200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Cash on Delivery',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
          const SizedBox(height: 4),
          const Text(
            'Pay when your order arrives. No advance needed.',
            style: TextStyle(color: AppTheme.grey600, fontSize: 14),
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AppTheme.primary.withValues(alpha: 0.07),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppTheme.primary),
            ),
            child: const Row(
              children: [
                Icon(Icons.check_circle, color: AppTheme.primary, size: 20),
                SizedBox(width: 8),
                Text(
                  'Cash on Delivery',
                  style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.primary),
                ),
              ],
            ),
          ),
          // Delivery fee nudge
          if (options.amountNeededForFree > 0) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.warning.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const Icon(Icons.local_shipping, color: AppTheme.warning, size: 16),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Add ₹${options.amountNeededForFree.round()} more for FREE delivery'
                      ' (saves ₹${options.deliveryFee.round()})',
                      style: const TextStyle(
                        color: AppTheme.warning,
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          if (options.isDeliveryFree) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.success.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Row(
                children: [
                  Icon(Icons.check_circle, color: AppTheme.success, size: 16),
                  SizedBox(width: 8),
                  Text(
                    'Free delivery on this order! 🎉',
                    style: TextStyle(
                      color: AppTheme.success,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  // ── Alert Card ──────────────────────────────────────────────────────────

  Widget _buildAlertCard(IconData icon, String title, String subtitle, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 32),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: color),
                ),
                Text(
                  subtitle,
                  style: TextStyle(fontSize: 14, color: color.withValues(alpha: 0.8)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
