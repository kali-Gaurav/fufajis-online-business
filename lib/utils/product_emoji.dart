/// 🥔 Product emoji resolver.
///
/// Added 2026-07-27 (Loop 2). None of the batch catalog JSON files or the
/// Supabase `products` table carry a per-product emoji - only a category
/// name, and for the 89 rows seeded before this loop even that was wrong
/// (hardcoded to 'other' by a one-time migration). Product photos in
/// `main_image_url` are all `via.placeholder.com` stubs.
///
/// Rather than depend on external product photos (hotlinking risk, broken
/// URLs, licensing), every product gets a real, recognizable emoji computed
/// from its name/keywords, with the category emoji as a safe fallback. This
/// needs no database migration and works for products added after this loop
/// too - it re-evaluates on every render from data already on the model.
library product_emoji;

import '../models/product_model.dart';

class ProductEmoji {
  ProductEmoji._();

  /// Ordered keyword -> emoji table. Order matters: more specific terms
  /// (e.g. "green tea") must come before generic ones (e.g. "tea") - the
  /// first match wins, so specific entries are placed first below.
  static const List<MapEntry<String, String>> _keywordMap = [
    // --- Vegetables ---
    MapEntry('potato', '🥔'), MapEntry('aloo', '🥔'),
    MapEntry('onion', '🧅'), MapEntry('pyaz', '🧅'),
    MapEntry('tomato', '🍅'),
    MapEntry('carrot', '🥕'),
    MapEntry('cucumber', '🥒'), MapEntry('kheera', '🥒'),
    MapEntry('cabbage', '🥬'), MapEntry('gobi', '🥦'), MapEntry('cauliflower', '🥦'),
    MapEntry('broccoli', '🥦'),
    MapEntry('spinach', '🥬'), MapEntry('palak', '🥬'), MapEntry('leafy', '🥬'),
    MapEntry('brinjal', '🍆'), MapEntry('baingan', '🍆'), MapEntry('eggplant', '🍆'),
    MapEntry('capsicum', '🫑'), MapEntry('bell pepper', '🫑'), MapEntry('shimla mirch', '🫑'),
    MapEntry('chili', '🌶️'), MapEntry('chilli', '🌶️'), MapEntry('mirch', '🌶️'),
    MapEntry('garlic', '🧄'), MapEntry('lehsan', '🧄'),
    MapEntry('ginger', '🫚'), MapEntry('adrak', '🫚'),
    MapEntry('corn', '🌽'), MapEntry('makka', '🌽'),
    MapEntry('pumpkin', '🎃'), MapEntry('kaddu', '🎃'),
    MapEntry('gourd', '🥒'), MapEntry('lauki', '🥒'), MapEntry('karela', '🥒'),
    MapEntry('beet', '🍠'), MapEntry('radish', '🥬'), MapEntry('mooli', '🥬'),
    MapEntry('turnip', '🥬'), MapEntry('shalgam', '🥬'),
    MapEntry('pea', '🟢'), MapEntry('mushroom', '🍄'),
    MapEntry('okra', '🌿'), MapEntry('bhindi', '🌿'), MapEntry('lady finger', '🌿'),
    MapEntry('vegetable', '🥦'), MapEntry('sabzi', '🥦'),

    // --- Fruits ---
    MapEntry('apple', '🍎'),
    MapEntry('banana', '🍌'),
    MapEntry('mango', '🥭'), MapEntry('aam', '🥭'),
    MapEntry('grape', '🍇'), MapEntry('angoor', '🍇'),
    MapEntry('orange', '🍊'), MapEntry('santra', '🍊'),
    MapEntry('watermelon', '🍉'), MapEntry('tarbooj', '🍉'),
    MapEntry('papaya', '🫐'),
    MapEntry('pomegranate', '🍎'), MapEntry('anar', '🍎'),
    MapEntry('guava', '🍈'), MapEntry('amrud', '🍈'),
    MapEntry('strawberr', '🍓'),
    MapEntry('lemon', '🍋'), MapEntry('nimbu', '🍋'), MapEntry('lime', '🍋'),
    MapEntry('coconut', '🥥'), MapEntry('nariyal', '🥥'),
    MapEntry('pineapple', '🍍'),
    MapEntry('fruit', '🍎'),

    // --- Dairy ---
    MapEntry('milk', '🥛'), MapEntry('doodh', '🥛'),
    MapEntry('curd', '🥣'), MapEntry('dahi', '🥣'), MapEntry('yogurt', '🥣'),
    MapEntry('paneer', '🧀'), MapEntry('cheese', '🧀'),
    MapEntry('ghee', '🧈'), MapEntry('butter', '🧈'),
    MapEntry('cream', '🥛'),

    // --- Bakery / Grains ---
    MapEntry('bread', '🍞'), MapEntry('bun', '🍞'), MapEntry('pav', '🍞'),
    MapEntry('atta', '🌾'), MapEntry('flour', '🌾'), MapEntry('maida', '🌾'),
    MapEntry('rice', '🍚'), MapEntry('chawal', '🍚'), MapEntry('basmati', '🍚'),
    MapEntry('dal', '🥘'), MapEntry('lentil', '🥘'), MapEntry('pulse', '🥘'),
    MapEntry('besan', '🫘'), MapEntry('gram', '🫘'),

    // --- Oils / Condiments / Spices ---
    MapEntry('oil', '🫙'), MapEntry('tel', '🫙'),
    MapEntry('ketchup', '🍅'), MapEntry('sauce', '🥫'),
    MapEntry('vinegar', '🫙'),
    MapEntry('turmeric', '🟡'), MapEntry('haldi', '🟡'),
    MapEntry('chili powder', '🌶️'), MapEntry('mirch powder', '🌶️'),
    MapEntry('cumin', '🟤'), MapEntry('jeera', '🟤'),
    MapEntry('coriander', '🌿'), MapEntry('dhania', '🌿'),
    MapEntry('pepper', '⚫'),
    MapEntry('mustard', '🟡'), MapEntry('rai', '🟡'),
    MapEntry('hing', '🟠'), MapEntry('asafoetida', '🟠'),
    MapEntry('garam masala', '🍛'), MapEntry('masala', '🍛'),
    MapEntry('salt', '🧂'), MapEntry('namak', '🧂'),
    MapEntry('sugar', '🍬'), MapEntry('cheeni', '🍬'),
    MapEntry('jaggery', '🍯'), MapEntry('gur', '🍯'), MapEntry('honey', '🍯'),
    MapEntry('spice', '🌶️'),

    // --- Snacks / Sweets ---
    MapEntry('chips', '🍟'), MapEntry('crisps', '🍟'),
    MapEntry('chocolate', '🍫'), MapEntry('dairy milk', '🍫'),
    MapEntry('biscuit', '🍪'), MapEntry('cookie', '🍪'),
    MapEntry('noodle', '🍜'), MapEntry('maggi', '🍜'),
    MapEntry('namkeen', '🥨'), MapEntry('bhujia', '🥨'), MapEntry('mixture', '🥨'),
    MapEntry('cornflake', '🥣'), MapEntry('cereal', '🥣'),
    MapEntry('sweet', '🍬'), MapEntry('mithai', '🍬'), MapEntry('candy', '🍬'),
    MapEntry('nuts', '🥜'), MapEntry('almond', '🥜'), MapEntry('cashew', '🥜'), MapEntry('badam', '🥜'),
    MapEntry('dry fruit', '🥜'),

    // --- Beverages ---
    MapEntry('coffee', '☕'),
    MapEntry('green tea', '🍵'),
    MapEntry('tea', '🍵'), MapEntry('chai', '🍵'),
    MapEntry('cola', '🥤'), MapEntry('soda', '🥤'), MapEntry('sprite', '🥤'),
    MapEntry('thums up', '🥤'), MapEntry('coca-cola', '🥤'),
    MapEntry('juice', '🧃'),
    MapEntry('water', '💧'), MapEntry('mineral', '💧'),
    MapEntry('drink', '🥤'), MapEntry('beverage', '🥤'),

    // --- Household / Personal Care ---
    MapEntry('detergent', '🧺'), MapEntry('washing powder', '🧺'),
    MapEntry('dishwash', '🧽'), MapEntry('soap', '🧼'),
    MapEntry('shampoo', '🧴'), MapEntry('toothpaste', '🪥'),
    MapEntry('toilet cleaner', '🚽'), MapEntry('cleaner', '🧴'),
    MapEntry('tissue', '🧻'), MapEntry('napkin', '🧻'),
    MapEntry('face cream', '🧴'), MapEntry('cream', '🧴'),
    MapEntry('deodorant', '🧴'), MapEntry('perfume', '🧴'),
    MapEntry('sanitary', '🩹'), MapEntry('diaper', '🍼'),
    MapEntry('pet', '🐾'),

    // --- Frozen / Canned ---
    MapEntry('frozen', '🧊'),
    MapEntry('canned', '🥫'), MapEntry('jar', '🫙'),
  ];

  /// Category-name (as it appears in the batch catalog / Supabase `category`
  /// column) -> emoji, used only when no keyword matches.
  static const Map<String, String> _categoryFallback = {
    'vegetables': '🥦',
    'fruits': '🍎',
    'dairy': '🥛',
    'bakery': '🍞',
    'flour': '🌾',
    'rice': '🍚',
    'pulses': '🥘',
    'specialty grains': '🌾',
    'oils': '🫙',
    'condiments': '🥫',
    'spices': '🌶️',
    'baking & cooking essentials': '🍳',
    'snacks': '🥨',
    'sweets': '🍬',
    'dry fruits & nuts': '🥜',
    'beverages': '🥤',
    'household & cleaning': '🧺',
    'personal care': '🧴',
    'health & wellness': '💊',
    'frozen & specialty': '🧊',
    'canned & jarred': '🥫',
    'pet supplies': '🐾',
    'other': '📦',
  };

  /// Resolve the best emoji for a product from its name/hindiName/tags,
  /// falling back to its category, then a generic package.
  static String forProduct(ProductModel p) {
    final haystack = [
      p.name,
      p.hindiName,
      ...p.tags,
      ...p.keywords,
    ].join(' ').toLowerCase();

    for (final entry in _keywordMap) {
      if (haystack.contains(entry.key)) return entry.value;
    }

    final catKey = (p.category.isNotEmpty ? p.category : p.categoryId).toLowerCase();
    return _categoryFallback[catKey] ?? '📦';
  }

  /// Same resolution logic but from raw strings, for places that don't have
  /// a full ProductModel (e.g. search suggestions, admin tools).
  static String forNameAndCategory(String name, {String category = '', String hindiName = ''}) {
    final haystack = '$name $hindiName'.toLowerCase();
    for (final entry in _keywordMap) {
      if (haystack.contains(entry.key)) return entry.value;
    }
    return _categoryFallback[category.toLowerCase()] ?? '📦';
  }
}
