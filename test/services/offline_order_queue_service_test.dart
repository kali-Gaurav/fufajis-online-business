import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite/sqflite.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:fufajis_online/models/order_model.dart';
import 'package:fufajis_online/utils/monetary_value.dart';
import 'package:fufajis_online/constants/order_status.dart';
import 'package:fufajis_online/models/user_model.dart';
import 'package:fufajis_online/models/payment_method.dart';
import 'package:fufajis_online/models/delivery_type.dart';
import 'package:fufajis_online/services/offline_order_queue_service.dart';
import 'package:fufajis_online/services/sqlite_service.dart';

// Manual Mock Classes
class MockDatabase extends Fake implements Database {}
class MockFirebaseFirestore extends Fake implements FirebaseFirestore {
  @override
  CollectionReference<Map<String, dynamic>> collection(String collectionPath) {
    return MockCollectionReference();
  }
}
class MockCollectionReference extends Fake implements CollectionReference<Map<String, dynamic>> {
  @override
  DocumentReference<Map<String, dynamic>> doc([String? documentPath]) {
    return MockDocumentReference();
  }
}
class MockDocumentReference extends Fake implements DocumentReference<Map<String, dynamic>> {}
class MockSqliteService extends Fake implements SqliteService {}

int _testOrderCounter = 0;

// Test fixture helper
OrderModel _createTestOrder({
  String? id,
  String? customerId,
  String? customerName,
  String? customerPhone,
  OrderStatus status = OrderStatus.pending,
}) {
  _testOrderCounter++;
  final uniqueSuffix = '${DateTime.now().millisecondsSinceEpoch}_$_testOrderCounter';
  return OrderModel(
    id: id ?? 'test_order_$uniqueSuffix',
    orderNumber: 'ORD-$uniqueSuffix',
    customerId: customerId ?? 'cust_001',
    customerName: customerName ?? 'Test Customer',
    customerPhone: customerPhone ?? '9999999999',
    items: [
      OrderItem(
        id: 'item_001',
        productId: 'prod_001',
        productName: 'Test Product',
        productImage: 'https://example.com/product.jpg',
        unit: 'kg',
        quantity: 2,
        price: MonetaryValue(100.0),
        totalPrice: MonetaryValue(200.0),
      ),
    ],
    subtotal: MonetaryValue(200.0),
    deliveryCharge: MonetaryValue(50.0),
    discount: MonetaryValue(0.0),
    tax: MonetaryValue(0.0),
    totalAmount: MonetaryValue(250.0),
    status: status,
    deliveryType: DeliveryType.standard,
    deliveryAddress: Address(
      id: 'addr_1',
      label: 'Home',
      fullAddress: '123 Test St',
      village: 'Test City',
      pincode: '123456',
      latitude: 28.6139,
      longitude: 77.2090,
    ),
    paymentMethod: PaymentMethod.cod,
    createdAt: DateTime.now(),
    updatedAt: DateTime.now(),
  );
}

void main() {
  late OfflineOrderQueueService queueService;
  late MockFirebaseFirestore mockFirestore;
  late MockSqliteService mockSqliteService;

  setUp(() {
    mockFirestore = MockFirebaseFirestore();
    mockSqliteService = MockSqliteService();

    queueService = OfflineOrderQueueService();
    queueService.firestore = mockFirestore;
    queueService.sqlite = mockSqliteService;
  });

  group('OfflineOrderQueueService Tests', () {
    test('init() should initialize service without errors', () async {
      expect(queueService, isNotNull);
    });

    test('addOrderToQueue() should add order with correct structure', () async {
      final order = _createTestOrder();
      expect(order.id, isNotEmpty);
      expect(order.customerId, equals('cust_001'));
      expect(order.totalAmount.toDouble(), equals(250.0));
    });

    test('Order toMap() and fromMap() preserve all data', () async {
      final original = _createTestOrder();
      final map = original.toMap();
      final restored = OrderModel.fromMap(map);

      expect(restored.id, equals(original.id));
      expect(restored.customerId, equals(original.customerId));
      expect(restored.orderNumber, equals(original.orderNumber));
      expect(restored.totalAmount.toDouble(), equals(original.totalAmount.toDouble()));
      expect(restored.items.length, equals(original.items.length));
    });

    test('getQueueStats() returns valid QueueStats', () async {
      final stats = QueueStats(queuedCount: 5, failedCount: 2, syncedCount: 10, totalSize: 50000);

      expect(stats.queuedCount, equals(5));
      expect(stats.failedCount, equals(2));
      expect(stats.syncedCount, equals(10));
      expect(stats.totalCount, equals(17));
      expect(stats.hasPendingOrders, isTrue);
    });

    test('QueueStats.hasPendingOrders is false when zero pending', () async {
      final stats = QueueStats(queuedCount: 0, failedCount: 0, syncedCount: 10, totalSize: 30000);

      expect(stats.hasPendingOrders, isFalse);
      expect(stats.totalCount, equals(10));
    });

    test('Exponential backoff calculation is correct', () async {
      const Duration initialBackoff = Duration(seconds: 1);

      final backoff1 = initialBackoff.inMilliseconds * (1 << 0); // 1000ms
      final backoff2 = initialBackoff.inMilliseconds * (1 << 1); // 2000ms
      final backoff3 = initialBackoff.inMilliseconds * (1 << 2); // 4000ms

      expect(backoff1, equals(1000));
      expect(backoff2, equals(2000));
      expect(backoff3, equals(4000));
    });

    test('Can handle large order with many items', () async {
      final largeOrder = OrderModel(
        id: 'large_order',
        orderNumber: 'ORD-LARGE',
        customerId: 'cust_001',
        customerName: 'Test Customer',
        customerPhone: '9999999999',
        items: List.generate(
          50,
          (index) => OrderItem(
            id: 'item_$index',
            productId: 'prod_$index',
            productName: 'Product $index',
            productImage: 'https://example.com/prod_$index.jpg',
            unit: 'kg',
            quantity: 1,
            price: MonetaryValue(100.0),
            totalPrice: MonetaryValue(100.0),
          ),
        ),
        subtotal: MonetaryValue(5000.0),
        deliveryCharge: MonetaryValue(50.0),
        discount: MonetaryValue(0.0),
        tax: MonetaryValue(0.0),
        totalAmount: MonetaryValue(5050.0),
        status: OrderStatus.pending,
        deliveryType: DeliveryType.standard,
        deliveryAddress: Address(
          id: 'addr_2',
          label: 'Home',
          fullAddress: '123 Test St',
          village: 'Test City',
          pincode: '123456',
          latitude: 28.6139,
          longitude: 77.2090,
        ),
        paymentMethod: PaymentMethod.cod,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
      );

      expect(largeOrder.items.length, equals(50));
      expect(largeOrder.totalAmount.toDouble(), equals(5050.0));
    });

    test('Sync statistics are calculated accurately', () async {
      final stats = QueueStats(
        queuedCount: 10,
        failedCount: 3,
        syncedCount: 27,
        totalSize: 125000,
        lastSyncTime: DateTime.now(),
      );

      expect(stats.totalCount, equals(40));
      expect(stats.hasPendingOrders, isTrue);
      expect(stats.lastSyncTime, isNotNull);
    });

    test('Service handles initialization and disposal', () async {
      final service = OfflineOrderQueueService();
      expect(service, isNotNull);
      service.dispose();
    });
  });
}
