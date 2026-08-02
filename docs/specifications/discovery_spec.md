# Product Discovery Specification

## 1. Home & Product Discovery

### Purpose
To serve as the main landing page for the application, welcoming users and surfacing the most relevant products, categories, and special features to drive engagement and conversion.

### Features
- **Dynamic Banners:** Promotional banners for seasonal sales and offers.
- **Category Grid:** Quick access to top-level product categories.
- **One-Shop Features:** Personalized "Owner Recommendations" section highlighting curated items.
- **WhatsApp Orders:** Direct integration widget to place custom orders or get support via WhatsApp.
- **Recently Viewed:** Carousel of previously explored items.

### States
- **Default State:** Fully loaded content with personalized recommendations.
- **Partial Availability State:** Banners loaded, but some product carousels still fetching or missing data gracefully degraded.
- **Error State:** Inability to fetch personalized data, falling back to default popular items.

### Buttons
- **"Shop Now" (on Banners):** Navigates to a specific promotional listing.
- **"Order on WhatsApp":** Opens external WhatsApp intent with a pre-filled greeting.
- **"See All" (on Carousels):** Navigates to a dedicated list view for that category/recommendation block.

### Navigation
- Tapping a product navigates to the Product Details Page.
- Tapping a category navigates to the Category Listing Page.
- Scrollable vertically for page content, horizontally for carousels.

### Empty State
- Rarely applicable for the entire page, but if no personalized recommendations exist, show generic "Trending Now" products.

### Loading
- Shimmer placeholders for banners, category icons, and product carousels to indicate content is being fetched.

### Offline
- Display a cached version of the homepage with a banner indicating "You are offline. Showing cached content."
- Disable "Order on WhatsApp" and dynamic features until connection is restored.

### Analytics
- `home_screen_viewed`
- `banner_clicked` (properties: banner_id, destination_url)
- `whatsapp_order_initiated`
- `recommendation_clicked` (properties: product_id, section_name)

### Backend APIs
- `GET /api/v1/home/layout` - Fetches dynamic layout structure.
- `GET /api/v1/recommendations/owner` - Fetches curated items.
- `GET /api/v1/categories/top` - Fetches category grid items.

### Acceptance Criteria
- User sees a personalized greeting upon launching the app.
- "Owner Recommendations" load within 2 seconds of app launch.
- Clicking the WhatsApp widget successfully opens the WhatsApp app with the correct business number.
- Shimmer loading state matches the final layout structure to prevent layout shift.


## 2. Search & Filtering

### Purpose
To enable users to quickly find specific products across the entire catalog using text queries, voice input, and advanced filtering options.

### Features
- **Bilingual Support (Hindi/English):** Accepts queries in both English and Hindi text (e.g., "Aata" or "आटा").
- **Phonetic Matching:** Handles common misspellings and phonetic variations (e.g., matching "paneer" with "panir").
- **Smart Empty States ("Did you mean..."):** Suggests alternative queries if no exact matches are found.
- **Recent Searches & Suggestions:** Dropdown of recent queries and auto-complete suggestions as the user types.
- **Advanced Filtering:** Filters by price, category, brand, and availability.

### States
- **Initial State:** Search bar focused, displaying recent searches and trending tags.
- **Active State:** Showing auto-complete suggestions based on input.
- **Results State:** Displaying matching products in a grid or list view.
- **Partial Availability State:** Search results returned, but filter options delayed or partially unavailable.

### Buttons
- **Clear Search (X):** Clears the current input.
- **Voice Search (Microphone):** Initiates voice-to-text input.
- **Filter (Icon):** Opens the advanced filtering bottom sheet.
- **Apply Filters:** Updates search results based on selected filters.

### Navigation
- Pressing "Enter" or tapping a suggestion submits the search and navigates to the Search Results view.
- Tapping a product in results navigates to the Product Details Page.

### Empty State
- Shows "No exact matches found for '[Query]'" illustration.
- **Smart Component:** Includes a "Did you mean [Suggestion]?" link if a close match is identified.
- Includes a button to "Clear all filters" if filters are actively blocking results.

### Loading
- Circular progress indicator inside the search bar for suggestions.
- Shimmer grid for the main search results page.

### Offline
- Show "Search is unavailable offline" illustration with an option to browse cached categories instead.

### Analytics
- `search_query_submitted` (properties: query_string, language)
- `search_suggestion_clicked`
- `filter_applied` (properties: filter_type, values)
- `search_empty_state_viewed` (properties: query_string)

### Backend APIs
- `GET /api/v1/search/suggestions?q={query}` - Fetches auto-complete.
- `GET /api/v1/search/results?q={query}&filters={filters}` - Fetches main results.
- `GET /api/v1/search/trending` - Fetches initial search state tags.

### Acceptance Criteria
- Search returns relevant results for both English and Hindi inputs.
- Misspelled queries (within 2 Levenshtein distance) trigger a "Did you mean" suggestion.
- Filter bottom sheet updates result count dynamically before applying.
- Voice search accurately transcribes basic grocery terms.


## 3. Product Card & Variant Selection

### Purpose
To display critical product information concisely in list/grid views and allow seamless addition to the cart, including handling multiple variants and availability constraints.

### Features
- **Product Details:** High-quality image, title, brand, price (original and discounted), and discount percentage.
- **Variant Selection Workflow:** Inline dropdown or bottom sheet to choose size/weight (e.g., 500g, 1kg) before adding to cart.
- **Quantity Management:** Controls to increment or decrement the quantity in the cart.
- **Stock Indicators:** "Low Stock", "Out of Stock", or "Available in [X] days" tags.

### States
- **Default State:** Product available, default variant pre-selected.
- **In-Cart State:** Replaces "Add" button with "- 1 +" counter.
- **Out of Stock State:** Grayed out image, "Out of Stock" tag, disabled add button.
- **Partial Availability State:** Specific variants of a product are out of stock while others are available. The out-of-stock variants are visually disabled in the selector.

### Buttons
- **Add to Cart:** Primary action.
- **Variant Selector (Dropdown/Pill):** Opens options to choose weight/flavor.
- **Increment (+):** Increases cart quantity.
- **Decrement (-):** Decreases cart quantity or removes if 1.
- **Wishlist (Heart):** Toggles save for later.

### Navigation
- Tapping anywhere on the card (except action buttons) navigates to the full Product Details Page.

### Empty State
- N/A for individual cards (handled by parent list containers).

### Loading
- Skeleton card showing grey blocks for image, title, and button.

### Offline
- Cards remain visible if cached, but "Add to Cart" and Variant Selection actions display a toast: "Action unavailable offline."

### Analytics
- `product_impression` (properties: product_id, list_name, position)
- `add_to_cart` (properties: product_id, variant_id, quantity)
- `variant_changed` (properties: product_id, old_variant_id, new_variant_id)

### Backend APIs
- Data typically provided via parent list APIs (Home, Search).
- `POST /api/v1/cart/add` - Adds item/variant to cart.
- `PUT /api/v1/cart/update` - Modifies quantity.

### Acceptance Criteria
- Tapping the variant selector opens a smooth bottom sheet or inline menu showing all options.
- Out-of-stock variants are unselectable but visible to indicate they exist.
- Adding an item to the cart instantly updates the UI to show the quantity counter (optimistic update).
- High-resolution images load lazily as cards scroll into view.
