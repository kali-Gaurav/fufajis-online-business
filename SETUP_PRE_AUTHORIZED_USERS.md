# Setup Guide: Pre-Authorized Users for Non-Customer Roles

**Quick Link:** If you need to let john@example.com log in as an employee, follow this guide.

---

## What is Pre-Authorization?

Before today's fix, all sign-ins defaulted to **customer** role regardless of selection.

Now, to log in as **employee**, **owner**, or **delivery agent**, you must:
1. Be in the `pre_authorized_users` Firestore collection
2. Select the matching role on login screen
3. Complete sign-in with the pre-authorized email

---

## Step 1: Open Firestore Console

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select project: **fufaji-online-business**
3. Click **Firestore Database** (left sidebar)
4. You should see collections like: `users`, `orders`, `products`, etc.

---

## Step 2: Create Collection (First Time Only)

If `pre_authorized_users` collection doesn't exist yet:

1. Click **+ Create collection**
2. Collection ID: `pre_authorized_users`
3. Click **Next**
4. Skip adding first document (click anywhere outside the form)
5. Click **Create**

Collection is now ready ✅

---

## Step 3: Add Pre-Authorized Users

### For Each Non-Customer User:

1. Open **pre_authorized_users** collection
2. Click **+ Add document**
3. **Document ID:** Convert email to document ID:
   - Replace `@` with `_`
   - Replace `.` with `_`

   Examples:
   - `john@example.com` → `john_example_com`
   - `employee@fufaji.store` → `employee_fufaji_store`
   - `owner@retail.co.in` → `owner_retail_co_in`

4. Click **Auto ID** button if you want Firebase to generate ID, then manually edit it

5. Add these fields:

| Field | Type | Example | Notes |
|-------|------|---------|-------|
| **name** | String | John Doe | User's display name |
| **email** | String | john@example.com | Must match login email |
| **role** | String | UserRole.employee | See valid roles below |

6. Click **Save**

---

## Valid Role Values

Use **exactly** these strings in the `role` field:

```
UserRole.customer
UserRole.employee
UserRole.shopOwner
UserRole.admin
UserRole.deliveryAgent
```

❌ **WRONG:** `employee` or `Employee` or `emp`
✅ **CORRECT:** `UserRole.employee`

---

## Complete Example

### Setup: Add Employee

**Collection:** `pre_authorized_users`
**Document ID:** `john_example_com`

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "role": "UserRole.employee"
}
```

**What happens when john@example.com logs in:**
1. Selects **EMPLOYEE** role on login
2. Completes Google/Apple sign-in
3. System checks: Is john@example.com pre-authorized? ✅ YES
4. System checks: Does role match? `employee == employee` ✅ YES
5. Account created with `role: employee` ✅
6. John gets employee features & access

---

## Add Multiple Users

Repeat Step 3 for each non-customer user:

```
pre_authorized_users/
├── john_example_com
│   ├── name: "John Doe"
│   ├── email: "john@example.com"
│   └── role: "UserRole.employee"
│
├── sarah_fufaji_store
│   ├── name: "Sarah Manager"
│   ├── email: "sarah@fufaji.store"
│   └── role: "UserRole.shopOwner"
│
├── ravi_delivery_co_in
│   ├── name: "Ravi Delivery"
│   ├── email: "ravi@delivery.co.in"
│   └── role: "UserRole.deliveryAgent"
│
└── admin_fufaji_online
    ├── name: "Admin User"
    ├── email: "admin@fufaji.online"
    └── role: "UserRole.admin"
```

---

## Testing

### Test 1: Pre-Authorized Employee Can Log In

**Setup:** Add john@example.com as `UserRole.employee`

**Steps:**
1. Run app: `flutter run`
2. Select **EMPLOYEE** role
3. Tap **Google Sign-In**
4. Sign in as john@example.com
5. Tap **Continue**

**Expected:** ✅ App opens to employee dashboard

---

### Test 2: Wrong Role Selection Is Denied

**Setup:** john@example.com is authorized as `UserRole.employee` only

**Steps:**
1. Select **DELIVERY_AGENT** role
2. Tap **Google Sign-In**
3. Sign in as john@example.com
4. Try to continue

**Expected:** ❌ Error: "Access Denied"

---

### Test 3: Unauthorized Email Is Denied

**Setup:** jane@unknown.com is NOT in pre_authorized_users

**Steps:**
1. Select **OWNER** role
2. Tap **Google Sign-In**
3. Sign in as jane@unknown.com

**Expected:** ❌ Error: "Access Denied"

**Note:** jane@unknown.com CAN still log in as CUSTOMER (no pre-auth needed)

---

## Troubleshooting

### "Access Denied" When Should Be Allowed

**Check:**
1. Is email in Firestore? Go to pre_authorized_users collection
2. Document ID correct? (email_domain_com format)
3. Role field value correct? (Must be exactly `UserRole.employee`, etc.)
4. Email field matches login email?
5. Selected role matches pre_authorized role?

### User Can't Log In Even as Customer

**This is a different issue.** Check:
1. Is Google Sign-In configured? (google-services.json)
2. Is app running with correct package name?
3. Check logcat for Firebase auth errors

### Document Not Showing Up in Console

Try:
1. Refresh Firestore console (F5)
2. Check collection name is exactly: `pre_authorized_users`
3. Check document ID has no spaces or special characters except `_`

---

## Bulk Upload (For Many Users)

If you have many users to add, use Firebase CLI:

```bash
# Requires Firebase CLI installed: npm install -g firebase-tools

# Create a JSON file: users.json
[
  {
    "id": "john_example_com",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "UserRole.employee"
  },
  {
    "id": "sarah_fufaji_store",
    "name": "Sarah Manager",
    "email": "sarah@fufaji.store",
    "role": "UserRole.shopOwner"
  }
]

# Import to Firestore
firebase firestore:bulkload users.json --import-path pre_authorized_users
```

(Or manually add them one-by-one through the console for a few users)

---

## Important Notes

1. **Email Matching:** The email used in pre_authorized_users must **exactly match** the email used in Google/Apple sign-in
   - `John@Example.com` ≠ `john@example.com` (case-sensitive)

2. **Role Matching:** The role field must **exactly match** what user selects
   - User selects "Employee" but pre_auth says "UserRole.shopOwner" → DENIED

3. **Customers Don't Need Pre-Auth:** If someone selects CUSTOMER and signs in, they don't need to be in pre_authorized_users

4. **First Login Takes Time:** Creating Firestore documents during sign-in takes ~2-3 seconds. Normal behavior.

5. **No Real-Time Sync:** If you add user to pre_authorized_users AFTER they've logged in as customer, they need to log out and back in to get the new role.

---

## Database Structure

```
Firestore Project: fufaji-online-business
└── Collections:
    ├── users/              (signed-in users with roles)
    ├── pre_authorized_users/  (NEW: roles before first login)
    ├── orders/
    ├── products/
    └── ...
```

---

## What Happens Behind the Scenes

```
User selects EMPLOYEE role on login → Taps Google Sign-In
                ↓
Completes OAuth with Google
                ↓
Firebase Auth creates session
                ↓
Auth Provider checks:
  1. Does users/{uid} exist?
     YES → use existing role
     NO → go to step 2
  2. Is email in pre_authorized_users/{email_id}?
     YES → create user with pre_authorized role
     NO → go to step 3
  3. Requesting CUSTOMER role?
     YES → auto-create customer account
     NO → DENY (requires pre-auth)
                ↓
Create/update users/{uid} document
                ↓
Load app with user's role ✅
```

---

## Quick Reference

| Want to log in as... | Need pre-authorization? | Document in collection? |
|---------------------|------------------------|------------------------|
| CUSTOMER | ❌ No | Optional |
| EMPLOYEE | ✅ Yes | `pre_authorized_users` |
| SHOP_OWNER | ✅ Yes | `pre_authorized_users` |
| ADMIN | ✅ Yes | `pre_authorized_users` |
| DELIVERY_AGENT | ✅ Yes | `pre_authorized_users` |

---

## Support

**If something doesn't work:**
1. Check Firestore console — is pre_authorized_users collection visible?
2. Check logcat: `adb logcat -s flutter | grep "AUTH-CHECK"`
3. Verify email & role field values (exact match required)
4. Try logging out and back in

**If you need to modify/delete users:**
1. Open pre_authorized_users collection
2. Click document → Click ⋮ (three dots) → Delete
3. Or click document and edit fields directly

---

**Status:** Ready to use ✅
**Created:** 2026-07-06
**Related:** ROLE_SELECTION_BUG_FIX.md
