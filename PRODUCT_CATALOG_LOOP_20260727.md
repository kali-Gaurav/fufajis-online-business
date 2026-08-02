# Product Catalog Loop — 2026-07-27 (Loop 2)

**Request:** make sure all 500+ products show properly with emoji, price, and a quantity feature.

**Method:** Spec → Plan → Implement → Verify, continuing from `BUILD_FIX_LOOP_20260727.md`.

---

## SPEC — what was actually wrong

### Root cause: only 89 of 578 catalog products existed in the database

`supabase/migrations/20260703202858_08_recreate_products.sql` did a **one-time** copy from
`catalog_products` → `products`, hardcoding `category = 'other'` for every row ("default category
if categories are not fully mapped yet") and a `via.placeholder.com` stub image, then was never
re-run. Verified live against Supabase before touching anything:

```
products table:          89 rows, every row category='other', main_image_url=via.placeholder.com/...
catalog_products table:  89 rows (matches - confirms the copy ran once and stopped)
batch_1_v3/_2/_3 files:  376 product families / 496 SKUs sitting in this repo, never inserted
```

This is why the app only ever showed a fraction of the catalog — it's not a rendering bug, the
data was never there.

### Firestore sync path is a Cloud Function (rule 0 violation)

`sync_workers.ts` (`syncProductsToFirestore`) is written as `functions.pubsub...onRun`, i.e. a
Firebase Cloud Function — forbidden by `CLAUDE.md` §0 and not viable on the Spark plan anyway.
`ProductProvider.fetchProductsPaged` read **only** Firestore's `products` collection, which this
broken/undeployed sync was supposed to populate.

**Decision (delegated to me by the user — "research the codebase and decide"):** make Flutter
read the product catalog **directly from Supabase**, which is already reachable after Loop 1's
D3 fix and is the actual source of truth for price/stock. Firestore stays for its stated purpose
— real-time order/notification sync — not full catalog reads. This avoids standing up new Render
cron infrastructure and removes a stale-sync failure mode entirely.

### No per-product emoji existed anywhere

Checked every data source: `ProductModel`, the Supabase `products`/`catalog_products` schemas,
and all 3 batch JSON files. None carry a per-product emoji — only a category name string (itself
wrong, hardcoded to `'other'` — see above). Only `ProductCategory` enum has emoji, one per
*category*, not per product.

**Decision (delegated to me by the user — "search webpages or other methods to map emojis"):**
build a keyword-based local resolver (150+ grocery/kirana terms → emoji, e.g. potato→🥔,
onion→🧅, milk→🥛) with category-emoji fallback, rather than hotlinking scraped product photos.
Reasoning: product photos in this catalog are 100% `via.placeholder.com` stubs today anyway, so
a reliable, instant, offline-safe emoji is more useful than chasing external image URLs that can
break, have licensing issues, or simply not exist for a specific SKU/size variant.

### The "Add to Cart" button on the home screen didn't add to cart

`lib/screens/customer/home_screen.dart` `_buildProductCard`'s button only showed a `SnackBar`. It
never called `CartProvider`, which already has a working `addToCart(product, {quantity})` API.
Nothing tapped from the home screen ever reached the cart.

### No quantity selector existed on any product card

Confirmed across `product_card.dart`, `product_card_widget.dart`, and the live
`home_screen.dart` card — all offer only a single binary "Add to Cart" tap, no way to choose a
quantity before adding.

---

## PLAN / IMPLEMENTATION

| # | Change | File(s) |
|---|---|---|
| 1 | `ProductModel.fromSupabaseRow` factory — maps Supabase's flat snake_case `products` row into the model the app already renders with | `lib/models/product_model.dart` |
| 2 | `ProductProvider.fetchProductsPaged` now queries Supabase first (paginated via `.range()`), only falling back to Firestore then Hive cache if Supabase is unavailable or the call throws | `lib/providers/product_provider.dart` |
| 3 | New `ProductEmoji` resolver: ordered keyword table + category fallback, computed at render time from name/hindiName/tags/keywords | `lib/utils/product_emoji.dart` (new) |
| 4 | Product card: emoji badge overlaid on the image (bottom-left, white circle) | `lib/screens/customer/home_screen.dart` |
| 5 | Product card: quantity stepper (+/-, respects `minOrderQuantity`/`maxOrderQuantity`/`availableStock`) wired into a **real** `CartProvider.addToCart(product, quantity: qty)` call; button now disables and reads "Out of Stock" when `!isAvailable` | `lib/screens/customer/home_screen.dart` |
| 6 | Seed script: normalizes all 3 batch catalog files (family+SKU shape) into `products` rows, maps each batch category name to the app's `ProductCategory` ids (fixing the `'other'` bug for all *new* rows), dedupes by name (case-insensitive) against what's already there, inserts in batches of 50 | `SEED_FULL_CATALOG_20260727.js` (new, executed) |

`_buildProductCard` is reused by both the main grid and the "New This Week" row (confirmed by
grep before editing), so one set of changes covers both product surfaces on the home screen.

---

## RESULT (verified independently via `curl` against the live Supabase REST API, not just the script's own report)

```
products table row count:  89  →  578        (Content-Range: 0-577/578)
inserted this run:         489
skipped (dup within batch):  7
skipped (already existed):   0
errors:                       0
```

Category breakdown after seeding (previously 100% `'other'` for all 89 rows):

```
groceries     232
snacks        101
other          91   (the original 89 pre-existing rows + 2 genuinely uncategorized)
vegetables     36
beverages      27
dairy          26
fruits         21
personalCare   18
household      16
medicines      10
```

Sample of newly-inserted rows confirmed correct name/price/compare_price/stock (e.g. "McVitie
Digestive Biscuits 50g/100g/150g" as three separate size variants, each with real MRP vs selling
price and stock counts pulled from the batch files' `inventory` block).

---

## VERIFY (on your machine)

```powershell
cd C:\Projects\fufaji-online-business
flutter clean
flutter pub get
flutter analyze
flutter run
```

Check:
- Home screen product grid shows **578** products worth of browsing (paginated 20 at a time,
  scroll to trigger more pages) instead of the old handful.
- Every product card shows an emoji badge (bottom-left circle on the image).
- Tapping +/- on a card changes its quantity; tapping "Add to Cart" actually increases the cart
  badge count (previously it never did).
- Products with `total_quantity - reserved_quantity <= 0` show "Out of Stock" and a disabled
  button instead of a live "Add to Cart".

---

## Not done / deferred

- **Real product photos.** Every image is still a placeholder URL. Emoji covers the immediate
  need; sourcing/licensing real photos per SKU is a separate, larger effort if wanted later.
- **The 89 pre-existing rows still say `category='other'`.** Not touched, to avoid silently
  rewriting rows that might already be referenced elsewhere (orders, cart items). Can be
  backfilled in a follow-up with the same category-mapping table if wanted.
- **S5 (duplicate `SubscriptionModel` classes)** from Loop 1 — still pending, unrelated to this
  loop's scope.
- **`ProductService` (owner/admin CRUD)** still dual-writes Firestore-primary / Supabase-secondary
  — the reverse of CLAUDE.md's mandated direction. Out of scope for this loop (customer-facing
  browse path only); flagging for a future loop since it's the same disease as the Cloud Function
  sync, just on the write side.
