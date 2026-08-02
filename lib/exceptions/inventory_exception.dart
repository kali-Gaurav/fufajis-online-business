class InventoryException implements Exception {
  final String message;
  final String? code;
  InventoryException(this.message, {this.code});
  @override
  String toString() => 'InventoryException: $message';
}

class InsufficientStockException extends InventoryException {
  final int available;
  final int requested;
  
  InsufficientStockException({
    required String productId,
    required this.available,
    required this.requested,
  }) : super('Insufficient stock for product $productId. Available: $available, Requested: $requested');
}
