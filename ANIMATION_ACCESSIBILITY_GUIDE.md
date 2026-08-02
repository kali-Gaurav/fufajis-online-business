# Animation Accessibility: Developer Guide

## Quick Reference

When creating or updating animations in Fufaji, always respect the `prefers-reduced-motion` setting using `AnimationHelper`.

---

## Usage Examples

### Example 1: Simple Entrance Animation

**Before:**
```dart
class _MyWidgetState extends State<MyWidget> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _ctrl.forward();
  }
}
```

**After:**
```dart
class _MyWidgetState extends State<MyWidget> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    final duration = AnimationHelper.getDuration(context, const Duration(milliseconds: 500));
    _ctrl = AnimationController(vsync: this, duration: duration);
    _ctrl.forward();
  }
}
```

---

### Example 2: Infinite Loop (Loading Indicator)

**Before:**
```dart
_ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))
  ..repeat();
```

**After:**
```dart
_reduceMotion = AnimationHelper.shouldReduceMotion(context);
final duration = _reduceMotion ? Duration.zero : const Duration(milliseconds: 900);
_ctrl = AnimationController(vsync: this, duration: duration)
  ..repeat();
```

---

### Example 3: Conditional Animation Launch (Confetti)

**Before:**
```dart
@override
void initState() {
  super.initState();
  _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 16))
    ..addListener(_tick);
  if (widget.autoPlay) _launch();  // Always launches
}
```

**After:**
```dart
@override
void initState() {
  super.initState();
  final reduceMotion = AnimationHelper.shouldReduceMotion(context);
  final duration = reduceMotion ? Duration.zero : const Duration(milliseconds: 16);
  _ctrl = AnimationController(vsync: this, duration: duration)
    ..addListener(_tick);
  if (widget.autoPlay && !reduceMotion) _launch();  // Skip if motion reduced
}
```

---

## Available Methods

### `AnimationHelper.shouldReduceMotion(context)`
Returns `true` if user has enabled "Reduce motion" in accessibility settings.

```dart
final reduceMotion = AnimationHelper.shouldReduceMotion(context);
if (reduceMotion) {
  // Skip animation or show static state
} else {
  // Run normal animation
}
```

### `AnimationHelper.getDuration(context, normalDuration)`
Returns `Duration.zero` if motion is reduced, otherwise returns the given duration.

Best for: Single-shot animations, simple entrance effects.

```dart
final duration = AnimationHelper.getDuration(context, const Duration(milliseconds: 500));
_ctrl = AnimationController(vsync: this, duration: duration);
```

### `AnimationHelper.getCurve(context, normalCurve)`
Returns `Curves.linear` if motion is reduced, otherwise returns the given curve.

Best for: Replacing curve objects in animations.

```dart
late Animation<double> _fade = Tween<double>(begin: 0, end: 1).animate(
  CurvedAnimation(
    parent: _ctrl,
    curve: AnimationHelper.getCurve(context, Curves.easeOut),
  ),
);
```

### `AnimationHelper.respectReducedMotion(context, normal, reduced)`
Flexible wrapper for custom duration logic.

```dart
final duration = AnimationHelper.respectReducedMotion(
  context,
  normal: const Duration(milliseconds: 600),
  reduced: Duration.zero,  // Or any custom reduced duration
);
```

---

## Animation Types & Best Practices

### Entrance Animations
Use `getDuration()` to make them instant on reduced motion.

```dart
final duration = AnimationHelper.getDuration(context, const Duration(milliseconds: 400));
```

**Behavior:**
- Normal: Smooth slide/fade/scale entrance
- Reduced: Element appears instantly in final state

---

### Infinite Loop Animations (Loading Spinners, Pulsing Dots, Shimmer)
Check `shouldReduceMotion()` and use `Duration.zero`.

```dart
_reduceMotion = AnimationHelper.shouldReduceMotion(context);
final duration = _reduceMotion ? Duration.zero : const Duration(milliseconds: 1500);
_ctrl = AnimationController(vsync: this, duration: duration)..repeat();
```

**Behavior:**
- Normal: Continuous smooth loop
- Reduced: Static/no animation (shows final frame)

---

### Tap Feedback Animations (Scale on tap, ripples)
Use `getDuration()` for quick feedback animations.

```dart
final duration = AnimationHelper.getDuration(context, const Duration(milliseconds: 100));
```

**Behavior:**
- Normal: Quick scale bounce feedback
- Reduced: Instant scale or no scale (still functional)

---

### Celebration Animations (Confetti, Particle Bursts)
Skip launch entirely on reduced motion.

```dart
final reduceMotion = AnimationHelper.shouldReduceMotion(context);
if (widget.autoPlay && !reduceMotion) {
  _launch();  // Only launch confetti if motion is NOT reduced
}
```

**Behavior:**
- Normal: Full confetti/particle animation
- Reduced: No animation (skip entirely)

---

## Common Mistakes to Avoid

### ❌ Don't: Hardcode Duration values after checking motion preference
```dart
// BAD - Mixes concerns
if (AnimationHelper.shouldReduceMotion(context)) {
  _ctrl = AnimationController(vsync: this, duration: Duration.zero);
} else {
  _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
}
```

### ✅ Do: Use the helper method directly
```dart
// GOOD - Clean and simple
final duration = AnimationHelper.getDuration(context, const Duration(milliseconds: 500));
_ctrl = AnimationController(vsync: this, duration: duration);
```

---

### ❌ Don't: Cache shouldReduceMotion() for infinite loops
```dart
// BAD - Checking once caches the decision
_reduceMotion = AnimationHelper.shouldReduceMotion(context);
_ctrl = AnimationController(vsync: this, duration: _reduceMotion ? Duration.zero : const Duration(milliseconds: 900))
  ..repeat();
```

### ✅ Do: Check once, use the flag
```dart
// GOOD - Check once, set flag for consistency
_reduceMotion = AnimationHelper.shouldReduceMotion(context);
final duration = _reduceMotion ? Duration.zero : const Duration(milliseconds: 900);
_ctrl = AnimationController(vsync: this, duration: duration)..repeat();
```

---

## Testing Accessibility

### On Android:
1. Open **Settings**
2. Go to **Accessibility** → **Display** → **Remove animations**
3. Toggle **ON**
4. Restart app and verify animations are instant/skipped

### On iOS:
1. Open **Settings**
2. Go to **Accessibility** → **Motion** → **Reduce Motion**
3. Toggle **ON**
4. Restart app and verify animations are instant/skipped

### In Flutter (DevTools):
Run with `flutter run` and open DevTools. Under **More Tools** → **Accessibility Inspector**, you can toggle "Disable animations" to test without changing device settings.

---

## Guidelines for New Animations

When adding a new animated widget:

1. **Identify animation type** (entrance, loop, tap feedback, celebration)
2. **Import AnimationHelper** at top of file
3. **In initState():**
   - Call `AnimationHelper.getDuration()` or `shouldReduceMotion()`
   - Set controller duration based on motion preference
4. **Test with reduce motion enabled** on device or emulator
5. **Ensure functionality is NOT affected** (buttons still clickable, states still show, etc.)

---

## Performance Impact

Using `AnimationHelper` has **zero performance overhead**:
- `shouldReduceMotion()` is a single `MediaQuery.of()` call
- `getDuration()` is a simple ternary operator
- Animations with `Duration.zero` use zero CPU/GPU (they're instant)

On devices with reduced motion enabled, animations will actually **improve performance** by skipping GPU rendering.

---

## Rollout & Deprecation

### Current Status (2026-07-09):
- ✅ Implemented in all 30+ core animation widgets
- ✅ Backwards compatible (no breaking changes)
- ✅ Opt-in for new animations (no enforcement)

### Best Practice:
Use `AnimationHelper` for ALL animations moving forward. It's the standard approach.

---

## Questions?

Refer to:
- `/lib/utils/animation_helper.dart` — Implementation details
- `/lib/widgets/animated_widgets.dart` — 30+ examples of how it's used
- `ANIMATION_ACCESSIBILITY_SUMMARY.md` — Full list of updated widgets
