## Review Findings

### BLOCKING (must fix before verify)

- [x] **Missing `_withDefaults()` factory in ThemeProvider** — `lib/providers/theme_provider.dart:49`
  - `provider_trees.dart` calls `ThemeProvider._withDefaults()` 
  - ThemeProvider does NOT have this factory — only a standard constructor that requires SharedPreferences
  - **CRASH**: `_withDefaults` method does not exist on ThemeProvider
  - **FIX REQUIRED**: Add a `ThemeProvider._withDefaults()` factory that initializes with safe defaults (no prefs dependency)

- [x] **Missing `_withDefaults()` factory in ProductProvider** — `lib/providers/provider_trees.dart:65-66, 90-92`
  - `provider_trees.dart` calls `ProductProvider._withDefaults()` in two places
  - ProductProvider does NOT have this factory — only a standard constructor that requires `SharedPreferences _prefs` (final, non-nullable)
  - **CRASH**: `_withDefaults` method does not exist on ProductProvider
  - **FIX REQUIRED**: Add a `ProductProvider._withDefaults()` factory that creates a ProductProvider with a dummy/empty SharedPreferences instance or with safe fallback behavior

### Logic Issue

- [x] **ProductProvider requires SharedPreferences, not optional** — `lib/providers/product_provider.dart:31, 62`
  - Constructor signature: `ProductProvider(this._prefs, {bool enableRemoteData = true})`
  - `_prefs` is declared as `final SharedPreferences _prefs;` (line 31) — NOT nullable
  - This means even `_withDefaults()` must provide a non-null SharedPreferences
  - Current provider_trees.dart logic assumes we can pass null and handle it with ternaries, but ProductProvider's constructor doesn't accept null
  - **FIX REQUIRED**: Either (a) modify ProductProvider constructor to accept `SharedPreferences?`, or (b) `_withDefaults()` must create an empty/mock SharedPreferences instance

### NITS (fix if time)

- [ ] ThemeProvider constructor accepts `SharedPreferences prefs` (non-nullable), but the comment on line 47 says "If prefs is null, ThemeProvider uses defaults and loads prefs lazily" — this is misleading since null is not accepted
  - **Suggest**: Update comment to match actual behavior, OR update constructor to accept nullable `SharedPreferences?`
  
- [ ] Code style: All methods in `provider_trees.dart` accept `SharedPreferences? prefs` parameter consistently, but not all providers use it. For clarity, you could add a comment explaining which providers are "prefs-aware" (ThemeProvider, ProductProvider) vs those that fetch prefs internally (CartProvider, OrderProvider, etc.)

---

## Summary

**2 BLOCKING issues** preventing this code from running:
1. ThemeProvider missing `_withDefaults()` factory
2. ProductProvider missing `_withDefaults()` factory

Both providers must have these factories defined, OR their constructors must be modified to accept nullable SharedPreferences.

**Code will crash at runtime** when `getCoreProviders()` or `getCustomerProviders()` / `getOwnerProviders()` try to instantiate these providers with null prefs and the fallback factories don't exist.
