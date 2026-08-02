# Crash Debugging Guide

## How to Debug the Remaining Issues

### 1. Null Check Operator Error

**Symptoms:**
```
[ERROR] Platform Error: Null check operator used on a null value
```

**Debugging Steps:**

**Step 1: Get the Full Stack Trace**
```bash
flutter run --profile
# Or if running on emulator
adb logcat | grep -A 20 "Platform Error"
```

**Step 2: Look for Stack Trace in Logcat**
The Android studio Logcat will show:
```
I/flutter (10253): [main] Tier 2.1: SharedPreferences loaded (5 keys)
... (more logs)
I/flutter (10253): [ERROR] Platform Error: Null check operator used on a null value
I/flutter (10253): #0   SomeClass.someMethod (package:fufaji/path/to/file.dart:123)
I/flutter (10253): #1   AnotherClass.anotherMethod (...)
```

**Step 3: Find the Line**
Find the line number in the stack trace and look at your code. Common causes:

```dart
// ❌ BAD - Using ! without null-check
final value = nullableObject!.property;  // Crashes if nullableObject is null

// ✅ GOOD - Safe navigation
final value = nullableObject?.property;  // Returns null safely

// ✅ GOOD - Explicit null-check
if (nullableObject != null) {
  final value = nullableObject.property;
}
```

**Step 4: Add Defensive Coding**
```dart
// Around the error location, add checks like:
try {
  // Suspected code
  final cartProvider = context.read<CartProvider>();
  cartProvider.loadCartAsync();
} catch (e, stack) {
  LoggingService().error('Failed to load cart: $e', e, stack);
  // Gracefully degrade - cart will load on demand
}
```

---

### 2. Supabase Not Initialized

**Symptoms:**
```
[Supabase] Warning: URL or Anon Key is empty. Skipping initialization.
```

**Quick Fix - Set Environment Variables:**

**Option A: Using .env File (Development)**
1. Create/edit `.env` in your Flutter project root:
```env
SUPABASE_URL=https://yourproject.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

2. Ensure `.env` is loaded in `main()`:
```dart
void main() async {
  if (kDebugMode) {
    try {
      await dotenv.load(fileName: ".env");  // ✅ This loads it
    } catch (e) {
      debugPrint('[main] Info: .env not loaded');
    }
  }
  // ... rest of initialization
}
```

3. Rebuild and run:
```bash
flutter clean
flutter pub get
flutter run
```

**Option B: Build-time Flags**
```bash
flutter run \
  --dart-define=SUPABASE_URL=https://yourproject.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=eyJ...
```

**Option C: Remote Config (Production)**
The app fetches config from `https://yourserver.com/config/app-config`:
```json
{
  "data": {
    "supabase": {
      "url": "https://yourproject.supabase.co",
      "anonKey": "eyJ..."
    }
  }
}
```

**Verification:**
After setting env vars, you should see in logs:
```
[RuntimeConfig] Supabase Config: url=true, key=true
[Supabase] Initialized successfully at https://yourproject.supabase.co
```

---

### 3. Frame Skipping

**Symptoms:**
```
I/Choreographer(10253): Skipped 51-164 frames! The application may be doing too much work on its main thread.
```

**Current Status:** Already partially fixed with tier-based initialization.

**Further Debugging:**

**Check Tier Timings:**
Look at logs like:
```
[main] PERF: Tier 2 completed in 2852ms
[main] PERF: Tier 3 completed in 513ms
[main] PERF: Tier 4 completed in 7ms
```

If any tier takes >3000ms, that's the culprit.

**Identify the Slow Operation:**
Each tier has individual timeout guards. Look for:
```
[main] Tier 2.1: SharedPreferences loaded
[main] Tier 2.2: Runtime configuration loaded successfully
[main] Tier 2.3: Cache Service initialized
...
```

If a tier shows a warning instead of success, that operation timed out.

**Solution:**
1. **Increase timeout** if network is slow:
```dart
await RuntimeConfigService.instance.load()
    .timeout(const Duration(seconds: 15));  // Increase from 9
```

2. **Check device storage** - SharedPrefs might be slow:
```bash
adb shell
getprop ro.product.board  # Check device type
```

3. **Profile the slow tier:**
```dart
final start = DateTime.now();
await _slowOperation();
final duration = DateTime.now().difference(start);
debugPrint('Slow op took ${duration.inMilliseconds}ms');
```

---

### 4. Firebase Event Parameter Naming

**Symptoms:**
```
E/FA(10253): Name starts with reserved prefix. Type, name: event param, firebase_initialized
```

**Solution:**

Find where this is logged:
```bash
grep -r "firebase_initialized" --include="*.dart" lib/
```

Results will show:
- `lib/services/workflow_verification_service.dart` - Line 35

**Fix:**
```dart
// ❌ BEFORE
results['firebase_initialized'] = Firebase.apps.isNotEmpty;

// ✅ AFTER - Internal name can stay, but rename when logging
final firebaseReady = Firebase.apps.isNotEmpty;
results['firebase_initialized'] = firebaseReady;  // Keep internal
results['firebase_ready'] = firebaseReady;  // Safe for logging
```

---

## Production Debugging Workflow

### 1. **Capture Crash Report**
In Firebase Console → Crash Reporting:
- Note the exact error message
- Check the stack trace
- Note the app version and device model

### 2. **Reproduce Locally**
```bash
# If you have crash details from a specific version
flutter run --release  # Test release build
# Or specific version
git checkout v1.2.3
flutter run --release
```

### 3. **Enable Verbose Logging**
```dart
// In main.dart before runApp()
if (const bool.fromEnvironment('VERBOSE_DEBUG') == true) {
  LoggingService().setLevel(AppLogSeverity.debug);
}
```

Run with:
```bash
flutter run --dart-define=VERBOSE_DEBUG=true
```

### 4. **Use Sentry for Better Traces**
Sentry captures better stack traces than Firebase. Check in Sentry console if configured.

---

## Common Patterns to Check

### Pattern 1: Provider Not Found
```dart
// ❌ WRONG - Trying to access provider before it's in tree
WidgetsBinding.instance.addPostFrameCallback((_) {
  final provider = context.read<MyProvider>();  // May not exist yet
});

// ✅ RIGHT - Access in build or after ensuring provider exists
@override
Widget build(BuildContext context) {
  return Consumer<MyProvider>(
    builder: (context, provider, _) {
      // Now safe to use provider
    },
  );
}
```

### Pattern 2: Async Initialization
```dart
// ❌ WRONG - Not awaiting
WidgetsBinding.instance.addPostFrameCallback((_) async {
  asyncWork();  // Not awaited, may not complete
});

// ✅ RIGHT - Properly await
WidgetsBinding.instance.addPostFrameCallback((_) {
  unawaited(asyncWork());  // Intentionally unawaited
  // OR
  Future.microtask(() async {
    await asyncWork();  // Properly await
  });
});
```

### Pattern 3: Null Safety
```dart
// ❌ WRONG
final value = map['key']!.someProperty;  // Crashes if key doesn't exist

// ✅ RIGHT
final value = map['key']?.someProperty;  // Safe null propagation
```

---

## Continuous Monitoring

### 1. **Set Up Alerts**
In Firebase Console:
- Crashes → Configure → Enable alerts for new crash types
- Set threshold (e.g., alert if >10 crashes in 1 hour)

### 2. **Monitor Startup Time**
In Firebase Performance Monitoring:
- Create custom metric for "app_startup_time"
- Track tier timings separately
- Alert if startup >5 seconds

### 3. **Weekly Audit**
Every Monday:
```bash
# Check crash trends
curl https://console.firebase.google.com/...
# Review slow operations
# Check error logs
```

---

## Quick Reference: Debug Commands

```bash
# View live logs
adb logcat -s "flutter"

# Filter for errors only
adb logcat -s "flutter" | grep ERROR

# Save logs to file
adb logcat -s "flutter" > app_logs.txt

# Show app startup time
adb logcat | grep "PERF:"

# Check if app crashed
adb logcat | grep "FATAL EXCEPTION"

# View warnings only
adb logcat | grep "WARNING"

# Clear logs before test run
adb logcat -c
flutter run
adb logcat -s "flutter" > test_run.txt
```

---

## Getting Help

If you're still seeing crashes:

1. **Post the complete stack trace** (not just the error line)
2. **Include device info:**
   - Android version
   - Device model
   - App version
   - Steps to reproduce
3. **Include logs:** Share the full logcat output around the error
4. **Try on different device:** Crash might be device-specific

---

**Last Updated:** 2026-07-06  
**Related:** `/FIXES_2026_07_06.md`
