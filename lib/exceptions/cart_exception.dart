class CartException implements Exception {
  final String message;
  final String? code;
  CartException(this.message, {this.code});
  @override
  String toString() => 'CartException: $message';
}
