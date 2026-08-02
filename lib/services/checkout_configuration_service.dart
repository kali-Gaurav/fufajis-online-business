import 'package:flutter/foundation.dart';
import '../models/delivery_configuration.dart';

// ─────────────────────────────────────────────────────────────────────────────
// CheckoutOptions — the value object the UI asks for
// ─────────────────────────────────────────────────────────────────────────────

/// A date + slot combination that the customer can choose.
class AvailableDeliveryOption {
  final DateTime date;
  final DeliverySlotConfig slot;
  final bool isRecommended;

  const AvailableDeliveryOption({
    required this.date,
    required this.slot,
    required this.isRecommended,
  });

  /// Human-readable date label.
  String get dateLabel {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime(date.year, date.month, date.day);
    if (target == today) return 'Today';
    if (target == today.add(const Duration(days: 1))) return 'Tomorrow';
    return '${date.day}/${date.month}';
  }
}

/// The complete result of `CheckoutConfigurationService.getCheckoutOptions()`.
///
/// The UI should call this once and use the returned data to render itself.
/// No business logic should live in the UI.
class CheckoutOptions {
  /// Whether the shop is currently accepting orders.
  final bool canDeliver;

  /// Message to show if [canDeliver] is false.
  final String? unavailableReason;

  /// Recommended slot (pre-selected in UI). Null if no slots are available.
  final AvailableDeliveryOption? recommended;

  /// All available delivery options, sorted by date then priority.
  final List<AvailableDeliveryOption> allOptions;

  /// The dates for which at least one slot is available.
  final List<DateTime> availableDates;

  /// Delivery charge for the given subtotal.
  final double deliveryFee;

  /// Whether delivery is free.
  final bool isDeliveryFree;

  /// Amount needed to qualify for free delivery.
  final double amountNeededForFree;

  /// Config version used to calculate these options. Store with order.
  final int configVersion;

  const CheckoutOptions({
    required this.canDeliver,
    this.unavailableReason,
    this.recommended,
    this.allOptions = const [],
    this.availableDates = const [],
    required this.deliveryFee,
    required this.isDeliveryFree,
    required this.amountNeededForFree,
    required this.configVersion,
  });

  /// Returns all available options for a specific [date].
  List<AvailableDeliveryOption> optionsForDate(DateTime date) {
    final target = DateTime(date.year, date.month, date.day);
    return allOptions
        .where((o) =>
            DateTime(o.date.year, o.date.month, o.date.day) == target)
        .toList();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// CheckoutEvent — analytics events
// ─────────────────────────────────────────────────────────────────────────────

enum CheckoutEvent {
  checkoutStarted,
  addressConfirmed,
  slotViewed,
  slotSelected,
  recommendedSlotAccepted,
  slotChanged,
  reviewOpened,
  orderPlaced,
  checkoutCancelled;
}

// ─────────────────────────────────────────────────────────────────────────────
// CheckoutConfigurationService
// ─────────────────────────────────────────────────────────────────────────────

/// **Single source of truth for all checkout decisions.**
///
/// The UI should ask this service for `CheckoutOptions` and render them.
/// It should never calculate:
///   - delivery fee
///   - slot availability / cutoff logic
///   - recommended slot
///   - business status
///   - holidays
///
/// Usage:
/// ```dart
/// final service = CheckoutConfigurationService(config: deliveryConfig);
/// final options = service.getCheckoutOptions(subtotal: cartProvider.subtotal);
/// ```
class CheckoutConfigurationService {
  final DeliveryConfiguration config;

  /// How many days ahead to show (Today = 0, Tomorrow = 1).
  final int daysAhead;

  CheckoutConfigurationService({
    required this.config,
    this.daysAhead = 1,
  });

  /// Returns the full [CheckoutOptions] for the given [subtotal] and [now].
  ///
  /// [now] can be injected in tests to simulate different times of day.
  CheckoutOptions getCheckoutOptions({
    required double subtotal,
    DateTime? now,
  }) {
    final currentTime = now ?? DateTime.now();
    final today = DateTime(currentTime.year, currentTime.month, currentTime.day);

    // 1. Check business status
    if (!config.isAcceptingOrders) {
      return CheckoutOptions(
        canDeliver: false,
        unavailableReason:
            config.unavailableMessage ?? 'Deliveries are currently unavailable.',
        deliveryFee: config.feeConfig.calculateCharge(subtotal),
        isDeliveryFree: config.feeConfig.isFree(subtotal),
        amountNeededForFree: config.feeConfig.amountNeededForFree(subtotal),
        configVersion: config.configVersion,
      );
    }

    // 2. Build date list (Today + daysAhead days)
    final allOptions = <AvailableDeliveryOption>[];
    final availableDates = <DateTime>[];

    for (int d = 0; d <= daysAhead; d++) {
      final date = today.add(Duration(days: d));

      // Skip closed days
      if (config.isClosedOn(date)) continue;

      bool dateHasSlots = false;
      for (final slot in config.sortedSlots) {
        if (!slot.isAvailableFor(date, currentTime)) continue;
        allOptions.add(AvailableDeliveryOption(
          date: date,
          slot: slot,
          isRecommended: false, // set below
        ));
        dateHasSlots = true;
      }

      if (dateHasSlots) availableDates.add(date);
    }

    if (allOptions.isEmpty) {
      return CheckoutOptions(
        canDeliver: false,
        unavailableReason:
            config.unavailableMessage ??
            'No delivery slots available. Please try again tomorrow.',
        deliveryFee: config.feeConfig.calculateCharge(subtotal),
        isDeliveryFree: config.feeConfig.isFree(subtotal),
        amountNeededForFree: config.feeConfig.amountNeededForFree(subtotal),
        configVersion: config.configVersion,
      );
    }

    // 3. Mark the first option as recommended
    final recommendedOption = AvailableDeliveryOption(
      date: allOptions.first.date,
      slot: allOptions.first.slot,
      isRecommended: true,
    );

    final optionsWithRecommended = [
      recommendedOption,
      ...allOptions.skip(1),
    ];

    final deliveryFee = config.feeConfig.calculateCharge(subtotal);

    return CheckoutOptions(
      canDeliver: true,
      recommended: recommendedOption,
      allOptions: optionsWithRecommended,
      availableDates: availableDates,
      deliveryFee: deliveryFee,
      isDeliveryFree: deliveryFee == 0,
      amountNeededForFree: config.feeConfig.amountNeededForFree(subtotal),
      configVersion: config.configVersion,
    );
  }

  /// Resolves a [slotId] back to a [DeliverySlotConfig].
  ///
  /// The order stores the slot ID. Use this to look up the display name.
  DeliverySlotConfig? resolveSlot(String slotId) {
    try {
      return config.slots.firstWhere((s) => s.id == slotId);
    } catch (_) {
      return null;
    }
  }

  /// Track a checkout analytics event.
  ///
  /// Currently prints in debug mode. Wire to Firebase Analytics or Mixpanel.
  void trackEvent(
    CheckoutEvent event, {
    Map<String, dynamic>? properties,
  }) {
    if (kDebugMode) {
      debugPrint('[Checkout Analytics] ${event.name} ${properties ?? ''}');
    }
    // TODO: wire to analytics service
    // analyticsService.logEvent(event.name, properties);
  }
}
