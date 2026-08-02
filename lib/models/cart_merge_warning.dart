class CartMergeWarning {
  final String productId;
  final String productName;
  final int localQuantity;
  final int remoteQuantity;
  final String message;

  CartMergeWarning({
    required this.productId,
    required this.productName,
    required this.localQuantity,
    required this.remoteQuantity,
    required this.message,
  });
}
