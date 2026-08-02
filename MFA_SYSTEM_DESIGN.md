# Multi-Factor Authentication (MFA) System Design

**Status:** Design Phase (Ready for Implementation)
**Date:** 2026-07-06
**Scope:** MFA for non-customer roles (Employee, Delivery Agent, Admin, Owner)

---

## 1. Overview

### What is This MFA System?

After successful Google/Apple Sign-In, non-customer users must enter a **secret password** to complete login.

```
Google Sign-In ✅ → MFA Password Required → Enter Secret → Login Complete ✅
```

### Who Needs It?

| Role | Needs MFA? | Password Setup |
|------|-----------|----------------|
| CUSTOMER | ❌ No | N/A |
| EMPLOYEE | ✅ Yes | Admin issues it |
| DELIVERY_AGENT | ✅ Yes | Admin issues it |
| SHOP_OWNER | ✅ Yes | User sets on first login |
| ADMIN | ✅ Yes | User sets on first login |

---

## 2. Database Schema

### Firestore Collection: `user_mfa_secrets`

Stores secret passwords for MFA.

```
Collection: user_mfa_secrets
├── Document ID: {userId}
│   ├── email: string (user's email)
│   ├── role: string (UserRole enum)
│   ├── password_hash: string (PBKDF2 hashed)
│   ├── status: string ("active" | "revoked")
│   ├── is_first_login: boolean (true = setup required)
│   ├── created_at: timestamp
│   ├── updated_at: timestamp
│   ├── created_by: string (userId of admin who issued it)
│   ├── revoked_at: timestamp (null if not revoked)
│   ├── revoked_by: string (userId of admin who revoked)
│   ├── login_attempts: number (for rate limiting)
│   └── last_login_at: timestamp

Example Document:
{
  "email": "john@example.com",
  "role": "UserRole.employee",
  "password_hash": "pbkdf2$sha256$10000$...",
  "status": "active",
  "is_first_login": false,
  "created_at": 2026-07-06T10:00:00Z,
  "updated_at": 2026-07-06T10:05:00Z,
  "created_by": "admin-user-123",
  "revoked_at": null,
  "revoked_by": null,
  "login_attempts": 0,
  "last_login_at": 2026-07-06T15:30:00Z
}
```

### Firestore Collection: `user_mfa_audit`

Audit trail of MFA activities (password creation, revocation, failed attempts).

```
Collection: user_mfa_audit
├── Document ID: auto-generated
│   ├── user_id: string
│   ├── event_type: string ("password_created" | "password_revoked" | "password_reset" | "login_attempt" | "login_failed")
│   ├── actor_id: string (who performed the action)
│   ├── status: string ("success" | "failed")
│   ├── reason: string (for failures: "invalid_password" | "password_revoked" | "rate_limit")
│   ├── ip_address: string (if available)
│   ├── device_id: string
│   ├── timestamp: timestamp
│   └── metadata: map (additional context)
```

---

## 3. Authentication Flow

### Flow 1: Employee First Login (Admin Issues Password)

```
┌─────────────────────────────────────────────────────────────────┐
│ EMPLOYEE FIRST LOGIN (Admin already issued password)             │
└─────────────────────────────────────────────────────────────────┘

Employee selects EMPLOYEE role
    ↓
Completes Google Sign-In ✅
    ↓
Auth check: role matches pre_authorized_users ✅
    ↓
Check: Does user_mfa_secrets/{userId} exist?
    ├─ YES → Needs MFA verification
    │   ├─ is_first_login = true?
    │   │   ├─ YES → Show MFASetupScreen (shouldn't happen for employee)
    │   │   └─ NO → Show MFAVerificationScreen
    │   ├─ status = "active"?
    │   │   ├─ YES → Allow password entry
    │   │   └─ NO → DENY "Password revoked by admin"
    │   └─ User enters password
    │       ├─ Matches hash? ✅ → Complete login
    │       └─ Wrong? ❌ → Show error, allow retry (max 3)
    │
    └─ NO → Should not happen (admin didn't issue password)
        → DENY "Admin must issue password first"
```

### Flow 2: Admin/Owner First Login (User Sets Password)

```
┌─────────────────────────────────────────────────────────────────┐
│ ADMIN/OWNER FIRST LOGIN (User creates their own password)       │
└─────────────────────────────────────────────────────────────────┘

User selects ADMIN/OWNER role
    ↓
Completes Google Sign-In ✅
    ↓
Auth check: role matches pre_authorized_users ✅
    ↓
Check: Does user_mfa_secrets/{userId} exist?
    ├─ NO (first login)
    │   → Create MFA record with is_first_login = true
    │   → Show MFASetupScreen
    │       ├─ User enters secret password (min 8 chars)
    │       ├─ User confirms password
    │       ├─ System hashes password (PBKDF2)
    │       ├─ Update: is_first_login = false, status = "active"
    │       └─ Complete login ✅
    │
    └─ YES (already has password from past)
        └─ Show MFAVerificationScreen
            ├─ User enters password
            ├─ Matches hash? ✅ → Complete login
            └─ Wrong? ❌ → Show error, allow retry (max 3)
```

### Flow 3: Subsequent Login (Any Non-Customer)

```
┌─────────────────────────────────────────────────────────────────┐
│ SUBSEQUENT LOGIN (Has password already)                         │
└─────────────────────────────────────────────────────────────────┘

User signs in with Google ✅
    ↓
Check user_mfa_secrets/{userId}
    ├─ status = "active" ✅ → Show MFAVerificationScreen
    ├─ status = "revoked" ❌ → DENY "Contact admin to reset password"
    └─ doesn't exist ❌ → DENY (shouldn't happen)
    
User enters password
    ├─ Correct ✅
    │   ├─ Reset login_attempts to 0
    │   ├─ Update last_login_at
    │   ├─ Log: "login_success"
    │   └─ Complete login ✅
    │
    └─ Wrong ❌
        ├─ Increment login_attempts
        ├─ Check: login_attempts >= 3?
        │   ├─ YES → Lock account temporarily (15 min)
        │   │        Log: "login_failed" reason: "rate_limit"
        │   │        Show: "Too many attempts. Try in 15 minutes."
        │   └─ NO → Allow retry
        └─ Log: "login_failed" reason: "invalid_password"
```

---

## 4. Admin Management Panel

### Screen: MFA Password Management

Admin can:

1. **Issue New Password to Employee**
   ```
   Select employee → Generate random password (12 chars)
   → Show password to admin → Copy/Send to employee
   → Set is_first_login = false, status = "active"
   → Log: "password_created" by admin
   ```

2. **Revoke Password**
   ```
   Select employee → Click "Revoke Password"
   → Confirmation dialog
   → Set status = "revoked", revoked_at = now, revoked_by = admin_id
   → Employee cannot log in (shown: "Contact admin")
   → Log: "password_revoked"
   ```

3. **Reset Password (Employee Forgot)**
   ```
   Select employee → Click "Reset Password"
   → Generate new random password
   → Show to admin → Send to employee
   → Employee uses new password on next login
   → Log: "password_reset"
   ```

4. **View Audit Log**
   ```
   See all password events for this user:
   - When created/revoked/reset
   - By which admin
   - Login attempts
   - Failed attempts
   - Last successful login
   ```

### Admin Panel UI

```
MFA Password Management
├── Search Employee: [john@example.com ▼]
├── Status: ACTIVE ✅
├── Created: 2026-07-06 10:00 AM (by: admin@store.in)
├── Last Login: 2026-07-06 3:45 PM
├── Failed Attempts: 0
│
├── Actions:
│   ├─ [Generate New Password] → Shows: ABC123XYZ456
│   ├─ [Copy to Clipboard]
│   ├─ [Revoke Password] → Sets status to "revoked"
│   ├─ [Reset Password] → Generates new, sets is_first_login=false
│   └─ [View Audit Log] → Shows timeline of all events
│
└── Audit Log:
    ├─ 2026-07-06 10:00 AM | Password Created | By: admin@store.in
    ├─ 2026-07-06 10:15 AM | Login Success | Device: Samsung
    ├─ 2026-07-06 10:20 AM | Login Failed | Reason: invalid_password (1/3)
    ├─ 2026-07-06 10:25 AM | Login Success | Device: Samsung
    └─ 2026-07-06 03:45 PM | Login Success | Device: Samsung
```

---

## 5. UI Screens

### Screen 1: MFASetupScreen (First Login for Admin/Owner)

```
┌────────────────────────────────────────────────────────┐
│                 Create Your Secret Password              │
├────────────────────────────────────────────────────────┤
│                                                         │
│  This password protects your admin account.            │
│                                                         │
│  Enter Secret Password:                                │
│  [████████████████] (8+ characters)                    │
│                                                         │
│  Confirm Password:                                      │
│  [████████████████]                                    │
│                                                         │
│  Password Requirements:                                 │
│  ✓ At least 8 characters                              │
│  ○ Must include uppercase letter                       │
│  ○ Must include number                                 │
│  ○ Must include special character                      │
│                                                         │
│  [Cancel]                  [Setup Password] (disabled) │
└────────────────────────────────────────────────────────┘
```

### Screen 2: MFAVerificationScreen (Enter Existing Password)

```
┌────────────────────────────────────────────────────────┐
│              Verify Your Account                        │
├────────────────────────────────────────────────────────┤
│                                                         │
│  One more step to complete your login                 │
│                                                         │
│  Enter Secret Password:                                │
│  [████████████████]                                    │
│                                                         │
│  [Show]  [Forgot Password? Contact Admin]              │
│                                                         │
│  Attempts remaining: 3                                  │
│                                                         │
│  [Cancel]                        [Verify] (disabled)   │
│                                                         │
│  (Shows error if wrong:)                               │
│  ✗ Incorrect password (2 attempts remaining)           │
│                                                         │
└────────────────────────────────────────────────────────┘
```

### Screen 3: Admin MFA Management Panel

```
┌────────────────────────────────────────────────────────┐
│          MFA Password Management (Admin)                │
├────────────────────────────────────────────────────────┤
│                                                         │
│  Search/Filter: [john@example.com ▼] [Search]         │
│                                                         │
│  ┌─ User Passwords ───────────────────────────────────┐│
│  │ john@example.com (EMPLOYEE)                       ││
│  │ Status: ✅ ACTIVE | Created: 2026-07-06 10:00 AM ││
│  │ Last Login: Today 3:45 PM                         ││
│  │ [Generate New]  [Revoke]  [View Audit]           ││
│  │                                                   ││
│  │ sarah@example.com (DELIVERY_AGENT)               ││
│  │ Status: ❌ REVOKED | Revoked: 2026-07-05 5:00 PM ││
│  │ [Generate New]  [View Audit]                     ││
│  │                                                   ││
│  │ ravi@example.com (EMPLOYEE)                      ││
│  │ Status: ✅ ACTIVE | Created: 2026-07-04 2:00 PM ││
│  │ Last Login: 3 days ago                           ││
│  │ [Generate New]  [Revoke]  [View Audit]           ││
│  │                                                   ││
│  └─────────────────────────────────────────────────────┘│
│                                                         │
└────────────────────────────────────────────────────────┘
```

---

## 6. Security Considerations

### Password Storage
- ✅ **PBKDF2 with SHA-256**
- ✅ 10,000 iterations
- ✅ Random 32-byte salt
- ❌ **NOT** plain text
- ❌ **NOT** MD5 or SHA-1

### Password Generation (Admin Issues)
- ✅ Random 12-character strings
- ✅ Contains mix of: uppercase, lowercase, numbers, special chars
- ✅ Shown to admin once, copy to clipboard
- ✅ Logged in audit trail

### Rate Limiting
- Max 3 failed attempts per 15 minutes
- Temporary lockout after 3 failures
- Reset attempts after successful login
- Log all failed attempts

### Audit Trail
- Every password action logged
- Who created/revoked/reset
- When
- Successful and failed logins
- Device information
- IP address (if available)

---

## 7. Implementation Files Needed

### 1. New Dart Files

```
lib/
├── services/
│   ├── mfa_service.dart ← Core MFA logic
│   ├── mfa_password_service.dart ← Password hashing/verification
│   └── mfa_audit_service.dart ← Audit logging
│
├── screens/
│   ├── mfa/
│   │   ├── mfa_setup_screen.dart ← First-time setup for admin
│   │   ├── mfa_verification_screen.dart ← Enter password
│   │   └── mfa_password_requirement_validator.dart ← Validation
│   │
│   └── admin/
│       └── admin_mfa_management_screen.dart ← Admin panel
│
└── models/
    └── mfa_models.dart ← MFASecret, MFAAuditLog models
```

### 2. Changes to Existing Files

```
lib/providers/auth_provider.dart
  ├─ Add MFAService injection
  ├─ Modify signInWithGoogle() to check MFA requirement
  ├─ Add method: _requiresMFA(role) → bool
  ├─ Add method: _navigateToMFAIfRequired()
  └─ Modify login flow routing

lib/screens/login_screen.dart
  └─ Route to MFA screens after successful Google Sign-In
```

---

## 8. Implementation Sequence

### Phase 1: Core Services (1-2 days)
1. Create `mfa_password_service.dart` (PBKDF2 hashing)
2. Create `mfa_service.dart` (core MFA logic)
3. Create `mfa_audit_service.dart` (audit logging)
4. Create `mfa_models.dart` (data models)

### Phase 2: MFA Screens (1-2 days)
1. Create `MFASetupScreen` (first-time setup)
2. Create `MFAVerificationScreen` (password entry)
3. Implement validation logic
4. Add error handling

### Phase 3: Admin Panel (1-2 days)
1. Create `AdminMFAManagementScreen`
2. Implement password generation
3. Implement revoke/reset functionality
4. Implement audit log view

### Phase 4: Integration (1 day)
1. Modify `auth_provider.dart` to use MFA
2. Route to MFA screens after Google Sign-In
3. Integration tests
4. End-to-end testing

---

## 9. Firestore Security Rules

```javascript
// user_mfa_secrets collection
match /user_mfa_secrets/{userId} {
  // Users can read their own MFA record
  allow read: if request.auth.uid == userId;
  
  // Only admins can write MFA records
  allow write: if get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in [
    'UserRole.admin',
    'UserRole.shopOwner'
  ];
  
  // But users can update their own password on first login
  allow update: if request.auth.uid == userId && 
                   resource.data.is_first_login == true &&
                   request.resource.data.password_hash != null;
}

// user_mfa_audit collection
match /user_mfa_audit/{document=**} {
  // Users can read their own audit logs
  allow read: if request.auth.uid == resource.data.user_id ||
                 isAdmin(request.auth.uid);
  
  // System only (through backend) can write
  allow write: if false; // Only backend writes via edge functions
}
```

---

## 10. Testing Checklist

### Unit Tests
- [ ] PBKDF2 hashing works correctly
- [ ] Password verification works
- [ ] Invalid passwords rejected
- [ ] Rate limiting after 3 failures
- [ ] Audit log entries created

### Integration Tests
- [ ] Admin can issue password to employee
- [ ] Employee logs in with issued password
- [ ] Wrong password shows error
- [ ] Admin can revoke password
- [ ] Revoked password blocks login
- [ ] Owner can set own password on first login

### E2E Tests
- [ ] Full Google Sign-In → MFA setup → Login flow (owner)
- [ ] Full Google Sign-In → MFA verify → Login flow (employee with issued password)
- [ ] Admin password management for 5 employees
- [ ] Audit trail shows all events

---

## 11. Future Enhancements

- [ ] Biometric MFA (fingerprint/face + password)
- [ ] TOTP codes (authenticator app)
- [ ] Password expiration (reset every 90 days)
- [ ] Session management (limit to 1 device at a time)
- [ ] IP whitelisting for admin accounts
- [ ] Email notifications on password change

---

**Status:** Design complete, ready for implementation ✅
**Estimated dev time:** 4-6 days
**Complexity:** Medium-High
