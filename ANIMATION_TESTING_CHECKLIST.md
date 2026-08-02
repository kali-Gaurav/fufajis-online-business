# Animation Accessibility Testing Checklist

## Pre-Test Setup

### Enable Reduced Motion on Android
1. Open **Settings**
2. Navigate to **Accessibility** → **Display** → **Remove animations**
3. Toggle **ON**
4. Restart Fufaji app (or rebuild with `flutter run`)

### Enable Reduced Motion on iOS
1. Open **Settings**
2. Navigate to **Accessibility** → **Motion** → **Reduce Motion**
3. Toggle **ON**
4. Restart Fufaji app (or rebuild with `flutter run`)

### Flutter DevTools Alternative
```bash
flutter run
# Open DevTools, go to More Tools → Accessibility Inspector
# Toggle "Disable animations" checkbox
```

---

## Test Cases: Normal Mode (Reduced Motion OFF)

### Entrance Animations
- [ ] Home screen loads with shimmer skeletons (smooth animated shimmer effect)
- [ ] Product cards fade-slide-in when grid loads
- [ ] Search results slide up with fade effect
- [ ] Bottom sheets slide up smoothly when opened
- [ ] Navigation page transitions smooth

### Loading States
- [ ] Bouncing dots loader shows smooth bouncing animation
- [ ] Pulsing dot indicators pulse continuously
- [ ] Shimmer loaders sweep smoothly across products
- [ ] Loading spinners rotate smoothly

### Tap Feedback
- [ ] Buttons scale down when tapped (smooth bounce)
- [ ] Cart items burst outward when added
- [ ] Tab icons scale when selected
- [ ] Ripple effects spread smoothly on tap

### Infinite Loop Animations
- [ ] Glow containers pulse continuously around highlighted items
- [ ] FAB button has pulsing glow effect
- [ ] Animated text gradients sweep smoothly
- [ ] Animated sparkles fade in/out on splash screen

### Counters & Numbers
- [ ] Price totals count up smoothly when updating
- [ ] Quantity numbers animate when changing
- [ ] Cart item count animates when updated

### Celebrations
- [ ] Order confirmation shows confetti burst with particles
- [ ] Success checkmarks expand with elastic bounce
- [ ] Particle burst effects trigger on success states

---

## Test Cases: Reduced Motion Mode (Reduced Motion ON)

### Entrance Animations
- [ ] Home screen loads with shimmer skeletons (static, no shimmer motion)
- [ ] Product cards appear instantly in final state (no fade/slide)
- [ ] Search results appear instantly (no slide up)
- [ ] Bottom sheets appear instantly (no slide animation)
- [ ] Navigation pages change instantly (no transition animation)

### Loading States
- [ ] Bouncing dots loader shows 3 static dots (no bouncing)
- [ ] Pulsing dot indicators show static dot (no pulsing)
- [ ] Shimmer loaders show static gradient (no sweeping motion)
- [ ] Loading spinners show static spinner (no rotation)

### Tap Feedback
- [ ] Buttons respond instantly when tapped (no scale feedback)
- [ ] Cart items add instantly (no burst animation)
- [ ] Tab icons change state instantly (no scale animation)
- [ ] Ripple effects appear instantly (no spread motion)

### Infinite Loop Animations
- [ ] Glow containers show static glow (no pulsing)
- [ ] FAB button has static glow (no pulsing animation)
- [ ] Animated text gradients show static text (no sweep)
- [ ] Animated sparkles show static sparkles (no fade)

### Counters & Numbers
- [ ] Price totals jump to final value instantly (no count up)
- [ ] Quantity numbers change instantly (no animation)
- [ ] Cart item count updates instantly (no animation)

### Celebrations
- [ ] Order confirmation has NO confetti particles (animation skipped)
- [ ] Success checkmarks appear instantly (no expansion)
- [ ] Particle burst effects do NOT trigger (animation skipped)

---

## Functional Tests (Both Modes)

### Ensure NO features are broken or disabled
- [ ] All buttons are still clickable
- [ ] All navigation still works
- [ ] All modals/sheets still open
- [ ] All forms are still fillable
- [ ] All inputs are still editable
- [ ] Loading states still display
- [ ] Success states still show
- [ ] Error messages still appear
- [ ] Badges still render (animation just skipped)
- [ ] Loaders still visible (just not animated)

### Verify visual consistency
- [ ] No visual glitches when toggling reduce motion on/off
- [ ] App doesn't crash when enabling reduce motion
- [ ] Switching between modes doesn't break layout
- [ ] Text still legible in all states

---

## Screen-by-Screen Checklist

### Authentication Screens
**Login Screen:**
- [ ] Typewriter text animation (Normal: chars appear one-by-one | Reduced: all chars instant)
- [ ] FloatingSparkles background (Normal: sparkles fade in/out | Reduced: static sparkles)

**Splash Screen:**
- [ ] Loading dots animation (Normal: bouncing | Reduced: static)
- [ ] Confetti animation on auto-login success (Normal: particles burst | Reduced: skipped)

### Customer App

**Home Screen:**
- [ ] Product grid skeleton (Normal: shimmer sweeps | Reduced: static)
- [ ] Product cards fade-slide-in (Normal: entrance animation | Reduced: instant)
- [ ] Banner carousel transitions (Normal: smooth scroll | Reduced: instant)

**Search Results:**
- [ ] Results fade-slide-in (Normal: staggered animation | Reduced: instant)
- [ ] Matching products list (Normal: smooth scroll | Reduced: instant)

**Product Detail:**
- [ ] Images fade in (Normal: smooth | Reduced: instant)
- [ ] Quantity selector animations (Normal: scale feedback | Reduced: instant)
- [ ] "Add to Cart" button (Normal: scale bounce | Reduced: no scale, instant)

**Cart Screen:**
- [ ] Items have cart-burst animation when added (Normal: visible | Reduced: skipped)
- [ ] Checkout button scale effect (Normal: bounce | Reduced: no scale)
- [ ] Confetti on order confirmation (Normal: celebratory burst | Reduced: skipped)

**Order Status:**
- [ ] Order progress animations (Normal: smooth state transitions | Reduced: instant)
- [ ] Success checkmarks (Normal: elastic pop-in | Reduced: instant)

### Owner/Admin App

**Dashboard:**
- [ ] KPI counters animate (Normal: count up | Reduced: jump to value)
- [ ] Chart animations (Normal: smooth transitions | Reduced: instant)
- [ ] Glow indicators on metrics (Normal: pulsing | Reduced: static glow)

**Inventory Screens:**
- [ ] Loading shimmer cards (Normal: sweeping shimmer | Reduced: static)
- [ ] Skeleton loaders (Normal: animated | Reduced: static)
- [ ] Success animations on update (Normal: particles burst | Reduced: skipped)

### Delivery App

**Order List:**
- [ ] Pulsing dots on active orders (Normal: pulsing | Reduced: static)
- [ ] Loading indicators (Normal: bouncing dots | Reduced: static dots)
- [ ] Route animations (Normal: smooth transitions | Reduced: instant)

---

## Performance Tests

### Memory & CPU Usage
- [ ] Enable reduced motion
- [ ] Open DevTools → Performance
- [ ] Record timeline while scrolling home screen
- [ ] Verify lower CPU usage during reduce-motion animations
- [ ] Check no memory leaks from animation changes

### Frame Rate
- [ ] Enable reduced motion
- [ ] Use DevTools → Performance to check frame rate
- [ ] Expect higher/stable frame rate (animations are instant)
- [ ] Disable reduced motion
- [ ] Check frame rate with full animations running

---

## Accessibility Scanner Integration

### On Android with Accessibility Scanner App
1. Install Google's Accessibility Scanner app
2. Run scan on home screen (both reduce motion ON and OFF)
3. Verify no new accessibility warnings introduced
4. Verify animations don't interfere with screen reader

### On iOS with Accessibility Inspector
1. Enable Accessibility Inspector (Settings → Accessibility → Accessibility Inspector)
2. Toggle Reduce Motion ON
3. Navigate through app
4. Verify no console warnings

---

## Edge Cases

### Rapid Enable/Disable
- [ ] Toggle reduce motion rapidly while app is running
- [ ] App should not crash
- [ ] Animations in-progress should complete gracefully
- [ ] New animations should respect current setting

### Hot Reload/Restart
- [ ] Run with reduce motion ON, change code, hot reload
- [ ] New code respects reduce motion setting
- [ ] Hot restart doesn't cause animation glitches

### Screen Rotation
- [ ] Enable reduce motion
- [ ] Rotate device during animation
- [ ] Animations should handle rotation gracefully
- [ ] Layout shouldn't break

### Background/Foreground Transitions
- [ ] Start animation in reduced motion mode
- [ ] Put app in background
- [ ] Bring app back to foreground
- [ ] Animation should resume/complete gracefully

---

## Sign-Off

### Tester Information
- **Name:** ________________
- **Device/Emulator:** ________________
- **Flutter Version:** ________________
- **Date:** ________________

### Test Results
- [ ] All Normal Mode tests pass
- [ ] All Reduced Motion Mode tests pass
- [ ] All Functional tests pass
- [ ] No new bugs introduced
- [ ] Performance acceptable

### Notes/Issues Found
```
[Document any issues, unexpected behaviors, or suggestions here]
```

---

## Approval

- [ ] Feature approved for production
- [ ] Minor fixes needed (list in Notes)
- [ ] Major issues found (do not deploy)

**Approved By:** ________________
**Date:** ________________

---

## Deployment Readiness

Before deploying to production:

1. [ ] All tests pass in release build mode (not just debug)
2. [ ] Tested on at least 2 Android devices with different API levels
3. [ ] Tested on at least 1 iOS device (iPhone or iPad)
4. [ ] No runtime crashes observed
5. [ ] No memory leaks detected
6. [ ] Performance acceptable (frame rate stable)
7. [ ] Analytics events still firing correctly
8. [ ] Backend APIs still responding correctly

**Ready for Production:** YES / NO

---

## Post-Deployment Monitoring

After release:

- [ ] Monitor crash reports for animation-related errors
- [ ] Check user feedback for animation issues
- [ ] Monitor performance metrics (frame rate, memory)
- [ ] Track accessibility settings usage (if available)
- [ ] Watch for issues in reduced-motion mode
