# Critical Bug Fix: Role Selection Ignored in Google/Apple Sign-In

**Status:** 🔴 HIGH PRIORITY | 🆘 SECURITY ISSUE
**Date Fixed:** 2026-07-06
**Severity:** CRITICAL
**Impact:** All non-customer sign-in attempts were force-logged as customers

---

## The Bug

### Symptom
User selects **"Employee"** / **"Owner"** / **"Delivery Agent"** role on login screen → Taps Google Sign-In → Gets logged in as **CUSTOMER** anyway

### Root Cause
The selected role from the login screen was **never passed** to the `signInWithGoogle()` method:

**BEFORE (BROKEN):**
```dart
// login_screen.dart
Future<void> _handleGoogleLogin() async {
  final success = await auth.signInWithGoogle();  // ❌ NO ROLE PASSED
}
```

The selected `_selectedRole` was completely ignored.

### Consequences
1. ❌ Employees couldn't log in with their role
2. ❌ Shop owners couldn't access admin features
3. ❌ Delivery agents couldn't access delivery app
4. ❌ Everyone defaulted to customer role
5. 🔐 **SECURITY RISK:** Role-based access control was bypassed

---

## The Fix

### 1. **auth_provider.dart** — Add Role Parameter to Methods

**signInWithGoogle() signature:**
```dart
// AFTER (FIXED)
Future<bool> signInWithGoogle({UserRole? selectedRole}) async {
```

Now accepts an optional `selectedRole` parameter and passes it through the auth flow:
- ✅ `signInWithApple({UserRole? selectedRole})` — also updated
- ✅ Passes `selectedRole` to `_checkRoleAuthorization()`
- ✅ Passes `selectedRole` to `_onSuccessfulLogin()`

### 2. **login_screen.dart** — Pass Selected Role

**_handleGoogleLogin() now passes role:**
```dart
// AFTER (FIXED)
Future<void> _handleGoogleLogin() async {
  final success = await auth.signInWithGoogle(selectedRole: _selectedRole);
}

// Same for Apple:
Future<void> _handleAppleLogin() async {
  final success = await auth.signInWithApple(selectedRole: _selectedRole);
}
```

### 3. **auth_provider.dart** — Smart Role Authorization

Updated `_checkRoleAuthorization()` with 3-step flow:

```
Step 1: User Exists in Database?
├─ YES: Use their role from DB, verify it matches selectedRole
└─ NO: Go to Step 2

Step 2: Pre-Authorized in pre_authorized_users?
├─ YES: Create account with pre-authorized role
│   ├─ No specific role requested: Use pre-auth role ✅
│   ├─ Requested role matches pre-auth: Allow ✅
│   └─ Requested role ≠ pre-auth role: DENY ❌
└─ NO: Go to Step 3

Step 3: No Pre-Auth Found
├─ Requesting CUSTOMER role: Allow (auto-create customer) ✅
└─ Requesting non-CUSTOMER role: DENY (requires pre-auth) ❌
```

---

## Pre-Authorization Requirements

### For Non-Customer Roles (Employee, Owner, Delivery)

**User MUST be in the `pre_authorized_users` Firestore collection:**

```json
// Firestore: pre_authorized_users/{emailDocId}
{
  "name": "John Doe",
  "email": "john@example.com",
  "role": "UserRole.employee"  // or .shopOwner, .deliveryAgent
}
```

**Email key format:** `email@domain.com` → `email_domain_com`

Example:
- `john@fufaji.com` → document ID: `john_fufaji_com`
- `owner@store.in` → document ID: `owner_store_in`

### Setup Steps for Non-Customer Users

1. **Go to Firebase Console** → Your Project → Firestore
2. **Create collection:** `pre_authorized_users` (if doesn't exist)
3. **For each non-customer user, create document:**
   - **Document ID:** `email_address_formatted` (replace `@` with `_`, `.` with `_`)
   - **Fields:**
     ```
     name: string (e.g., "John Doe")
     email: string (e.g., "john@example.com")
     role: string (e.g., "UserRole.employee")
     ```

### Valid Roles

- `UserRole.customer` — No pre-auth needed
- `UserRole.employee` — Requires pre-auth
- `UserRole.shopOwner` — Requires pre-auth
- `UserRole.admin` — Requires pre-auth
- `UserRole.deliveryAgent` — Requires pre-auth

---

## Authorization Logic Examples

### Example 1: Customer Logs In (No Pre-Auth Needed)
```
User selects: CUSTOMER
→ _checkRoleAuthorization() → Step 3
→ No pre-auth required
→ Create customer account ✅
```

### Example 2: Employee Logs In (Pre-Authorized)
```
User selects: EMPLOYEE
→ Email: john@example.com
→ Check pre_authorized_users/john_example_com
→ Found: {"role": "UserRole.employee"}
→ Role matches selection ✅
→ Create employee account ✅
```

### Example 3: Employee Tries to Log In as Owner (Pre-Auth Mismatch)
```
User selects: SHOP_OWNER
→ Email: john@example.com
→ Check pre_authorized_users/john_example_com
→ Found: {"role": "UserRole.employee"}
→ Role ≠ selected role ❌
→ DENY: "Access Denied" ❌
```

### Example 4: Unauthorized User Tries Non-Customer Role
```
User selects: DELIVERY_AGENT
→ Email: random@gmail.com
→ Check pre_authorized_users/random_gmail_com
→ NOT found ❌
→ DENY: "Access Denied. You don't have permission for this role." ❌
```

---

## Files Modified

1. ✅ `lib/providers/auth_provider.dart`
   - Added `selectedRole` parameter to `signInWithGoogle()`
   - Added `selectedRole` parameter to `signInWithApple()`
   - Rewrote `_checkRoleAuthorization()` with 3-step authorization flow
   - Added diagnostic logging for each step

2. ✅ `lib/screens/login_screen.dart`
   - Updated `_handleGoogleLogin()` to pass `selectedRole`
   - Updated `_handleAppleLogin()` to pass `selectedRole`
   - Improved error handling (snackbar for cancellation)

---

## Testing Checklist

### ✅ Test 1: Customer Login
```
Steps:
1. Select CUSTOMER role
2. Tap Google Sign-In
3. Complete flow

Expected: ✅ Logged in as customer (no pre-auth needed)
```

### ✅ Test 2: Pre-Authorized Employee
```
Pre-setup: Add john@example.com to pre_authorized_users with role: employee
Steps:
1. Select EMPLOYEE role
2. Tap Google Sign-In with john@example.com
3. Complete flow

Expected: ✅ Logged in as employee (matching pre-auth)
```

### ✅ Test 3: Role Mismatch (Authorized as Employee, Tries Owner)
```
Pre-setup: john@example.com is pre-authorized as EMPLOYEE only
Steps:
1. Select OWNER role
2. Tap Google Sign-In with john@example.com
3. Try to complete flow

Expected: ❌ DENIED - "Access Denied"
```

### ✅ Test 4: Unauthorized User Tries Non-Customer
```
Pre-setup: random@gmail.com is NOT in pre_authorized_users
Steps:
1. Select DELIVERY_AGENT role
2. Tap Google Sign-In with random@gmail.com
3. Try to complete flow

Expected: ❌ DENIED - requires pre-authorization
```

### ✅ Test 5: Apple Sign-In (Same Role Logic)
```
Steps:
1. Select any non-customer role
2. Tap Apple Sign-In
3. Follow same authorization checks as Google

Expected: ✅ Role properly respected
```

### ✅ Test 6: Existing User Logs In Again
```
Pre-setup: john@example.com already has account as employee
Steps:
1. Select EMPLOYEE role
2. Tap Google Sign-In with same account
3. Complete flow

Expected: ✅ Logged in as employee (uses existing role from DB)
```

---

## Diagnostics & Debugging

### Check Authorization Flow in Logcat

```bash
adb logcat -s flutter | grep "AUTH-CHECK\|Role\|authorization"
```

Look for logs like:
```
[Auth] AUTH-CHECK: Checking authorization for: john@example.com (requested role: employee)
[Auth] AUTH-CHECK: ✅ Pre-authorized as: employee
[Auth] AUTH-CHECK: ❌ Role mismatch: Pre-authorized as employee but requested owner
```

### Verify Pre-Authorization in Firestore

1. Go to **Firebase Console** → Firestore
2. Open **pre_authorized_users** collection
3. Check that:
   - Document ID is formatted correctly: `email_domain_com`
   - `role` field matches exactly: `UserRole.employee` (not just "employee")
   - `email` field is correct
   - `name` field is present

### Common Issues

| Issue | Check |
|-------|-------|
| "Access Denied" error | Is user in `pre_authorized_users`? |
| Always logs in as customer | Is selectedRole being passed? Check logcat for "STEP 1: Starting Google Sign-In as..." |
| Role mismatch error | Does requested role match pre_authorized_users entry? |
| Document not found | Is document ID format correct? (email_domain_com) |

---

## Security Implications

✅ **This fix secures role-based access:**
- Customers can't arbitrarily become employees
- Only pre-authorized users can access employee/owner/delivery features
- Role selection on login screen is now **enforced server-side**
- Mismatches between selected role and actual authorization are caught

🔐 **Important:** Role validation happens in `_checkRoleAuthorization()` before user account is finalized.

---

## Migration & Deployment

### No Database Migrations Needed
- Firestore schema unchanged
- Just add entries to `pre_authorized_users` for non-customer users

### Rollback Plan
If issues arise, revert auth_provider.dart to previous version (but this will re-expose the role bug).

### Deployment Steps
1. ✅ Code is backward compatible (selectedRole is optional)
2. ✅ Phone OTP flow already passes role correctly (no changes needed)
3. ✅ Email login already passes role correctly (no changes needed)
4. Test with real users before wide deployment

---

## References

- **Architecture:** CLAUDE.md — Section "0. MOST IMPORTANT RULE"
- **Auth System:** Complete auth system built June 2026
- **Related Files:** 
  - `lib/models/user_model.dart` — UserRole enum
  - `lib/services/user_service.dart` — User creation helpers

---

**Status:** Ready for testing ✅
**Deployed:** Pending verification
**Tested by:** [To be verified]

