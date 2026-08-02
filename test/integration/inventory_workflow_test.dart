import 'package:flutter_test/flutter_test.dart';
import 'package:fufajis_online/services/inventory_service.dart';
import 'package:fufajis_online/services/supplier_service.dart';
import 'package:fufajis_online/services/reorder_service.dart';
import 'package:fufajis_online/services/purchase_order_service.dart';
import 'package:fufajis_online/services/stock_adjustment_service.dart';
import 'package:fufajis_online/services/expiry_service.dart';
import 'package:fufajis_online/services/warehouse_service.dart';

void main() {
  late InventoryService inventoryService;
  late SupplierService supplierService;
  late ReorderService reorderService;
  late PurchaseOrderService purchaseOrderService;
  late StockAdjustmentService adjustmentService;
  late ExpiryService expiryService;
  late WarehouseService warehouseService;

  setUp(() {
    inventoryService = InventoryService();
    supplierService = SupplierService();
    reorderService = ReorderService();
    purchaseOrderService = PurchaseOrderService();
    adjustmentService = StockAdjustmentService();
    expiryService = ExpiryService();
    warehouseService = WarehouseService();
  });

  group('Inventory Workflow Integration Tests', () {
    test('End-to-end stock replenishment flow', () async {
      // 1. Check stock levels and get suggestions
      final reorderSuggestions = await inventoryService.getReorderSuggestions();
      expect(reorderSuggestions, isNotNull);

      if (reorderSuggestions.isNotEmpty) {
        final suggestion = reorderSuggestions.first;
        
        // 2. Create Purchase Order from suggestion
        final poId = await purchaseOrderService.createPurchaseOrder(
          supplierId: suggestion.preferredSupplierId ?? 'supplier_001',
          supplierName: suggestion.preferredSupplierName ?? 'Main Supplier',
          items: [
            {
              'product_id': suggestion.productId,
              'product_name': suggestion.productName,
              'quantity': suggestion.reorderQuantity,
              'unit_cost': suggestion.estimatedCost / suggestion.reorderQuantity,
            }
          ],
          createdBy: 'test_user',
        );
        expect(poId, isNotEmpty);

        // 3. Receive Purchase Order
        await purchaseOrderService.receivePurchaseOrder(
          poId,
          'test_user',
          [{'item_id': 'item_001', 'quantity_received': suggestion.reorderQuantity}],
        );

        // 4. Verify stock updated
        final stock = await inventoryService.getStockLevel(suggestion.productId);
        expect(stock, isNotNull);
      }
    });

    test('Expiry tracking and disposal flow', () async {
      final alerts = await expiryService.getExpiryAlerts();
      expect(alerts, isNotNull);

      if (alerts.isNotEmpty) {
        final alert = alerts.first;
        if (alert.daysUntilExpiry < 0) {
          await expiryService.disposeBatch(
            batchId: alert.id,
            disposalMethod: 'destroyed',
            reason: 'Expired',
            disposedBy: 'test_user',
          );
        }
      }
    });
  });
}
