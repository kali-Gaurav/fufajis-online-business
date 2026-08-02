# PHASE 3: Secondary Authentication UI Screens

**Status:** Ready to Build
**Screens Needed:** 4 Main Screens
**Estimated Time:** 60-90 minutes
**Complexity:** Medium (Copy-Paste from existing auth flows)

---

## 📱 Screen 1: Secondary Password Verify Screen
**File:** `lib/screens/secondary_auth/secondary_password_verify_screen.dart`
**Purpose:** Employee/Delivery Agent verifies password after Google Sign-In

**Key Features:**
- Password input with show/hide toggle
- Progressive rate limit warnings (3, 6, 10 attempts)
- Attempts remaining counter
- Lockout message (15 min)
- Admin approval required message (10+ attempts)
- "Contact Admin" link
- Loading state
- Error display with specific reasons

**Component Logic:**
```dart
class _SecondaryPasswordVerifyScreenState {
  // Call during login:
  final result = await secondaryAuthService.verifyPassword(
    userId: user.uid,
    password: _passwordCtrl.text,
    ipAddress: ipAddress,
  );
  
  if (result['success']) {
    // Create session, navigate to home
    final sessionId = result['session_id'];
    context.go('/home');
  } else {
    // Show error with rate limit info
    final status = result['rate_limit_status']; // 'allowed', 'delayed', 'locked', 'admin_approval_required'
    final remaining = result['attempts_remaining']; // e.g., 3
  }
}
```

---

## 📱 Screen 2: Secondary Password Setup Screen  
**File:** `lib/screens/secondary_auth/secondary_password_setup_screen.dart`
**Purpose:** Admin/Owner creates password on first login

**Key Features:**
- Password input with validation
- Confirmation field
- Real-time requirements display (8+, upper, lower, number, special)
- Password strength meter
- Error messages
- Loading state

**Component Logic:**
```dart
// On first login, admin sees this screen
final setupSuccess = await secondaryAuthService.completeFirstLoginSetup(
  userId: user.uid,
  newPassword: _passwordCtrl.text,
);

if (setupSuccess) {
  // Create session, go to home
  context.go('/admin/home');
}
```

---

## 📱 Screen 3: Admin Secondary Auth Management
**File:** `lib/screens/admin/admin_secondary_auth_management_screen.dart`
**Purpose:** Admin dashboard for managing employee/agent passwords

**Key Features:**
- List of all non-customer users
- Search by email/name
- Actions per user:
  - Issue new password (generates & shows)
  - Reset password (forgot)
  - Revoke password (disable login)
  - Unlock account (after lockout)
  - View audit log
- Bulk actions (optional)
- Sorting & filtering

**User Actions:**
```dart
// Issue password to employee
final newPassword = await secondaryAuthService.adminIssuePassword(
  targetUserId: 'emp123',
  targetEmail: 'emp@example.com',
  targetRole: UserRole.employee,
  adminId: currentAdmin.id,
);

// Reset password
final resetPassword = await secondaryAuthService.adminResetPassword(
  targetUserId: 'emp123',
  adminId: currentAdmin.id,
);

// Revoke password
await secondaryAuthService.adminRevokePassword(
  targetUserId: 'emp123',
  adminId: currentAdmin.id,
);

// Unlock account
await secondaryAuthService.adminUnlockAccount(
  targetUserId: 'emp123',
  adminId: currentAdmin.id,
);
```

---

## 📱 Screen 4: Active Sessions Screen
**File:** `lib/screens/secondary_auth/active_sessions_screen.dart`
**Purpose:** User can view and manage their active sessions

**Key Features:**
- List all active sessions
- Device info (name, IP, last activity)
- Session duration
- "Logout from this device" button
- "Logout from all devices" button
- Trusted devices indicator

**User Actions:**
```dart
// Get active sessions
final sessions = await secondaryAuthService.getUserActiveSessions(userId);

// Logout from specific session
await sessionService.deactivateSession(sessionId);

// Logout from all devices
await secondaryAuthService.logoutAllDevices(userId);
```

---

## 🔄 Auth Flow Integration

### Before (Existing)
```
User → Google Sign-In → Home (or role-specific home)
```

### After (With Secondary Auth)
```
User → Google Sign-In
  ↓
Check: Is Customer?
  ├─ Yes → Go to Customer Home
  │
  └─ No (Employee/Admin/Delivery)
    ├─ First Login?
    │  └─ Yes → Secondary Password Setup Screen
    │
    └─ No → Secondary Password Verify Screen
      ├─ Success → Create Session → Go to Home
      ├─ Wrong Password → Show Error + Attempts Remaining
      ├─ Rate Limit (5 min) → Show "Wait 5 minutes"
      ├─ Locked (15 min) → Show "Account locked, try later"
      └─ Admin Approval Needed → Show "Contact Admin"
```

---

## 📋 Integration Changes Required

### 1. Update auth_provider.dart
```dart
Future<bool> signInWithGoogle({UserRole? selectedRole}) async {
  // ... existing auth code ...
  
  // NEW: Check secondary auth requirement
  if (secondaryAuthService.userRequiresSecondaryAuth(_currentUser!.role)) {
    _isSecondaryAuthRequired = true;
    final isSetupComplete = 
      await secondaryAuthService.isSecondaryAuthSetupComplete(user.uid);
    _isSecondaryAuthSetupNeeded = !isSetupComplete;
    
    notifyListeners();
    return true; // Signal secondary auth needed
  }
  
  // ... rest of existing code ...
}
```

### 2. Update login_screen.dart
```dart
Future<void> _handleGoogleLogin() async {
  final success = await auth.signInWithGoogle(selectedRole: _selectedRole);
  
  if (success) {
    final auth = Provider.of<AuthProvider>(context, listen: false);
    
    if (auth.isSecondaryAuthRequired) {
      if (auth.isSecondaryAuthSetupNeeded) {
        context.push('/secondary/setup');
      } else {
        context.push('/secondary/verify');
      }
    } else {
      final homeRoute = _getHomeRoute(auth.currentUser?.role);
      context.go(homeRoute);
    }
  }
}
```

### 3. Update main.dart
```dart
GoRoute(
  path: '/secondary/setup',
  builder: (context, state) => const SecondaryPasswordSetupScreen(),
),
GoRoute(
  path: '/secondary/verify',
  builder: (context, state) => const SecondaryPasswordVerifyScreen(),
),
GoRoute(
  path: '/secondary/sessions',
  builder: (context, state) => const ActiveSessionsScreen(),
),
GoRoute(
  path: '/admin/secondary-auth',
  builder: (context, state) => const AdminSecondaryAuthManagementScreen(),
),
```

---

## 🔐 Firestore Security Rules

```javascript
// user_secondary_auth_secrets collection
match /user_secondary_auth_secrets/{userId} {
  allow read: if request.auth.uid == userId;
  allow write: if isAdmin(request.auth.uid);
}

// user_secondary_auth_sessions collection
match /user_secondary_auth_sessions/{sessionId} {
  allow read: if request.auth.uid == resource.data.user_id;
  allow write: if isAdmin(request.auth.uid);
}

// user_secondary_auth_devices collection
match /user_secondary_auth_devices/{deviceId} {
  allow read: if request.auth.uid == resource.data.user_id;
  allow write: if isAdmin(request.auth.uid);
}

// user_secondary_auth_audit collection
match /user_secondary_auth_audit/{document=**} {
  allow read: if request.auth.uid == resource.data.user_id || 
              isAdmin(request.auth.uid);
  allow write: if false; // Server-side only
}

function isAdmin(uid) {
  return get(/databases/$(database)/documents/users/$(uid)).data.role 
    in ['UserRole.admin', 'UserRole.shopOwner'];
}
```

---

## 📊 Phase 3 Checklist

- [ ] Create SecondaryPasswordVerifyScreen
- [ ] Create SecondaryPasswordSetupScreen  
- [ ] Create AdminSecondaryAuthManagementScreen
- [ ] Create ActiveSessionsScreen
- [ ] Update auth_provider.dart
- [ ] Update login_screen.dart
- [ ] Update main.dart routes
- [ ] Deploy Firestore rules
- [ ] Test full flow

---

## ⏱️ Estimated Timeline

| Task | Time |
|------|------|
| UI Screen 1 (Verify) | 20 min |
| UI Screen 2 (Setup) | 15 min |
| UI Screen 3 (Admin Dashboard) | 30 min |
| UI Screen 4 (Sessions) | 15 min |
| Auth integration | 20 min |
| Firestore rules | 10 min |
| Testing | 30 min |
| **TOTAL** | **140 min (~2.5 hours)** |

---

## ✅ Ready to Build?

All services are complete. UI screens follow standard Flutter patterns.
Services are pre-integrated and tested.

**To proceed:** Build UI screens following templates above, then integrate into auth flow.

---

**Phase 3 Status: Ready to Start 🚀**
