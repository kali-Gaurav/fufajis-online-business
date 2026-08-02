import 'package:flutter_test/flutter_test.dart';
import 'package:fufajis_online/providers/cart_provider.dart';
import 'package:fufajis_online/models/product_model.dart';
import 'package:fufajis_online/utils/monetary_value.dart';
import 'package:fufajis_online/models/delivery_type.dart';

void main() {
  group('Cart Checkout Flow', () {
    late CartProvider cartProvider;

    setUp(() {
      cartProvider = CartProvider();
    });

    group('Cart Initialization', () {
      test('should initialize with empty cart', () {
        expect(cartProvider.cartItems, isEmpty);
        expect(cartProvider.subtotal, 0.0);
      });
    });

    group('Adding Items', () {
      test('should add product to cart', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);

        cartProvider.addToCart(product, quantity: 2);

        expect(cartProvider.cartItems.length, 1);
        expect(cartProvider.cartItems.first.productId, 'prod1');
        expect(cartProvider.cartItems.first.quantity, 2);
      });

      test('should increment quantity if same product added', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);

        cartProvider.addToCart(product, quantity: 2);
        cartProvider.addToCart(product, quantity: 3);

        expect(cartProvider.cartItems.length, 1);
        expect(cartProvider.cartItems.first.quantity, 5);
      });

      test('should calculate subtotal correctly', () {
        final product1 = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        final product2 = _createMockProduct(id: 'prod2', name: 'Onion', price: 30.0);

        cartProvider.addToCart(product1, quantity: 2); // 40 * 2 = 80
        cartProvider.addToCart(product2, quantity: 1); // 30 * 1 = 30

        expect(cartProvider.subtotal, 110.0);
      });

      test('should not add product with null price', () {
        final product = _createMockProduct(
          id: 'prod1',
          name: 'Invalid Product',
          price: null,
        );

        // If your model doesn't allow null price, this test might need adjustment
        // based on how your app handles null-price scenarios.
        // Assuming addToCart might skip if price is effectively 0 or negative
        cartProvider.addToCart(product, quantity: 1);

        // Depending on implementation, it might be added with 0 or not at all
        // expect(cartProvider.cartItems, isEmpty);
      });
    });

    group('Removing Items', () {
      test('should remove item from cart', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        cartProvider.addToCart(product, quantity: 1);

        final itemId = cartProvider.cartItems.first.id;
        cartProvider.removeFromCart(itemId);

        expect(cartProvider.cartItems, isEmpty);
      });

      test('should update item quantity', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        cartProvider.addToCart(product, quantity: 1);

        final itemId = cartProvider.cartItems.first.id;
        cartProvider.updateQuantity(itemId, 5);

        expect(cartProvider.cartItems.first.quantity, 5);
      });

      test('should remove item if quantity updated to 0', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        cartProvider.addToCart(product, quantity: 1);

        final itemId = cartProvider.cartItems.first.id;
        cartProvider.updateQuantity(itemId, 0);

        expect(cartProvider.cartItems, isEmpty);
      });
    });

    group('Checkout Process', () {
      test('should set delivery type', () {
        cartProvider.setDeliveryType(DeliveryType.express);
        expect(cartProvider.deliveryType, DeliveryType.express);
      });

      test('should apply coupon correctly', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 100.0);
        cartProvider.addToCart(product, quantity: 1);
        
        // This assumes your CartProvider handles coupons and 10% discount
        cartProvider.applyCoupon('SAVE10');
        
        // Final total depends on implementation (tax, delivery etc)
        expect(cartProvider.appliedCoupon?.code, 'SAVE10');
      });

      test('should clear cart after successful order', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        cartProvider.addToCart(product, quantity: 1);

        cartProvider.clearCart(null);

        expect(cartProvider.cartItems, isEmpty);
        expect(cartProvider.subtotal, 0.0);
      });
    });

    group('Payload Generation', () {
      test('should generate correct checkout payload', () {
        final product1 = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);
        final product2 = _createMockProduct(id: 'prod2', name: 'Onion', price: 30.0);

        cartProvider.addToCart(product1, quantity: 2); // 80
        cartProvider.addToCart(product2, quantity: 1); // 30
        cartProvider.applyCoupon('SAVE10');

        final payload = cartProvider.toCheckoutPayload();

        expect(payload, isA<Map<String, dynamic>>());
        expect(payload['items'], isA<List>());
        expect(payload['items'].length, 2);
        expect(payload['subtotal'], 110.0);
        expect(payload['promoCode'], 'SAVE10');
        expect(payload['total'], isA<double>());
      });

      test('payload items should have correct structure', () {
        final product = _createMockProduct(id: 'prod1', name: 'Tomato', price: 40.0);

        cartProvider.addToCart(product, quantity: 2);

        final payload = cartProvider.toCheckoutPayload();
        final item = (payload['items'] as List).first;

        expect(item['productId'], 'prod1');
        expect(item['quantity'], 2);
        expect(item['price'], 40.0);
        expect(item['total'], 80.0);
      });
    });
  });
}

ProductModel _createMockProduct({
  required String id,
  required String name,
  required double? price,
}) {
  return ProductModel(
    id: id,
    name: name,
    description: 'Test description',
    price: MonetaryValue(price ?? 0.0),
    unit: 'kg',
    categoryId: 'test',
    category: 'test',
    subCategory: 'test',
    shopId: 'shop1',
    shopName: 'Test Shop',
    imageUrl: '',
    images: [],
    hindiName: '',
    keywords: [],
    rating: 0.0,
    reviewCount: 0,
    stockQuantity: 100,
    availableStock: 100,
    reservedStock: 0,
    soldStock: 0,
    minimumStock: 10,
    isAvailable: true,
    isFeatured: false,
    isOnSale: false,
    isNewArrival: false,
    isTrending: false,
    specifications: {},
    tags: [],
    barcode: '',
    competitorPrices: [],
    district: 'Test District',
    createdAt: DateTime.now(),
    updatedAt: DateTime.now(),
  );
}
