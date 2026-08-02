# Widget Hierarchy: Step 1 (Home & Product Discovery)

This document defines the strict widget boundaries for the Flutter frontend to prevent overlap between parallel agents.

## 1. HomeScreen (`lib/screens/home_screen.dart`)
```text
HomeScreen
│
├── HomeAppBar (Sticky header, location, search entry point)
├── BannerCarousel (Dynamic promotional banners)
├── CategoryGrid (Top-level categories)
├── RecommendationSection ("Owner Recommendations")
│      └── ProductCard (Reused from Design System)
├── WhatsAppWidget (Direct order/support)
├── RecentlyViewed (Carousel of recent items)
└── BottomNavigation
```

## 2. SearchScreen (`lib/screens/search_screen.dart`)
```text
SearchScreen
│
├── SearchAppBar (Input field, voice icon, clear button)
├── SearchSuggestions (List of recent/trending/autocomplete)
├── EmptyState (Smart "Did you mean..." illustration)
├── FilterBottomSheet (Categories, Price, Availability)
└── SearchResultGrid
       └── ProductCard (Reused from Design System)
```

## 3. ProductCard (`lib/widgets/customer/fufaji_product_card.dart`)
```text
ProductCard (Responsive layout container)
│
├── ProductImage (High-resolution, cached)
├── ProductInfo (Title, Brand, Rating)
├── PriceSection (Current price, MRP, Discount pill)
├── VariantSelector (Inline dropdown or bottom sheet trigger)
├── QuantityControl (Stepper: - 1 +)
└── AvailabilityBadge (Low Stock / Out of Stock / Next Day)
```

**Rule for all Agents:** You must adhere strictly to these component boundaries. Do not duplicate widgets defined in another agent's ownership scope.
