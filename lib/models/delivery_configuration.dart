import 'package:flutter/material.dart';

// ─────────────────────────────────────────────────────────────────────────────
// BusinessStatus
// ─────────────────────────────────────────────────────────────────────────────

enum BusinessStatus {
  open,
  closed,
  holiday,
  maintenance;

  String get displayName {
    switch (this) {
      case BusinessStatus.open:
        return 'Open';
      case BusinessStatus.closed:
        return 'Closed';
      case BusinessStatus.holiday:
        return 'Holiday';
      case BusinessStatus.maintenance:
        return 'Maintenance';
    }
  }

  bool get isAcceptingOrders => this == BusinessStatus.open;

  String toJson() => name;

  static BusinessStatus fromJson(String? value) {
    switch (value) {
      case 'open':
        return BusinessStatus.open;
      case 'holiday':
        return BusinessStatus.holiday;
      case 'maintenance':
        return BusinessStatus.maintenance;
      case 'closed':
      default:
        return BusinessStatus.closed;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DeliverySlotConfig
// ─────────────────────────────────────────────────────────────────────────────

/// A single delivery time slot.
///
/// Slots are identified by [id] (e.g. `slot_morning`) which is stored in the
/// database. [displayName] is the human-readable label rendered in the UI.
/// [cutoffTime] is the latest time at which the slot can still be selected for
/// *today*. After cutoff, the slot is hidden for today and tomorrow's copy is
/// shown instead.
class DeliverySlotConfig {
  final String id;
  final String displayName;
  final TimeOfDay startTime;
  final TimeOfDay endTime;

  /// Cutoff: the last moment a customer can pick this slot for today.
  /// After this time, the slot is no longer available for today.
  final TimeOfDay cutoffTime;

  /// Approximate preparation time in minutes (e.g., 45).
  final int preparationMinutes;

  /// Maximum orders in this slot.
  final int capacity;

  /// Lower number = higher priority (shown first).
  final int priority;

  final bool enabled;

  const DeliverySlotConfig({
    required this.id,
    required this.displayName,
    required this.startTime,
    required this.endTime,
    required this.cutoffTime,
    this.preparationMinutes = 45,
    this.capacity = 50,
    this.priority = 0,
    this.enabled = true,
  });

  /// Whether this slot can still be selected for [date].
  ///
  /// If [date] is today, we compare [now] against [cutoffTime].
  /// If [date] is in the future, the slot is always available (if enabled).
  bool isAvailableFor(DateTime date, DateTime now) {
    if (!enabled) return false;
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime(date.year, date.month, date.day);
    if (target.isAfter(today)) return true; // future date — always available
    if (target.isBefore(today)) return false; // past date

    // Same day: check cutoff
    final cutoffMinutes = cutoffTime.hour * 60 + cutoffTime.minute;
    final nowMinutes = now.hour * 60 + now.minute;
    return nowMinutes < cutoffMinutes;
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'displayName': displayName,
      'startHour': startTime.hour,
      'startMinute': startTime.minute,
      'endHour': endTime.hour,
      'endMinute': endTime.minute,
      'cutoffHour': cutoffTime.hour,
      'cutoffMinute': cutoffTime.minute,
      'preparationMinutes': preparationMinutes,
      'capacity': capacity,
      'priority': priority,
      'enabled': enabled,
    };
  }

  factory DeliverySlotConfig.fromMap(Map<String, dynamic> map) {
    return DeliverySlotConfig(
      id: map['id'] as String? ?? '',
      displayName: map['displayName'] as String? ?? '',
      startTime: TimeOfDay(
        hour: map['startHour'] as int? ?? 9,
        minute: map['startMinute'] as int? ?? 0,
      ),
      endTime: TimeOfDay(
        hour: map['endHour'] as int? ?? 12,
        minute: map['endMinute'] as int? ?? 0,
      ),
      cutoffTime: TimeOfDay(
        hour: map['cutoffHour'] as int? ?? 8,
        minute: map['cutoffMinute'] as int? ?? 0,
      ),
      preparationMinutes: map['preparationMinutes'] as int? ?? 45,
      capacity: map['capacity'] as int? ?? 50,
      priority: map['priority'] as int? ?? 0,
      enabled: map['enabled'] as bool? ?? true,
    );
  }

  DeliverySlotConfig copyWith({
    String? id,
    String? displayName,
    TimeOfDay? startTime,
    TimeOfDay? endTime,
    TimeOfDay? cutoffTime,
    int? preparationMinutes,
    int? capacity,
    int? priority,
    bool? enabled,
  }) {
    return DeliverySlotConfig(
      id: id ?? this.id,
      displayName: displayName ?? this.displayName,
      startTime: startTime ?? this.startTime,
      endTime: endTime ?? this.endTime,
      cutoffTime: cutoffTime ?? this.cutoffTime,
      preparationMinutes: preparationMinutes ?? this.preparationMinutes,
      capacity: capacity ?? this.capacity,
      priority: priority ?? this.priority,
      enabled: enabled ?? this.enabled,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DeliveryFeeConfig
// ─────────────────────────────────────────────────────────────────────────────

/// Delivery fee rules. All values can be overridden from Firestore without a
/// code deployment.
class DeliveryFeeConfig {
  /// Orders at or above this amount get free delivery.
  final double freeDeliveryThreshold;

  /// Flat delivery fee charged for orders below [freeDeliveryThreshold].
  final double flatDeliveryFee;

  /// Whether delivery is free for all orders, regardless of amount.
  final bool alwaysFree;

  const DeliveryFeeConfig({
    this.freeDeliveryThreshold = 300.0,
    this.flatDeliveryFee = 20.0,
    this.alwaysFree = false,
  });

  /// Calculates the delivery charge for a given subtotal.
  double calculateCharge(double subtotal) {
    if (alwaysFree) return 0.0;
    return subtotal >= freeDeliveryThreshold ? 0.0 : flatDeliveryFee;
  }

  /// Whether delivery is free for [subtotal].
  bool isFree(double subtotal) => calculateCharge(subtotal) == 0.0;

  /// Amount needed to qualify for free delivery. Returns 0 if already free.
  double amountNeededForFree(double subtotal) {
    if (isFree(subtotal)) return 0.0;
    return freeDeliveryThreshold - subtotal;
  }

  Map<String, dynamic> toMap() {
    return {
      'freeDeliveryThreshold': freeDeliveryThreshold,
      'flatDeliveryFee': flatDeliveryFee,
      'alwaysFree': alwaysFree,
    };
  }

  factory DeliveryFeeConfig.fromMap(Map<String, dynamic> map) {
    return DeliveryFeeConfig(
      freeDeliveryThreshold: (map['freeDeliveryThreshold'] as num? ?? 300.0).toDouble(),
      flatDeliveryFee: (map['flatDeliveryFee'] as num? ?? 20.0).toDouble(),
      alwaysFree: map['alwaysFree'] as bool? ?? false,
    );
  }

  DeliveryFeeConfig copyWith({
    double? freeDeliveryThreshold,
    double? flatDeliveryFee,
    bool? alwaysFree,
  }) {
    return DeliveryFeeConfig(
      freeDeliveryThreshold: freeDeliveryThreshold ?? this.freeDeliveryThreshold,
      flatDeliveryFee: flatDeliveryFee ?? this.flatDeliveryFee,
      alwaysFree: alwaysFree ?? this.alwaysFree,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DeliveryConfiguration
// ─────────────────────────────────────────────────────────────────────────────

/// Top-level delivery configuration domain.
///
/// This is the single source of truth for all delivery-related business rules.
/// It is versioned so historical orders can be traced back to the exact rules
/// they were placed under.
class DeliveryConfiguration {
  /// Version incremented whenever configuration changes. Stored on orders.
  final int configVersion;

  final BusinessStatus businessStatus;

  /// Optional message shown to customers when deliveries are unavailable
  /// (e.g., "Deliveries unavailable today due to heavy rain.").
  final String? unavailableMessage;

  final List<DeliverySlotConfig> slots;
  final DeliveryFeeConfig feeConfig;

  /// Days of week on which the shop is closed (1=Monday, 7=Sunday).
  final List<int> closedWeekdays;

  /// Specific dates on which the shop is closed (formatted yyyy-MM-dd).
  final List<String> holidayDates;

  const DeliveryConfiguration({
    this.configVersion = 1,
    this.businessStatus = BusinessStatus.open,
    this.unavailableMessage,
    required this.slots,
    this.feeConfig = const DeliveryFeeConfig(),
    this.closedWeekdays = const [],
    this.holidayDates = const [],
  });

  /// Default configuration with standard 3-slot schedule.
  static DeliveryConfiguration get defaultConfig => const DeliveryConfiguration(
    configVersion: 1,
    businessStatus: BusinessStatus.open,
    slots: [
      DeliverySlotConfig(
        id: 'slot_morning',
        displayName: '9 AM – 12 PM',
        startTime: TimeOfDay(hour: 9, minute: 0),
        endTime: TimeOfDay(hour: 12, minute: 0),
        cutoffTime: TimeOfDay(hour: 8, minute: 0),
        preparationMinutes: 45,
        capacity: 50,
        priority: 1,
        enabled: true,
      ),
      DeliverySlotConfig(
        id: 'slot_afternoon',
        displayName: '3 PM – 5 PM',
        startTime: TimeOfDay(hour: 15, minute: 0),
        endTime: TimeOfDay(hour: 17, minute: 0),
        cutoffTime: TimeOfDay(hour: 14, minute: 0),
        preparationMinutes: 45,
        capacity: 40,
        priority: 2,
        enabled: true,
      ),
      DeliverySlotConfig(
        id: 'slot_evening',
        displayName: '6 PM – 9 PM',
        startTime: TimeOfDay(hour: 18, minute: 0),
        endTime: TimeOfDay(hour: 21, minute: 0),
        cutoffTime: TimeOfDay(hour: 17, minute: 30),
        preparationMinutes: 45,
        capacity: 40,
        priority: 3,
        enabled: true,
      ),
    ],
    feeConfig: DeliveryFeeConfig(
      freeDeliveryThreshold: 300.0,
      flatDeliveryFee: 20.0,
      alwaysFree: false,
    ),
    closedWeekdays: [],
    holidayDates: [],
  );

  /// Whether the shop is accepting orders right now.
  bool get isAcceptingOrders => businessStatus.isAcceptingOrders;

  /// Whether [date] is a holiday or closed weekday.
  bool isClosedOn(DateTime date) {
    if (closedWeekdays.contains(date.weekday)) return true;
    final dateStr =
        '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
    return holidayDates.contains(dateStr);
  }

  /// Sorted, enabled slots.
  List<DeliverySlotConfig> get sortedSlots =>
      [...slots.where((s) => s.enabled)]..sort((a, b) => a.priority.compareTo(b.priority));

  Map<String, dynamic> toMap() {
    return {
      'configVersion': configVersion,
      'businessStatus': businessStatus.toJson(),
      'unavailableMessage': unavailableMessage,
      'slots': slots.map((s) => s.toMap()).toList(),
      'feeConfig': feeConfig.toMap(),
      'closedWeekdays': closedWeekdays,
      'holidayDates': holidayDates,
    };
  }

  factory DeliveryConfiguration.fromMap(Map<String, dynamic> map) {
    return DeliveryConfiguration(
      configVersion: map['configVersion'] as int? ?? 1,
      businessStatus: BusinessStatus.fromJson(map['businessStatus'] as String?),
      unavailableMessage: map['unavailableMessage'] as String?,
      slots:
          (map['slots'] as List?)
              ?.map((s) => DeliverySlotConfig.fromMap(Map<String, dynamic>.from(s as Map)))
              .toList() ??
          DeliveryConfiguration.defaultConfig.slots,
      feeConfig:
          map['feeConfig'] != null
              ? DeliveryFeeConfig.fromMap(Map<String, dynamic>.from(map['feeConfig'] as Map))
              : const DeliveryFeeConfig(),
      closedWeekdays:
          (map['closedWeekdays'] as List?)?.map((e) => e as int).toList() ?? [],
      holidayDates:
          (map['holidayDates'] as List?)?.map((e) => e as String).toList() ?? [],
    );
  }

  DeliveryConfiguration copyWith({
    int? configVersion,
    BusinessStatus? businessStatus,
    String? unavailableMessage,
    List<DeliverySlotConfig>? slots,
    DeliveryFeeConfig? feeConfig,
    List<int>? closedWeekdays,
    List<String>? holidayDates,
  }) {
    return DeliveryConfiguration(
      configVersion: configVersion ?? this.configVersion,
      businessStatus: businessStatus ?? this.businessStatus,
      unavailableMessage: unavailableMessage ?? this.unavailableMessage,
      slots: slots ?? this.slots,
      feeConfig: feeConfig ?? this.feeConfig,
      closedWeekdays: closedWeekdays ?? this.closedWeekdays,
      holidayDates: holidayDates ?? this.holidayDates,
    );
  }
}
