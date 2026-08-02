# Loop: flutter-crash-fix

## Problem
Flutter app crashes on startup with:
```
[ERROR] Platform Error: Null check operator used on a null value
```
Device log shows app initializes but fails before UI renders. Environment config may not be loading (.env not loaded message visible).

## Goal
App launches successfully on device, home screen displays, no platform errors in console.

## Scope
- `lib/main.dart` — app initialization, null safety checks
- Environment loading (`.env` file, remote config fallback)
- Firebase/Render service initialization order
- Kotlin Gradle Plugin warnings (build compatibility)
- NOT: feature changes, new endpoints, design changes

## Exit Criteria (✅ = binary checkable)
1. ✅ App runs on device without "Null check operator" error
2. ✅ Home screen displays (no blank/white screen)
3. ✅ Flutter logs show no platform errors in first 30 seconds
4. ✅ Gradle build completes with zero blocking warnings about KGP
5. ✅ App is responsive: taps register, navigation works

## Verification Plan
**In-device:** Run `flutter run` on emulator/device, let app stabilize 30s, capture:
- Device logcat (save to `evidence/logcat.txt`)
- Screenshot of home screen (save to `evidence/home-screen.png`)
- `flutter run` terminal output (save to `evidence/build-log.txt`)

All five exit criteria must pass with visual/log evidence.

---
spec_approved: **PENDING USER APPROVAL**
