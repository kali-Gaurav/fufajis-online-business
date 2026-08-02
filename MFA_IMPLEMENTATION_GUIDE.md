# MFA System Implementation Guide

**Status:** Ready to implement
**Estimated Time:** 4-6 days
**Complexity:** Medium-High

---

## Quick Summary

This guide walks through implementing the complete Multi-Factor Authentication (MFA) system where:
- **Employees/Delivery Agents:** Admin issues secret passwords
- **Owners/Admins:** Set their own secret password on first login
- **All non-customers:** Must enter MFA password after Google Sign-In

---

## Files to Create

### 1. Models: `lib/models/mfa_models.dart`

Create data models for MFA:
- `MFASecret` — Stores user's MFA password record
- `MFAAuditLog` — Stores audit trail of MFA events
- `MFASetupData` — Data during setup
- `MFAVerificationAttempt` — Login attempt tracking

**Key fields in MFASecret:**
```dart
- userId, email, role
- passwordHash (PBKDF2)
- status ("active" or "revoked")
- isFirstLogin (true = setup required)
- loginAttempts (for rate limiting)
- createdAt, updatedAt
- createdBy, revokedAt, revokedBy
```

### 2. Services: `lib/services/mfa_password_service.dart`

Core password hashing service:
- `hashPassword(password)` → PBKDF2 hash
- `verifyPassword(password, hash)` → boolean
- `generateRandomPassword()` → 12-char password for admin to issue
- `validatePassword(password)` → Check complexity requirements

**Security details:**
- PBKDF2-HMAC-SHA256
- 10,000 iterations (industry standard)
- 32-byte random salt
- Constant-time comparison to prevent timing attacks

### 3. Services: `lib/services/mfa_service.dart`

Main MFA logic service:
- `verifyMFAPassword()` → Check password on login
- `createMFASecret()` → Admin issues password to employee
- `initializeMFAForFirstLogin()` → Setup for admin/owner
- `completeMFASetup()` → User sets their own password
- `revokeMFAPassword()` → Admin revokes password
- `resetMFAPassword()` → Admin resets password
- `getMFAAuditLog()` → Audit trail

**Rate limiting:**
- Max 3 failed attempts
- 15-minute lockout after failures
- Resets on successful login

### 4. Services: `lib/services/mfa_audit_service.dart`

Audit logging service:
- `logMFAEvent()` → Log every MFA action
- `getAllEvents()` → Get audit trail

**Events logged:**
- password_created
- password_revoked
- password_reset
- login_success
- login_failed (with reason)

### 5. Screens: `lib/screens/mfa/mfa_setup_screen.dart`

First-time setup screen for admin/owner:
- Input for secret password
- Confirm password field
- Password requirements checklist
- Validation (min 8 chars, uppercase, number, special char)
- Setup button

### 6. Screens: `lib/screens/mfa/mfa_verification_screen.dart`

Password entry screen on login:
- Single password input field
- Attempts remaining counter
- Error messages for wrong password/lockout
- Show/hide button
- "Forgot Password? Contact Admin" link
- Verify button

### 7. Admin Screens: `lib/screens/admin/admin_mfa_management_screen.dart`

Admin panel for MFA password management:
- Search/filter employees
- Issue new password
- Revoke password
- Reset password
- View audit log
- Copy to clipboard
- Status indicator (active/revoked)

---

## Firestore Collections

### Collection: `user_mfa_secrets`

Document ID: `{userId}`

```json
{
  "userId": "string",
  "email": "string",
  "role": "UserRole.employee",
  "password_hash": "pbkdf2$sha256$10000$...",
  "status": "active",
  "is_first_login": false,
  "created_at": Timestamp,
  "updated_at": Timestamp,
  "created_by": "admin-user-id",
  "revoked_at": null,
  "revoked_by": null,
  "login_attempts": 0,
  "last_login_at": Timestamp
}
```

### Collection: `user_mfa_audit`

Document ID: auto-generated

```json
{
  "user_id": "string",
  "event_type": "password_created",
  "actor_id": "admin-user-id",
  "status": "success",
  "reason": null,
  "ip_address": "192.168.1.1",
  "device_id": "device-123",
  "timestamp": Timestamp,
  "metadata": {}
}
```

---

## Integration Points

### 1. Modify `auth_provider.dart`

After successful Google Sign-In:
```dart
// After _checkRoleAuthorization() succeeds
if (await mfaService.userRequiresMFA(_currentUser!.role)) {
  // User needs MFA verification
  _isMFARequired = true;
  notifyListeners();
  return true; // Go to MFA screen
}
```

### 2. Modify `login_screen.dart`

After Google Sign-In success:
```dart
if (success) {
  final auth = Provider.of<AuthProvider>(context, listen: false);
  
  if (auth.isMFARequired) {
    final mfaService = MFAService();
    final needsSetup = !await mfaService.isMFASetupComplete(user.uid);
    
    if (needsSetup) {
      context.push('/mfa/setup');
    } else {
      context.push('/mfa/verify');
    }
  } else {
    // No MFA needed, proceed to home
    context.go('/customer/home');
  }
}
```

### 3. Add Routes

In `go_router` configuration:
```dart
GoRoute(
  path: '/mfa',
  builder: (context, state) => const MFAVerificationScreen(),
),
GoRoute(
  path: '/mfa/setup',
  builder: (context, state) => const MFASetupScreen(),
),
GoRoute(
  path: '/admin/mfa',
  builder: (context, state) => const AdminMFAManagementScreen(),
),
```

---

## Implementation Steps

### Phase 1: Core Services (Days 1-2)

1. **Create `mfa_models.dart`**
   - Define MFASecret, MFAAuditLog, and related models
   - Add toMap() and fromMap() for Firestore serialization

2. **Create `mfa_password_service.dart`**
   - Implement PBKDF2 hashing
   - Implement password verification
   - Implement random password generation
   - Implement password validation

3. **Create `mfa_audit_service.dart`**
   - Implement logMFAEvent()
   - Create audit logging to Firestore

### Phase 2: Main Service (Day 2-3)

1. **Create `mfa_service.dart`**
   - Implement verifyMFAPassword()
   - Implement createMFASecret()
   - Implement initializeMFAForFirstLogin()
   - Implement completeMFASetup()
   - Implement admin methods (revoke, reset)
   - Add rate limiting logic

### Phase 3: UI Screens (Days 3-4)

1. **Create `mfa_setup_screen.dart`**
   - Password input with requirements checker
   - Confirmation field
   - Setup button with validation

2. **Create `mfa_verification_screen.dart`**
   - Password input field
   - Attempts counter
   - Error messages
   - Retry logic

3. **Create `admin_mfa_management_screen.dart`**
   - Employee list
   - Issue password
   - Revoke password
   - Reset password
   - Audit log viewer

### Phase 4: Integration (Day 4-5)

1. **Update `auth_provider.dart`**
   - Add MFAService injection
   - Add MFA check after role authorization
   - Route to MFA screens

2. **Update `login_screen.dart`**
   - Route to MFA screens after Google Sign-In
   - Handle MFA setup vs verification

3. **Add routes** to `go_router`

### Phase 5: Testing & Polish (Day 5-6)

1. **Unit tests** for password service
2. **Integration tests** for MFA flow
3. **E2E tests** full login → MFA → home
4. **Security audit** of PBKDF2 implementation
5. **Performance testing** for Firestore queries

---

## Security Checklist

- [ ] PBKDF2 with 10,000 iterations
- [ ] 32-byte random salt per password
- [ ] Constant-time comparison for password verification
- [ ] Rate limiting (3 attempts, 15-min lockout)
- [ ] Audit logging for all events
- [ ] Firestore security rules preventing unauthorized access
- [ ] No plain passwords in logs
- [ ] No passwords in error messages
- [ ] HTTPS only (handled by Firebase)
- [ ] Session timeout after MFA

---

## Testing Plan

### Unit Tests
```dart
test('PBKDF2 hashing produces consistent output', () {
  final password = 'SecureP@ss123';
  final hash1 = MFAPasswordService.hashPassword(password);
  expect(MFAPasswordService.verifyPassword(password, hash1), true);
});

test('Wrong password fails verification', () {
  final password = 'SecureP@ss123';
  final hash = MFAPasswordService.hashPassword(password);
  expect(MFAPasswordService.verifyPassword('WrongPassword', hash), false);
});

test('Rate limiting locks after 3 attempts', () async {
  // Test implementation
});
```

### Integration Tests
```dart
test('Employee can log in with admin-issued password', () async {
  // Setup: admin issues password
  // Test: employee logs in with that password
  // Verify: successful login
});

test('Admin can set own password on first login', () async {
  // Setup: first login
  // Test: shows setup screen, user sets password
  // Verify: next login requires that password
});
```

### E2E Tests
```dart
test('Complete flow: Google Sign-In → MFA Setup → Home', () {
  // Full user journey
});
```

---

## Rollout Plan

1. **Internal Testing:** Full team tests MFA flow
2. **Beta Testing:** Issue passwords to test employees
3. **Admin Training:** Teach admin how to manage passwords
4. **Soft Launch:** Enable for volunteers
5. **Full Launch:** Enable for all non-customers

---

## Future Enhancements

- [ ] Biometric MFA (fingerprint + password)
- [ ] TOTP codes (authenticator app)
- [ ] Password expiration (90 days)
- [ ] Session limits (1 device at a time)
- [ ] IP whitelisting for admin
- [ ] Email notifications on password change
- [ ] SMS 2FA as backup

---

## Helpful Resources

**Cryptography:**
- PBKDF2: https://en.wikipedia.org/wiki/PBKDF2
- Salt generation: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

**Flutter Packages:**
- `crypto` - HMAC-SHA256
- `firebase_auth` - Already in use
- `cloud_firestore` - Already in use

---

## Ready to Start?

1. ✅ Design reviewed → APPROVED
2. ✅ Firestore schema defined → READY
3. ✅ Implementation steps clear → READY
4. ⏳ Code creation → **NEXT STEP**

**Recommendation:** Start with Phase 1 (Services) → Phase 2 (Main Service) → Phase 3 (Screens) → Phase 4 (Integration) → Phase 5 (Testing)

Estimated timeline: **4-6 days of development**
