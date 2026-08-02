# Device Verification Checklist: flutter-crash-fix

**Loop ID:** flutter-crash-fix  
**Purpose:** Verify that the Flutter app initializes without "Null check operator" errors and displays the home screen on device.  
**Exit Criteria Target:** All 5 exit criteria from `spec.md` must pass.

---

## PRE-TEST SETUP

### 1.1 Clean Build (REQUIRED)
Run these commands from the project root (`C:\Projects\fufaji-online-business`):

```bash
# On Windows (use PowerShell or Git Bash):
flutter clean
flutter pub get
cd android && ./gradlew clean && cd ..

# On macOS/Linux:
flutter clean
flutter pub get
cd android && ./gradlew clean && cd ..
```

**Why:** Removes stale build artifacts and ensures new code is compiled.

### 1.2 Environment Setup
Before running the app, ensure:

- [ ] `.env` file exists at project root with valid values:
  ```
  SUPABASE_URL=<your-url>
  SUPABASE_ANON_KEY=<your-key>
  RENDER_BACKEND_URL=<your-url>
  RAZORPAY_KEY_ID=<your-key>
  ```
  (Check `lib/config/app_config.dart` for required keys)

- [ ] Device/Emulator has sufficient disk space (min 1 GB free)
- [ ] USB debugging enabled (if using physical device)
- [ ] Network connectivity available (WiFi or USB tethering)

### 1.3 Device Requirements
Choose ONE:

**Option A: Android Emulator (Recommended for first test)**
```bash
# List available emulators:
emulator -list-avds

# Start emulator (e.g., Pixel_6_API_31):
emulator -avd Pixel_6_API_31

# Wait 30 seconds for it to fully boot
```

**Option B: Physical Android Device**
```bash
# Verify device is connected:
flutter devices

# Output should show: "SM-G991B (mobile) • emulator-5554 • android-api-31"
```

### 1.4 Pre-Test Verification
Before running `flutter run`, confirm:

```bash
# Check Flutter environment:
flutter doctor -v

# Output should show:
# - Android SDK: OK
# - Android Studio: OK (or Android Toolchain: OK)
# - Connected devices: 1+ device listed
```

---

## TEST STEPS (IN ORDER)

### 2.1 Run Flutter on Device
From project root, run:

```bash
flutter run -v
```

**WAIT:** Let the app fully build and deploy (2-3 minutes). You'll see:
```
Syncing files to device...
Launching lib/main.dart on <device-name>...
```

**Expected output at end:**
```
Flutter run key commands.
r Hot reload. 🔥🔥🔥
R Hot restart.
h Repeat this help message.
d Detach (terminate "flutter run" but leave the app running).
c Clear the screen
q Quit (terminate the app on the device).
```

### 2.2 Wait for App Stabilization
After the "key commands" message, **DO NOT INTERACT** with the device for **30 seconds**.
- This allows Firebase, Render, and local initialization to complete.
- Watch the terminal for any error messages (this is critical).

### 2.3 Home Screen Check
After 30 seconds, visually inspect the device screen:

- [ ] App is **NOT** showing a blank white screen
- [ ] App is **NOT** showing an error dialog
- [ ] Home screen elements are visible:
  - Top app bar with store name / branding
  - Product list / scrollable area below
  - Navigation rail or bottom nav visible
  - No red error messages

### 2.4 Interaction Test
Perform these taps in order (on device screen):

1. **Tap Home icon** (if using bottom nav or rail)
   - Expected: Home screen stays visible, no lag
   
2. **Scroll down** on product list
   - Expected: Smooth scrolling, products load/cache

3. **Tap a product card**
   - Expected: Product detail screen opens (or modal), no crash

4. **Tap back** (or back arrow)
   - Expected: Return to home, no lag or black screen

5. **Tap any nav item** (e.g., Cart, Orders, Account)
   - Expected: Screen transitions smoothly, no blank state

### 2.5 Monitor Terminal Output
While performing steps 2.3 and 2.4, **watch the terminal** for:

```
[ERROR]
[FATAL]
Null check operator
Exception:
Platform exception:
```

**Record:** Note if ANY of these appear and at what time/action.

---

## EVIDENCE CAPTURE

### 3.1 Capture Device Logcat
In a **separate terminal** (not the `flutter run` terminal), run:

```bash
# For the entire test (30+ seconds):
adb logcat > evidence/logcat.txt

# Or, if you want just Flutter logs:
adb logcat | grep -i "flutter" > evidence/logcat.txt
```

**Location:** Save to `C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\logcat.txt`

**What to look for in logcat:**
```
✅ GOOD:
I/flutter: App initialized
I/flutter: Home screen rendered
I/flutter: User authenticated

❌ BAD:
E/flutter: Null check operator used on a null value
E/flutter: Platform exception
E/AndroidRuntime: FATAL EXCEPTION
```

### 3.2 Capture Screenshots
Take these screenshots from the device (use device screenshot tool or:
```bash
adb shell screencap -p > evidence/home-screen.png
```

**Timing:**
1. Home screen (after 30 seconds, before any taps)
2. Product detail (after tapping a product)
3. Cart screen (if navigated there)

**Save locations:**
- `C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\home-screen.png`
- `C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\product-detail.png`
- `C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\cart-screen.png`

### 3.3 Capture Build Log
The `flutter run` terminal output is already visible. **Save the final terminal output:**

```bash
# Copy from terminal and save to:
# C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\build-log.txt
```

**What to capture:**
- Full `flutter run -v` output from "Building for android" to "Flutter run key commands"
- Any errors or warnings in the build phase
- Final deployment status

---

## EXIT CRITERIA CHECKLIST

Map test results to the 5 exit criteria from `spec.md`. All must be **✅ PASS**.

### Criterion 1: ✅ App runs without "Null check operator" error

**Test:** From section 2.2, monitor terminal during 30-second wait.

**PASS if:**
- No line contains: "Null check operator used on a null value"
- No line contains: "Platform Error"
- No line contains: "Exception:" in first 30 seconds

**Evidence:** `evidence/logcat.txt` and `evidence/build-log.txt` show no platform errors

**Result:** ☐ PASS | ☐ FAIL

---

### Criterion 2: ✅ Home screen displays

**Test:** From section 2.3, visually inspect device after 30 seconds.

**PASS if:**
- Screen shows content (not blank/white)
- App bar visible
- Product list or content area visible
- No error dialog overlay

**Evidence:** `evidence/home-screen.png` shows recognizable home screen layout

**Result:** ☐ PASS | ☐ FAIL

---

### Criterion 3: ✅ Flutter logs show no platform errors in first 30 seconds

**Test:** From section 3.1, filter logcat for errors.

**PASS if:**
- Running `grep -i "error\|fatal\|exception" evidence/logcat.txt | head -5` returns **no results** OR
- Returns only non-fatal warnings (e.g., "Missing @Deprecated annotation on X")

**Evidence:** `evidence/logcat.txt` cleaned and reviewed

**Result:** ☐ PASS | ☐ FAIL

---

### Criterion 4: ✅ Gradle build completes with zero blocking warnings about KGP

**Test:** From section 2.1, review `flutter run -v` terminal output.

**PASS if:**
- Build output shows: "BUILD SUCCESSFUL" or "Gradle build completed"
- No line contains: "Kotlin Gradle Plugin [ERROR]"
- Warnings about KGP compatibility are **only informational** (not blocking)

**Evidence:** `evidence/build-log.txt` shows successful build

**Result:** ☐ PASS | ☐ FAIL

---

### Criterion 5: ✅ App is responsive: taps register, navigation works

**Test:** From section 2.4, perform interaction tests.

**PASS if:**
- All 5 taps (Home, Scroll, Product, Back, Nav) complete without lag
- No taps cause the app to freeze or crash
- Transitions happen within 1 second
- No "App Not Responding" (ANR) dialog appears

**Evidence:** All taps from 2.4 completed successfully without visible delays

**Result:** ☐ PASS | ☐ FAIL

---

## IF SOMETHING FAILS

### 4.1 Capture Error Details
If you see an error, **DO NOT force-close the app immediately**. Instead:

```bash
# 1. Take a screenshot of the error:
adb shell screencap -p > evidence/error-screenshot.png

# 2. Pull extended logs:
adb logcat -d > evidence/full-logcat.txt

# 3. Get Gradle build output (from terminal):
# Copy entire `flutter run -v` output to evidence/flutter-run-full.txt
```

### 4.2 Report Error Format
If a criterion fails, report it like:

```
FAILED: Criterion 1 (Null check operator error)
Evidence: evidence/logcat.txt line 42
Error: "[ERROR] Platform Error: Null check operator used on a null value"
Context: Occurred during Firebase initialization, 5 seconds after launch
Action: Check provider initialization order in lib/config/provider_trees.dart
```

### 4.3 Next Steps on Failure
1. Stop `flutter run` (press `q`)
2. Check the fix files:
   - `lib/config/provider_trees.dart` — null-safe provider trees
   - `lib/providers/theme_provider.dart` — `_withDefaults()` factory
   - `lib/providers/product_provider.dart` — `_withDefaults()` factory
3. Review the error logs line-by-line
4. **DO NOT modify code** — report findings back to the loop agent
5. Loop agent will analyze and prepare fixes

---

## SUMMARY TEMPLATE

After completing all tests, fill in:

```
DEVICE VERIFICATION SUMMARY
===========================
Date: [YYYY-MM-DD HH:MM UTC]
Device: [emulator name or device model]
Android API Level: [e.g., 31]
Flutter Version: [run: flutter --version]

EXIT CRITERIA RESULTS:
1. Null check operator error: ☐ PASS | ☐ FAIL
2. Home screen displays: ☐ PASS | ☐ FAIL
3. No platform errors (30s): ☐ PASS | ☐ FAIL
4. Gradle build successful: ☐ PASS | ☐ FAIL
5. App responsive: ☐ PASS | ☐ FAIL

OVERALL: ☐ ALL PASS | ☐ SOME FAILURES

Evidence location: C:\Projects\fufaji-online-business\.loop\flutter-crash-fix\evidence\

Key findings:
[Describe any notable issues or successes]

Ready to report back: [YES/NO]
```

---

## QUICK REFERENCE: COPY-PASTE COMMANDS

**Pre-Test:**
```bash
cd C:\Projects\fufaji-online-business
flutter clean
flutter pub get
cd android && ./gradlew clean && cd ..
flutter doctor -v
```

**Run Test:**
```bash
flutter run -v
```

**Capture Logs (separate terminal):**
```bash
adb logcat > .loop/flutter-crash-fix/evidence/logcat.txt
```

**Capture Screenshot:**
```bash
adb shell screencap -p > .loop/flutter-crash-fix/evidence/home-screen.png
```

---

## GLOSSARY

| Term | Meaning |
|------|---------|
| **KGP** | Kotlin Gradle Plugin — Android build system component |
| **Logcat** | Android device log viewer (via `adb logcat`) |
| **Hot reload** | Flutter feature to restart app without full recompile (press `r`) |
| **Provider** | Dart state management library (used for theme, products, etc.) |
| **Null safety** | Dart feature preventing null reference errors |
| **Exit criteria** | Binary test conditions that must all pass for success |

---

**Created:** 2026-07-06  
**For Loop:** flutter-crash-fix  
**Status:** Ready for user testing
