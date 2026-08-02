# Provider Lazy Loading - Pre-Deployment Audit Checklist

**Status:** ✅ Implementation complete, ⚠️ Verification pending

---

## 1. Provider Recreation on Role Changes

### Risk
If `RoleBasedProviderTree.build()` rebuilds frequently, providers may recreate, losing state.

### Verification Steps

- [ ] Add debug logs to track build() calls
  ```dart
  @override
  Widget build(BuildContext context) {
    debugPrint('[RoleBasedProviderTree] build() called');
    return Consumer<AuthProvider>(...);
  }
  ```

- [ ] Test with Flutter DevTools: Monitor rebuild count
  - Cold start: Should be `build()` called 1-2 times
  - Role change: Should be `build()` called 1 time
  - Navigation: Should NOT rebuild RoleBasedProviderTree

- [ ] Verify MultiProvider is not recreated
  - Check provider state persistence
  - Verify listeners survive role navigation

### Pass/Fail
- ✅ PASS if: RoleBasedProviderTree builds only on role change
- ❌ FAIL if: Builds on every parent rebuild

---

## 2. Provider Disposal & Cleanup

### Risk
When switching roles, old providers not disposed → memory leak, stream leak, socket leak.

### Audit List

Providers with streams/listeners that need proper disposal:

```
Tier 1 (Core): AuthProvider, ThemeProvider
  ❓ Streams/listeners?
  □ Dispose verified

Tier 2 (Customer): CartProvider, ProductProvider, OrderProvider, PaymentProvider, WalletProvider, NotificationProvider
  □ CartProvider - check Firestore listeners
  □ ProductProvider - check product stream subscriptions
  □ OrderProvider - check order change listeners
  □ PaymentProvider - check payment status listeners
  □ WalletProvider - check wallet balance stream
  □ NotificationProvider - check Firebase Messaging stream

Tier 3 (Feature): DeliveryProvider, ChatProvider, LocationProvider
  □ DeliveryProvider - check live tracking stream
  □ ChatProvider - check Firestore document listeners
  □ LocationProvider - check GPS stream (especially critical)

Tier 4 (Owner): AdminProvider, PosProvider, BusinessIntelligenceProvider
  □ AdminProvider - check dashboard streams
  □ PosProvider - check real-time sync
  □ BusinessIntelligenceProvider - check analytics streams

Tier 5 (Agent): AgentProvider, AgentTaskProvider
  □ AgentProvider - check websocket connections
  □ AgentTaskProvider - check task listeners
```

### Verification Steps

- [ ] Code review each provider's `dispose()` method
- [ ] Test customer → owner → customer transition
  - Verify no memory growth
  - Verify no orphaned listeners
- [ ] Monitor Firebase console for active listeners
- [ ] Run memory profiler during role switch

### Pass/Fail
- ✅ PASS if: All streams disposed, memory stable after role switch
- ❌ FAIL if: Memory leak, active listeners remain, streams not closed

---

## 3. Context Access Bugs

### Risk
Screens/services accessing providers that don't exist for their role.

### Audit Steps

Search codebase for all `context.read<>()` and `context.watch<>()` calls:

```bash
grep -r "context\.read<\|context\.watch<" lib/ --include="*.dart"
```

### For each provider access:

- [ ] Verify provider exists for this user's role
- [ ] Add null safety check if cross-role access
- [ ] Add role guard if needed

### Example Dangerous Patterns

```dart
// BAD: Customer user tries to read AdminProvider
context.read<AdminProvider>().getSalesMetrics();
// ❌ CRASH if not owner

// GOOD: Guard with role check
if (context.read<AuthProvider>().getUserRole() == 'owner') {
  context.read<AdminProvider>().getSalesMetrics();
}

// BETTER: Use Provider.of with listen: false + null check
final adminProvider = Provider.of<AdminProvider?>(context, listen: false);
if (adminProvider != null) {
  adminProvider.getSalesMetrics();
}
```

### High-Risk Screens to Audit

- [ ] `screens/admin_dashboard.dart` - should only exist for owner/admin
- [ ] `screens/pos_screen.dart` - should only exist for owner/pos
- [ ] `screens/reports_screen.dart` - should only exist for owner
- [ ] `screens/agent_control_panel.dart` - should only exist for agents
- [ ] `screens/employee_panel.dart` - should only exist for employees

### Services to Audit

- [ ] Any service that calls `context.read<AdminProvider>()`
- [ ] Any service that calls `context.read<AgentProvider>()`
- [ ] Any service that calls `context.read<BusinessIntelligenceProvider>()`

### Pass/Fail
- ✅ PASS if: No cross-role provider access without guards
- ❌ FAIL if: Any unguarded access to role-specific providers

---

## 4. Heavy Provider Initialization

### Risk
Providers with blocking `__init()` still running on main thread during startup.

### Audit List

Check constructor and early initialization:

```
AdminProvider
  □ Constructor does I/O? loadDashboard()?
  □ Fix: Move to lazy-loaded init method

BusinessIntelligenceProvider
  □ Constructor does I/O? generateReports()?
  □ Fix: Move to lazy-loaded init method

AgentProvider
  □ Constructor does I/O? initializeAI()?
  □ Fix: Move to lazy-loaded init method

ChatProvider
  □ Constructor does I/O? loadChatHistory()?
  □ Fix: Move to lazy-loaded init method
```

### Verification

For each provider, verify constructor is lightweight:

```dart
// BAD
BusinessIntelligenceProvider() {
  loadReports();        // ❌ Blocking I/O
  initializeCharts();   // ❌ Blocking I/O
  fetchForecast();      // ❌ Network call
}

// GOOD
BusinessIntelligenceProvider();

// Then in first screen that uses it:
initState() {
  WidgetsBinding.instance.addPostFrameCallback((_) async {
    await Provider.of<BusinessIntelligenceProvider>(context, listen: false)
      .initialize();
  });
}
```

### Pass/Fail
- ✅ PASS if: All constructors lightweight, I/O deferred
- ❌ FAIL if: Any blocking I/O in constructor

---

## 5. getUserRole() Edge Cases

### Risk
Crashes on guest/loading/missing role states.

### Current Implementation

```dart
String? getUserRole() {
  if (_currentUser == null) return null;
  return _currentUser!.role.toString().split('.').last.toLowerCase();
}
```

### Audit Cases

Test all edge cases:

- [ ] Guest user (no auth): `getUserRole()` returns `null`
- [ ] Loading state (auth in progress): `getUserRole()` returns `null`
- [ ] Missing role field: `getUserRole()` doesn't crash
- [ ] Invalid role value: handled gracefully
- [ ] Role change: providers rebuild

### Test Scenarios

```dart
// Scenario 1: Guest
AuthProvider auth = AuthProvider();
assert(auth.getUserRole() == null);

// Scenario 2: Customer
auth._currentUser = UserModel(role: UserRole.customer);
assert(auth.getUserRole() == 'customer');

// Scenario 3: Owner
auth._currentUser = UserModel(role: UserRole.owner);
assert(auth.getUserRole() == 'owner');
```

### Provider Tree Behavior

When `getUserRole()` returns null:

```dart
getRoleBasedProviders(null, prefs)  
// Should return: CORE PROVIDERS ONLY
// Not crash
```

### Pass/Fail
- ✅ PASS if: All edge cases handled, no crashes
- ❌ FAIL if: Any null reference exceptions or crashes

---

## Pre-Deployment Checklist

Before deploying provider lazy loading to production:

### Code Review
- [ ] provider_trees.dart reviewed
- [ ] RoleBasedProviderTree implementation reviewed
- [ ] AuthProvider.getUserRole() reviewed

### Testing
- [ ] Manual test: Cold start as customer
- [ ] Manual test: Cold start as owner
- [ ] Manual test: Role switch (customer → owner)
- [ ] Manual test: Role switch (owner → customer)
- [ ] Unit tests for getUserRole() edge cases
- [ ] Memory profiling during role switch

### Audits (this checklist)
- [ ] 1. Provider recreation verified
- [ ] 2. Provider disposal verified
- [ ] 3. Context access audit complete
- [ ] 4. Heavy initialization audit complete
- [ ] 5. getUserRole() edge cases tested

### Deployment
- [ ] All checks passed
- [ ] Database indexes deployed + verified
- [ ] Provider lazy loading deployed
- [ ] Monitor for crashes in first 24 hours

---

## Rollback Plan

If issues detected:

1. Revert provider_trees.dart
2. Revert main.dart changes
3. Revert auth_provider.dart changes
4. Restore original 27-provider flat tree
5. Monitor for crash resolution

---

## Success Metrics

After deployment:

- [ ] Cold startup: 1.5-2.0s (was 2.0-3.0s)
- [ ] Hot startup: 0.7s (was 1.2s)
- [ ] Memory: -20-30% at startup (was baseline)
- [ ] No crash reports related to provider access
- [ ] No memory leaks after role switch
- [ ] All streams properly disposed

