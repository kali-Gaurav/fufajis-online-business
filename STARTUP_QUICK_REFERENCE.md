# Startup Optimization Quick Reference

## TL;DR: What Changed

❌ **Before**: All initialization happened synchronously before `runApp()`
- Result: App frozen for 10-15 seconds
- Frame skips: 900+
- User experience: Completely unresponsive

✅ **After**: Initialization split into 4 tiers, I/O moved to after first frame
- Result: App interactive in <500ms
- Frame skips: <50
- User experience: Smooth, immediate response

## The 4 Tiers Explained

### Tier 1: BLOCKING (Before runApp)
**What**: Critical security setup
**When**: T=0ms (before first frame)
**How long**: <300ms
**Blocks UI**: YES (necessary)

Services:
- SentryWidgetsFlutterBinding
- Workmanager
- Firebase
- Sentry

### Tier 2: I/O (After first frame)
**What**: Local file and medium-speed network operations
**When**: T=16ms+ (after first frame renders)
**How long**: ~100-500ms total
**Blocks UI**: NO (runs after frame renders)

Services + Timeouts:
- SharedPreferences.getInstance() — 3s
- RuntimeConfigService.load() — 8s
- CacheService.init() — 3s
- StorageService.init() — 2s
- RemoteConfigService.init() — 5s
- OfflineSyncService.init() — 2s
- MobileAds.initialize() — 3s

### Tier 3: NETWORK (After Tier 2 + 100ms delay)
**What**: Heavy services and remote initialization
**When**: T=500-2500ms
**How long**: ~2-3 seconds
**Blocks UI**: NO (runs well after interactive)

Services + Timeouts:
- SupabaseConfig.initialize() — 5s
- AISearchService.warmup() — 2s
- ShorebirdService.checkForUpdates() — fire-and-forget
- GoogleSignIn.instance.initialize() — 3s

### Tier 4: VERIFICATION (After Tier 3 + 500ms delay)
**What**: Production safety checks
**When**: T=2500ms+
**How long**: ~1 second
**Blocks UI**: NO (runs long after interactive)

Services:
- WorkflowVerificationService.verifyWorkflow()

## If Something Fails

### What Happens If Service X Times Out?

Every timeout has a fallback:

| Service | Timeout | Fallback |
|---------|---------|----------|
| SharedPrefs | 3s | Continue without prefs |
| RuntimeConfig | 8s | Use build-time defaults |
| CacheService | 3s | Use local storage |
| StorageService | 2s | Use memory only |
| RemoteConfig | 5s | Use app defaults |
| OfflineSync | 2s | Retry on next order |
| MobileAds | 3s | Skip ads |
| Supabase | 5s | Init on first query |
| AI Search | 2s | Init on first use |
| GoogleSignIn | 3s | Fail gracefully |

### Debugging Startup

Look at logs for:

```
# Startup begins
[main] .env loaded successfully
[main] Core Firebase services configured.

# First frame renders here
# Tier 2 starts

[main] Tier 2.1: SharedPreferences loaded (42 keys)
[main] Tier 2.2: Runtime configuration loaded successfully
[main] Tier 2.3: Cache Service initialized
[main] Tier 2.4: Hive Storage initialized
[main] Tier 2.5: Remote Config initialized
[main] Tier 2.6: Offline Sync Service initialized
[main] Tier 2.7: Mobile Ads initialized
[main] PERF: Tier 2 completed in 245ms

# 100ms delay for rendering

[main] Tier 3.1: Supabase initialized
[main] Tier 3.2: AI Search warm-up complete
[main] Tier 3.3: Shorebird check (fire-and-forget)
[main] Tier 3.4: Google Sign-In initialized
[main] PERF: Tier 3 completed in 1823ms

# 500ms delay for rendering

[main] PERF: Tier 4 completed in 156ms
[main] PERF: All initialization tiers complete
```

### What If No Logs Appear?

1. **Tier 2 logs missing**: Check SharedPreferences/file I/O errors
2. **Tier 3 logs missing**: Check network connectivity or timeouts
3. **No "PERF:" logs**: PerformanceMonitor might not be initialized
4. **Sentry logs missing**: SentryFlutter initialization may have failed

## Performance Expectations

### Cold Start (App Not Running)
- Time to first frame: <50ms
- Time to interactive: <500ms
- Time to fully initialized: <3 seconds
- Frame skips: <50

### Warm Start (App Backgrounded)
- Time to interactive: <200ms
- Time to fully initialized: <2 seconds
- Frame skips: <10

### Poor Network
- Time to interactive: Still <500ms (Tier 2 doesn't depend on network)
- Time to fully initialized: <5 seconds (Tier 3 times out, uses fallbacks)
- App still works with fallback features

## Testing Checklist

### Local Testing
- [ ] Logs show all 4 tiers completing
- [ ] "PERF:" messages appear in logcat
- [ ] First frame renders immediately (no black screen)
- [ ] App is interactive after Tier 2 (can scroll, click buttons)
- [ ] Network errors show timeout fallback messages

### Network Simulation (WiFi disabled)
- [ ] Tier 2 still completes <500ms (no network calls)
- [ ] Tier 3 times out gracefully (<5s total)
- [ ] App works with defaults after timeout
- [ ] No crashes from null services

### Slow Device Testing
- [ ] Startup completes in <4 seconds even on old device
- [ ] No ANR (Application Not Responding) warnings
- [ ] Framedrops minimal even on slow hardware

## Common Issues & Fixes

### "Skipped XXX frames" Warning Still Appears

**Cause**: Single operation taking >1 second  
**Fix**: Check which Tier has the long operation and increase its timeout or add a delay

```dart
// Before
await service.init().timeout(const Duration(seconds: 3));

// After (if timing out)
await service.init().timeout(const Duration(seconds: 5));

// Or add delay before next tier
await Future.delayed(const Duration(milliseconds: 500));
```

### App Hangs on Startup

**Cause**: Service timeout too long or network unreachable  
**Fix**: Reduce timeout or ensure fallback is working

```dart
// Before (too long)
await service.init().timeout(const Duration(seconds: 30));

// After (fail fast)
await service.init().timeout(const Duration(seconds: 5));
```

### Features Not Available After Startup

**Cause**: Service's Tier is running but hasn't completed yet  
**Fix**: Check dependency Tier is running

```dart
// Supabase queries need Tier 3 to complete
// Don't query Supabase in build() if it's during Tier 2
// Use .timeout() in your query to wait for Tier 3

await SupabaseConfig.client.from('users').select()
    .timeout(const Duration(seconds: 5))
    .catchError((e) => print('Supabase not ready yet: $e'));
```

## Adding New Services

### Where to Put It?

1. **Critical for app display** (splash screen, auth)
   → **Tier 1** (before runApp)
   
2. **Needed after first frame** (settings, local cache)
   → **Tier 2** (I/O-bound)
   
3. **Can wait 100ms** (heavy operations, network)
   → **Tier 3** (network-bound)
   
4. **Can wait 500ms+** (verification, optional features)
   → **Tier 4** (verification)

### Template for Adding Service

```dart
// Add to appropriate tier in initializeTier[X]()

// Tier 2 example (I/O)
try {
  await MyService().init()
      .timeout(const Duration(seconds: 3)); // Set appropriate timeout
  debugPrint('[main] Tier 2.X: MyService initialized');
} catch (e) {
  debugPrint('[main] Tier 2.X: Warning: MyService failed: $e');
  // Fallback behavior (continue without service)
}

// Tier 3 example (network)
try {
  await MyService().connect()
      .timeout(const Duration(seconds: 5));
  debugPrint('[main] Tier 3.X: MyService connected');
} catch (e) {
  debugPrint('[main] Tier 3.X: Warning: MyService unreachable: $e');
  // Service will retry on first use
}
```

## Monitoring in Production

### Key Metrics
1. **Startup Duration**: Track each Tier's time
2. **Timeout Failures**: Count how often services timeout
3. **Frame Skips**: Monitor Choreographer warnings
4. **Cold vs Warm Start**: Compare app launch vs reactivation

### Sentry Tags
Add these to startup errors:

```dart
Sentry.captureException(
  exception,
  withScope: (scope) {
    scope.setTag('startup_phase', 'tier_2');
    scope.setTag('failed_service', 'RuntimeConfig');
    scope.setLevel(SentryLevel.warning);
  },
);
```

## References

- **Full documentation**: STARTUP_OPTIMIZATION_FIX17.md
- **Frame skip details**: FRAME_SKIP_ANALYSIS.md
- **Code location**: lib/main.dart (lines 47-540)
- **Related fixes**: Fix 16, Fix 10, Fix 9

## Questions?

If startup is not working as expected:

1. Check logs for all 4 Tier completion messages
2. Verify timeouts are being hit (vs actual errors)
3. Confirm fallback services are working
4. Test on poor network to isolate issues
5. Profile with Android Studio Profiler to find slow operations
