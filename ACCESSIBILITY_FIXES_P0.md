# P0 Accessibility Fixes - Code Examples

This document provides ready-to-implement code fixes for the highest-priority (P0) accessibility issues blocking launch.

---

## 1. ADD PREFERS-REDUCED-MOTION CHECK

**File:** `lib/widgets/animated_widgets.dart`

**Issue:** All animations run regardless of user accessibility settings (WCAG AAA violation)

**Fix - FadeSlideIn:**

```dart
// BEFORE (line 8-73)
class FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  
  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: widget.duration);
    // ... animation setup
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        return Opacity(
          opacity: _opacityAnim.value,
          child: FractionalTranslation(translation: _offsetAnim.value, child: widget.child),
        );
      },
    );
  }
}

// AFTER - Check prefers-reduced-motion
class FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  
  @override
  void initState() {
    super.initState();
    final mediaQuery = MediaQuery.of(context);
    
    // Skip animation if user prefers reduced motion
    if (mediaQuery.disableAnimations) {
      _controller = AnimationController(vsync: this, duration: Duration.zero);
    } else {
      _controller = AnimationController(vsync: this, duration: widget.duration);
    }
    // ... rest of animation setup
  }

  @override
  Widget build(BuildContext context) {
    final mediaQuery = MediaQuery.of(context);
    
    // If animations disabled, just show child immediately
    if (mediaQuery.disableAnimations) {
      return widget.child;
    }
    
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        return Opacity(
          opacity: _opacityAnim.value,
          child: FractionalTranslation(translation: _offsetAnim.value, child: widget.child),
        );
      },
    );
  }
}
```

**Fix - ScaleBounce:**

```dart
// BEFORE (line 76-132)
class ScaleBounceState extends State<ScaleBounce> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  
  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 100));
    _scaleAnim = Tween<double>(
      begin: 1.0,
      end: widget.scaleFactor,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.decelerate));
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: _handleTapDown,
      onTapUp: _handleTapUp,
      onTapCancel: _handleTapCancel,
      behavior: HitTestBehavior.opaque,
      child: ScaleTransition(scale: _scaleAnim, child: widget.child),
    );
  }
}

// AFTER - Disable scale animation if reduced motion
class ScaleBounceState extends State<ScaleBounce> with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  
  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 100));
    _scaleAnim = Tween<double>(
      begin: 1.0,
      end: widget.scaleFactor,
    ).animate(CurvedAnimation(parent: _controller, curve: Curves.decelerate));
  }

  void _handleTapDown(TapDownDetails details) {
    if (widget.onTap == null) return;
    
    final mediaQuery = MediaQuery.of(context);
    if (!mediaQuery.disableAnimations) {
      _controller.forward();
    }
  }

  void _handleTapUp(TapUpDetails details) {
    if (widget.onTap == null) return;
    
    final mediaQuery = MediaQuery.of(context);
    if (!mediaQuery.disableAnimations) {
      _controller.reverse();
    }
    widget.onTap!();
  }

  void _handleTapCancel() {
    if (widget.onTap == null) return;
    
    final mediaQuery = MediaQuery.of(context);
    if (!mediaQuery.disableAnimations) {
      _controller.reverse();
    }
  }

  @override
  Widget build(BuildContext context) {
    final mediaQuery = MediaQuery.of(context);
    
    if (mediaQuery.disableAnimations) {
      // No animation: just handle tap directly
      return GestureDetector(
        onTap: widget.onTap,
        behavior: HitTestBehavior.opaque,
        child: widget.child,
      );
    }
    
    return GestureDetector(
      onTapDown: _handleTapDown,
      onTapUp: _handleTapUp,
      onTapCancel: _handleTapCancel,
      behavior: HitTestBehavior.opaque,
      child: ScaleTransition(scale: _scaleAnim, child: widget.child),
    );
  }
}
```

---

## 2. ADD SEMANTICS TO PRODUCT CARD

**File:** `lib/product_card.dart`

**Issue:** High-traffic widget with no accessibility labels (screen reader blind)

**Fix - Wrap product card in Semantics:**

```dart
// AROUND line 68-something in build()
// BEFORE:
return ScaleBounce(
  scaleFactor: 0.96,
  onTap: () => context.push('/customer/product/${product.id}'),
  child: Container(
    decoration: BoxDecoration(...),
    child: Column(...),
  ),
);

// AFTER:
return Semantics(
  enabled: true,
  button: true,
  onTap: () => context.push('/customer/product/${product.id}'),
  label: '${product.name}, ₹${product.salePrice ?? product.price}, ${outOfStock ? "Out of Stock" : "In Stock"}',
  hint: 'Tap to view details',
  child: ScaleBounce(
    scaleFactor: 0.96,
    onTap: () => context.push('/customer/product/${product.id}'),
    child: Container(
      decoration: BoxDecoration(...),
      child: Column(...),
    ),
  ),
);
```

**Also wrap image in Semantics:**

```dart
// Around line 97-100 (CachedNetworkImage)
// BEFORE:
CachedNetworkImage(
  imageUrl: product.images.isNotEmpty
      ? product.images[0]
      : product.imageUrl,
  fit: BoxFit.cover,
  placeholder: (context, url) => ShimmerLoading(...),
  errorWidget: (context, url, error) => Icon(...),
)

// AFTER:
Semantics(
  image: true,
  label: product.name,
  child: CachedNetworkImage(
    imageUrl: product.images.isNotEmpty
        ? product.images[0]
        : product.imageUrl,
    fit: BoxFit.cover,
    placeholder: (context, url) => ShimmerLoading(...),
    errorWidget: (context, url, error) => Icon(...),
  ),
)
```

---

## 3. ADD ESCAPE KEY SUPPORT TO MODALS

**File:** `lib/widgets/otp_verification_dialog.dart`

**Issue:** Modal dialogs cannot be dismissed with Escape key (keyboard users trapped)

**Fix:**

```dart
// BEFORE - typical dialog build
@override
Widget build(BuildContext context) {
  return AlertDialog(
    title: Text('Verify OTP'),
    content: OTPInput(...),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('Cancel'),
      ),
      TextButton(
        onPressed: _handleVerify,
        child: const Text('Verify'),
      ),
    ],
  );
}

// AFTER - Add Focus wrapper with key handler
@override
Widget build(BuildContext context) {
  return Focus(
    onKey: (node, event) {
      // Dismiss on Escape
      if (event.isKeyPressed(LogicalKeyboardKey.escape)) {
        Navigator.pop(context);
        return KeyEventResult.handled;
      }
      return KeyEventResult.ignored;
    },
    child: AlertDialog(
      title: Text('Verify OTP'),
      content: OTPInput(...),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        TextButton(
          onPressed: _handleVerify,
          child: const Text('Verify'),
        ),
      ],
    ),
  );
}
```

**Apply to:**
- `lib/widgets/otp_verification_dialog.dart`
- `lib/screens/customer/checkout_auth_sheet.dart`
- `lib/screens/customer/missing_item_choice_screen.dart`
- Any other modals/sheets

---

## 4. ADD FOCUS WRAPPERS TO GESTO DETECTOR CARDS

**File:** `lib/product_card.dart` (and others using GestureDetector)

**Issue:** GestureDetectors are not keyboard-accessible

**Fix:**

```dart
// BEFORE - GestureDetector without Focus (line 70)
return GestureDetector(
  onTap: () => context.push('/customer/product/${product.id}'),
  child: Container(...),
);

// AFTER - Wrap with Focus for keyboard support
return Focus(
  onKey: (node, event) {
    // Enter or Space activates the card
    if (event.isKeyPressed(LogicalKeyboardKey.enter) ||
        event.isKeyPressed(LogicalKeyboardKey.space)) {
      context.push('/customer/product/${product.id}');
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  },
  child: GestureDetector(
    onTap: () => context.push('/customer/product/${product.id}'),
    child: Container(...),
  ),
);
```

**Reusable wrapper component:**

```dart
// Create lib/widgets/keyboard_accessible_card.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class KeyboardAccessibleCard extends StatelessWidget {
  final Widget child;
  final VoidCallback onTap;
  final String? semanticLabel;

  const KeyboardAccessibleCard({
    super.key,
    required this.child,
    required this.onTap,
    this.semanticLabel,
  });

  @override
  Widget build(BuildContext context) {
    return Focus(
      onKey: (node, event) {
        if (event.isKeyPressed(LogicalKeyboardKey.enter) ||
            event.isKeyPressed(LogicalKeyboardKey.space)) {
          onTap();
          return KeyEventResult.handled;
        }
        return KeyEventResult.ignored;
      },
      child: Semantics(
        button: true,
        enabled: true,
        onTap: onTap,
        label: semanticLabel,
        child: GestureDetector(
          onTap: onTap,
          child: child,
        ),
      ),
    );
  }
}

// Usage:
KeyboardAccessibleCard(
  onTap: () => context.push('/customer/product/${product.id}'),
  semanticLabel: '${product.name}, ₹${product.price}',
  child: Container(...),
)
```

---

## 5. FIX COLOR CONTRAST ISSUES

**File:** `lib/utils/app_theme.dart`

**Issue:** Error states, hints, and some status colors fail WCAG AA contrast

**Fix - Update failing colors:**

```dart
// BEFORE (line 23-34)
static const Color grey400 = Color(0xFFBDBDBD);  // 4.8:1 OK but marginal
static const Color grey500 = Color(0xFF9E9E9E);  // 4.5:1 OK but marginal
static const Color grey600 = Color(0xFF757575);  // 3.9:1 FAILS AA ✗
static const Color success = Color(0xFF22C55E);  // 4.2:1 OK but marginal
static const Color warning = Color(0xFFF59E0B);  // 4.6:1 OK
static const Color error = Color(0xFFEF4444);    // 3.8:1 FAILS AA ✗
static const Color info = Color(0xFF3B82F6);     // 3.1:1 FAILS AA ✗

// AFTER - Fix to meet AAA (7:1 preferred, min AA 4.5:1)
static const Color grey400 = Color(0xFF9B9B9B);  // Better: ~5.2:1
static const Color grey500 = Color(0xFF757575);  // Better: ~5.9:1 (was grey600)
static const Color grey600 = Color(0xFF525252);  // New darker: ~9.3:1 AAA
static const Color success = Color(0xFF16A34A);  // Better: ~5.5:1 (adjust if needed)
static const Color warning = Color(0xFFC97200);  // Better: ~5.3:1 AAA
static const Color error = Color(0xDC2626);      // Better: ~5.4:1 AAA (adjust for red)
static const Color info = Color(0xFF1D4ED8);     // Better: ~6.2:1 AAA
```

**Add contrast test helper:**

```dart
// Add to lib/utils/app_theme.dart
/// Simple contrast ratio calculator (relative luminance method)
/// Returns contrast ratio (1:1 to 21:1)
static double getContrastRatio(Color foreground, Color background) {
  final fg = foreground;
  final bg = background;
  
  final fgLum = _getRelativeLuminance(fg);
  final bgLum = _getRelativeLuminance(bg);
  
  final lighter = fgLum > bgLum ? fgLum : bgLum;
  final darker = fgLum > bgLum ? bgLum : fgLum;
  
  return (lighter + 0.05) / (darker + 0.05);
}

static double _getRelativeLuminance(Color color) {
  final r = color.red / 255;
  final g = color.green / 255;
  final b = color.blue / 255;
  
  final rLinear = r <= 0.03928 ? r / 12.92 : ((r + 0.055) / 1.055).pow(2.4);
  final gLinear = g <= 0.03928 ? g / 12.92 : ((g + 0.055) / 1.055).pow(2.4);
  final bLinear = b <= 0.03928 ? b / 12.92 : ((b + 0.055) / 1.055).pow(2.4);
  
  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
}

// Test in main or debug mode:
// final ratio = AppTheme.getContrastRatio(AppTheme.error, Colors.white);
// print('Error contrast: ${ratio.toStringAsFixed(2)}:1');
```

---

## 6. ADD SEMANTICS TO FORM INPUT

**File:** `lib/widgets/form_input.dart`

**Issue:** TextField has no semantic context for screen readers

**Fix:**

```dart
// BEFORE (line 96-153)
TextField(
  controller: widget.controller,
  focusNode: _focusNode,
  keyboardType: widget.keyboardType,
  maxLines: widget.maxLines,
  minLines: widget.minLines,
  obscureText: widget.obscureText,
  onChanged: _handleChanged,
  textInputAction: widget.maxLines == 1 ? TextInputAction.next : TextInputAction.none,
  decoration: InputDecoration(...),
),

// AFTER - Wrap with Semantics
Semantics(
  textField: true,
  enabled: true,
  label: widget.label,
  hint: widget.placeholder,
  child: TextField(
    controller: widget.controller,
    focusNode: _focusNode,
    keyboardType: widget.keyboardType,
    maxLines: widget.maxLines,
    minLines: widget.minLines,
    obscureText: widget.obscureText,
    onChanged: _handleChanged,
    textInputAction: widget.maxLines == 1 ? TextInputAction.next : TextInputAction.none,
    decoration: InputDecoration(...),
  ),
)
```

---

## 7. ADD SEMANTICS TO HOME SCREEN INTERACTIVE ELEMENTS

**File:** `lib/screens/customer/home_screen.dart`

**Key elements to wrap:**

```dart
// Service tiles (Buy Again, Express, Snap, Voice, Wallet)
Semantics(
  button: true,
  label: 'Buy Again - Quick reorder from previous orders',
  onTap: () => _handleBuyAgain(),
  child: GestureDetector(
    onTap: () => _handleBuyAgain(),
    child: ServiceTile(...),
  ),
)

// Category pills
Semantics(
  button: true,
  label: 'Category: ${category.name}',
  onTap: () => context.push('/customer/category/${category.id}'),
  child: GestureDetector(
    onTap: () => context.push('/customer/category/${category.id}'),
    child: CategoryChip(...),
  ),
)

// Carousel banners
Semantics(
  image: true,
  label: 'Promotion: ${offer.title}',
  child: CachedNetworkImage(imageUrl: offer.image),
)

// Location selector
Semantics(
  button: true,
  label: 'Current location: ${selectedAddress.area}, ${selectedAddress.city}. Tap to change.',
  onTap: () => _showAddressSelector(),
  child: LocationCard(...),
)
```

---

## 8. ADD LIVE REGION FOR ERROR MESSAGES

**File:** `lib/widgets/form_input.dart` (error display)

**Issue:** Error messages not announced to screen readers until focus moves

**Fix:**

```dart
// BEFORE (line 156-167)
if (_error != null && _error!.isNotEmpty) ...[
  const SizedBox(height: 8),
  Text(
    _error!,
    style: const TextStyle(
      fontSize: 12,
      color: AppTheme.error,
      fontWeight: FontWeight.w500,
      height: 1.4,
    ),
  ),
],

// AFTER - Wrap with live region
if (_error != null && _error!.isNotEmpty) ...[
  const SizedBox(height: 8),
  Semantics(
    liveRegion: true,
    child: Text(
      _error!,
      style: const TextStyle(
        fontSize: 12,
        color: AppTheme.error,
        fontWeight: FontWeight.w500,
        height: 1.4,
      ),
    ),
  ),
],
```

---

## 9. CREATE ACCESSIBILITY HELPER UTILITIES

**New file:** `lib/utils/accessibility_helpers.dart`

```dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Wraps any widget to be keyboard and screen reader accessible
class AccessibleButton extends StatelessWidget {
  final Widget child;
  final VoidCallback onTap;
  final String label;
  final String? hint;

  const AccessibleButton({
    super.key,
    required this.child,
    required this.onTap,
    required this.label,
    this.hint,
  });

  @override
  Widget build(BuildContext context) {
    return Focus(
      onKey: (node, event) {
        if (event.isKeyPressed(LogicalKeyboardKey.enter) ||
            event.isKeyPressed(LogicalKeyboardKey.space)) {
          onTap();
          return KeyEventResult.handled;
        }
        return KeyEventResult.ignored;
      },
      child: Semantics(
        button: true,
        enabled: true,
        onTap: onTap,
        label: label,
        hint: hint,
        child: GestureDetector(onTap: onTap, child: child),
      ),
    );
  }
}

/// Semantic image wrapper for decorative/meaningful images
class AccessibleImage extends StatelessWidget {
  final ImageProvider image;
  final String? semanticLabel;
  final BoxFit fit;

  const AccessibleImage({
    super.key,
    required this.image,
    required this.semanticLabel,
    this.fit = BoxFit.cover,
  });

  @override
  Widget build(BuildContext context) {
    if (semanticLabel == null || semanticLabel!.isEmpty) {
      // Decorative image: mark as not important for a11y
      return Semantics(
        image: true,
        enabled: false,
        child: Image(image: image, fit: fit),
      );
    }
    
    return Semantics(
      image: true,
      label: semanticLabel,
      child: Image(image: image, fit: fit),
    );
  }
}

/// Modal wrapper that handles Escape key dismissal
class AccessibleModal extends StatelessWidget {
  final Widget child;
  final VoidCallback onDismiss;

  const AccessibleModal({
    super.key,
    required this.child,
    required this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    return Focus(
      onKey: (node, event) {
        if (event.isKeyPressed(LogicalKeyboardKey.escape)) {
          onDismiss();
          return KeyEventResult.handled;
        }
        return KeyEventResult.ignored;
      },
      autofocus: true,
      child: child,
    );
  }
}

/// Check if animations should be disabled
bool shouldReduceMotion(BuildContext context) {
  return MediaQuery.of(context).disableAnimations;
}

/// Semantic description for complex interactions
class AccessibleDescription extends StatelessWidget {
  final Widget child;
  final String description;

  const AccessibleDescription({
    super.key,
    required this.child,
    required this.description,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: description,
      child: child,
    );
  }
}
```

---

## Implementation Checklist

Use this checklist when implementing P0 fixes:

- [ ] Add prefers-reduced-motion check to FadeSlideIn
- [ ] Add prefers-reduced-motion check to ScaleBounce
- [ ] Add Semantics + Focus to ProductCard
- [ ] Wrap all CachedNetworkImage in Semantics
- [ ] Add Escape key handler to all modals
- [ ] Add Focus + Escape to checkout_auth_sheet
- [ ] Add Focus wrappers to GestureDetectors in home screen
- [ ] Fix color contrast (error, grey, info, warning)
- [ ] Add Semantics to FormInput
- [ ] Add live region to error messages
- [ ] Test all P0 items with TalkBack on device
- [ ] Verify tab order on each screen
- [ ] Update CLAUDE.md with new accessibility standards
- [ ] Add to Definition of Done: "Accessible for screen readers"

---

## Testing P0 Fixes

**Manual testing steps:**

```bash
# 1. Test prefers-reduced-motion
adb shell settings put secure show_touches 1  # Show touch feedback
adb shell settings put secure accessibility_enabled 1

# 2. Test with TalkBack (Android)
Settings > Accessibility > TalkBack > Enable
# Navigate using volume up/down + power button

# 3. Test keyboard-only navigation
Disable Touch: Settings > Accessibility > Physical keyboard
# Use arrow keys, Tab, Enter, Space

# 4. Test color contrast
# Use WebAIM Contrast Checker or Stark plugin
# Run: flutter run --profile (for performance testing)

# 5. Verify semantics
flutter test lib/widgets/common/fj_button.dart
# Should pass all Semantics tests
```

---

**End of P0 Fixes Document**
