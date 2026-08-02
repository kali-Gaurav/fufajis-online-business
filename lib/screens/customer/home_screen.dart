import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:shimmer/shimmer.dart';
import 'package:go_router/go_router.dart';
import '../../utils/app_theme.dart';
import '../../utils/responsive.dart';
import '../../models/product_model.dart';
import '../../providers/product_provider.dart';
import '../../providers/cart_provider.dart';
import '../../utils/product_emoji.dart';
import '../../widgets/common/fj_card.dart';
import '../../widgets/common/fj_button.dart';
import '../../widgets/common/empty_state.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _selectedCategory = 0;

  // FIX 2026-07-27 (Loop 2 / S10): per-card quantity selector state, keyed by
  // product id. Defaults to 1. Feeds CartProvider.addToCart(quantity:) below -
  // this is the "quantity" feature the product cards were missing entirely.
  final Map<String, int> _cardQuantities = {};

  int _qtyFor(String productId) => _cardQuantities[productId] ?? 1;

  void _setQty(String productId, int qty, {int min = 1, int max = 99}) {
    setState(() => _cardQuantities[productId] = qty.clamp(min, max));
  }

  final List<String> _categories = [
    'All',
    'Groceries',
    'Vegetables',
    'Fruits',
    'Dairy',
    'Bakery',
    'Beverages',
    'Household',
  ];

  @override
  Widget build(BuildContext context) {
    final productProvider = Provider.of<ProductProvider>(context);

    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          _buildHeader(context),

          // Hero Banner
          _buildHeroBanner(context),

          Padding(
            padding: AppTheme.paddingLg,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Quick Categories
                _buildCategoryCarousel(),

                const SizedBox(height: 24),

                // Featured Products Section
                if (productProvider.isLoading)
                  const Center(
                    child:
                        CircularProgressIndicator(color: AppTheme.primary),
                  )
                else ...[
                  _buildProductSection(
                    title: 'Featured Products',
                    products: productProvider.products.take(8).toList(),
                  ),

                  const SizedBox(height: 32),

                  // New Arrivals
                  _buildNewArrivals(
                    products: productProvider.products
                        .where((p) => p.isNewArrival)
                        .take(6)
                        .toList(),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader(BuildContext context) {
    return Container(
      color: AppTheme.white,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: SafeArea(
        bottom: false,
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text(
                    '🏪 Fufaji',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: AppTheme.primary,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    '15 min delivery • Quality Guaranteed',
                    style: TextStyle(
                      fontSize: 11,
                      color: AppTheme.grey600,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.search, color: AppTheme.grey700),
              onPressed: () => context.push('/customer/search'),
            ),
            Stack(
              children: [
                IconButton(
                  icon: const Icon(Icons.shopping_cart, color: AppTheme.grey700),
                  onPressed: () => context.push('/customer/cart'),
                ),
                Positioned(
                  right: 8,
                  top: 8,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: AppTheme.error,
                      shape: BoxShape.circle,
                    ),
                    child: const Text(
                      '2',
                      style: TextStyle(
                        color: AppTheme.white,
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeroBanner(BuildContext context) {
    return Container(
      margin: const EdgeInsets.all(16),
      height: 160,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        gradient: LinearGradient(
          colors: [
            AppTheme.primary.withValues(alpha: 0.8),
            AppTheme.primary.withValues(alpha: 0.6),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Stack(
        children: [
          Positioned(
            right: -20,
            bottom: -20,
            child: Icon(
              Icons.apple,
              size: 150,
              color: Colors.white.withValues(alpha: 0.1),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    Text(
                      '🍎 Fresh & Organic',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.white,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Quality Guaranteed by Fufaji',
                      style: TextStyle(
                        fontSize: 13,
                        color: Colors.white70,
                      ),
                    ),
                  ],
                ),
                FjButton(
                  label: 'Explore Now',
                  onPressed: () {
                    setState(() => _selectedCategory = 0);
                  },
                  height: 36,
                  type: FjButtonType.outline,
                )
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCategoryCarousel() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Shop by Category',
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.bold,
            color: AppTheme.grey900,
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 85,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            itemCount: _categories.length,
            itemBuilder: (context, index) {
              final isSelected = _selectedCategory == index;
              final categoryIcons = {
                'All': '🏪',
                'Groceries': '🌾',
                'Vegetables': '🥕',
                'Fruits': '🍌',
                'Dairy': '🥛',
                'Bakery': '🍞',
                'Beverages': '🥤',
                'Household': '🧴',
              };

              return Padding(
                padding: const EdgeInsets.only(right: 12),
                child: GestureDetector(
                  onTap: () {
                    setState(() => _selectedCategory = index);
                  },
                  child: Column(
                    children: [
                      Container(
                        width: 70,
                        height: 70,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          color: isSelected
                              ? AppTheme.primary.withValues(alpha: 0.2)
                              : AppTheme.white,
                          border: Border.all(
                            color: isSelected
                                ? AppTheme.primary
                                : AppTheme.grey200,
                            width: isSelected ? 2 : 1,
                          ),
                        ),
                        child: Center(
                          child: Text(
                            categoryIcons[_categories[index]] ?? '🏪',
                            style: const TextStyle(fontSize: 32),
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _categories[index],
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight:
                              isSelected ? FontWeight.bold : FontWeight.normal,
                          color: isSelected
                              ? AppTheme.primary
                              : AppTheme.grey600,
                        ),
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildProductSection(
      {required String title, required List<ProductModel> products}) {
    if (products.isEmpty) {
      return const FjEmptyState(
        icon: Icons.inventory_2_outlined,
        title: 'No products available',
        subtitle: 'Check back soon for fresh items!',
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: AppTheme.grey900,
          ),
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: Responsive.posColumns(context),
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 0.75,
          ),
          itemCount: products.length,
          itemBuilder: (context, index) {
            return _buildProductCard(products[index]);
          },
        ),
      ],
    );
  }

  Widget _buildProductCard(ProductModel product) {
    final discount = product.discountPercentage?.toInt() ?? 0;
    final savings = (product.originalPrice?.toDouble() ?? 0) -
        product.price.toDouble();

    return FjCard(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Product Image
          Expanded(
            flex: 3,
            child: Stack(
              fit: StackFit.expand,
              children: [
                ClipRRect(
                  borderRadius:
                      const BorderRadius.vertical(top: Radius.circular(12)),
                  child: product.imageUrl.isNotEmpty
                      ? CachedNetworkImage(
                          imageUrl: product.imageUrl,
                          fit: BoxFit.cover,
                          placeholder: (context, url) =>
                              Shimmer.fromColors(
                                baseColor: AppTheme.grey100,
                                highlightColor: AppTheme.grey200,
                                child: Container(color: AppTheme.white),
                              ),
                          errorWidget: (context, url, error) => const Icon(
                            Icons.inventory_2,
                            size: 40,
                            color: AppTheme.grey400,
                          ),
                        )
                      : Container(
                          color: AppTheme.grey100,
                          child: const Icon(
                            Icons.inventory_2,
                            size: 40,
                            color: AppTheme.grey400,
                          ),
                        ),
                ),
                // Discount Badge (D-Mart Style - Big & Bold)
                if (discount > 0)
                  Positioned(
                    top: 8,
                    left: 8,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: AppTheme.error,
                        borderRadius: BorderRadius.circular(6),
                        boxShadow: [
                          BoxShadow(
                            color: AppTheme.error.withValues(alpha: 0.3),
                            blurRadius: 4,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Text(
                        '$discount% OFF',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.white,
                        ),
                      ),
                    ),
                  ),
                // Fresh Badge
                Positioned(
                  top: 8,
                  right: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: AppTheme.success,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: const Text(
                      '✓ Fresh',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.white,
                      ),
                    ),
                  ),
                ),
                // FIX 2026-07-27 (Loop 2 / S10): per-product emoji badge.
                // main_image_url is a via.placeholder.com stub for every
                // catalog product today, so the emoji - not the photo - is
                // what actually identifies the product at a glance.
                Positioned(
                  bottom: 8,
                  left: 8,
                  child: Container(
                    width: 32,
                    height: 32,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppTheme.white,
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.15),
                          blurRadius: 3,
                          offset: const Offset(0, 1),
                        ),
                      ],
                    ),
                    child: Text(
                      ProductEmoji.forProduct(product),
                      style: const TextStyle(fontSize: 18),
                    ),
                  ),
                ),
              ],
            ),
          ),
          // Product Info
          Expanded(
            flex: 2,
            child: Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // Product Name
                  Text(
                    product.name,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                      color: AppTheme.grey900,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  // Price & Savings (D-Mart Style - Emphasize Savings)
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Current Price (Bold - Primary Color)
                      Text(
                        '₹${product.price.toStringAsFixed(0)}',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.primary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      // Original Price (Strikethrough - Muted)
                      if ((product.originalPrice?.toDouble() ?? 0) > 0)
                        Text(
                          '₹${product.originalPrice?.toStringAsFixed(0) ?? ''}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.grey500,
                            decoration: TextDecoration.lineThrough,
                          ),
                        ),
                      // Save Amount (D-Mart Style - Green & Bold)
                      if (savings > 0)
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Row(
                            children: [
                              Icon(
                                Icons.local_offer_rounded,
                                size: 12,
                                color: AppTheme.success,
                              ),
                              const SizedBox(width: 3),
                              Text(
                                'Save ₹${savings.toStringAsFixed(0)} from market',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                  color: AppTheme.success,
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                  // FIX 2026-07-27 (Loop 2 / S10/S13): quantity stepper + a
                  // real Add to Cart action. This button used to only show a
                  // SnackBar - it never called CartProvider, so nothing was
                  // ever actually added. Quantity respects the product's
                  // configured min/max order quantity and current stock.
                  Builder(builder: (context) {
                    final qty = _qtyFor(product.id);
                    final maxQty = product.availableStock > 0
                        ? product.availableStock.clamp(1, product.maxOrderQuantity)
                        : product.maxOrderQuantity;
                    return Row(
                      children: [
                        Container(
                          decoration: BoxDecoration(
                            border: Border.all(color: AppTheme.grey300),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              InkWell(
                                onTap: qty > product.minOrderQuantity
                                    ? () => _setQty(product.id, qty - 1,
                                        min: product.minOrderQuantity, max: maxQty)
                                    : null,
                                child: const SizedBox(
                                  width: 26,
                                  height: 26,
                                  child: Icon(Icons.remove, size: 14),
                                ),
                              ),
                              SizedBox(
                                width: 22,
                                child: Text(
                                  '$qty',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                                ),
                              ),
                              InkWell(
                                onTap: qty < maxQty
                                    ? () => _setQty(product.id, qty + 1,
                                        min: product.minOrderQuantity, max: maxQty)
                                    : null,
                                child: const SizedBox(
                                  width: 26,
                                  height: 26,
                                  child: Icon(Icons.add, size: 14),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: SizedBox(
                            height: 32,
                            child: ElevatedButton(
                              onPressed: product.isAvailable
                                  ? () {
                                      context.read<CartProvider>().addToCart(product, quantity: qty);
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text('${qty}x ${product.name} added to cart!'),
                                          duration: const Duration(seconds: 2),
                                          backgroundColor: AppTheme.success,
                                        ),
                                      );
                                      _setQty(product.id, 1,
                                          min: product.minOrderQuantity, max: maxQty);
                                    }
                                  : null,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.primary,
                                foregroundColor: AppTheme.white,
                                disabledBackgroundColor: AppTheme.grey300,
                                padding: EdgeInsets.zero,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(6),
                                ),
                              ),
                              child: Text(
                                product.isAvailable ? 'Add to Cart' : 'Out of Stock',
                                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                              ),
                            ),
                          ),
                        ),
                      ],
                    );
                  }),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNewArrivals({required List<ProductModel> products}) {
    if (products.isEmpty) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              '🆕 New This Week',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: AppTheme.grey900,
              ),
            ),
            GestureDetector(
              onTap: () {
                setState(() => _selectedCategory = 0);
              },
              child: Text(
                'See all →',
                style: TextStyle(
                  fontSize: 12,
                  color: AppTheme.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 220,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            itemCount: products.length,
            itemBuilder: (context, index) {
              return Container(
                width: 140,
                margin: const EdgeInsets.only(right: 12),
                child: _buildProductCard(products[index]),
              );
            },
          ),
        ),
      ],
    );
  }
}
