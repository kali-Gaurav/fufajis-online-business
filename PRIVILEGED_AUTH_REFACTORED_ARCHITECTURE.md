# ✅ PRIVILEGED AUTHENTICATION - REFACTORED ARCHITECTURE

**Status:** Redesigned for Production
**Alignment:** Now matches project architecture (PostgreSQL + Supabase Edge Functions)
**Previous:** Incorrect (Firestore as source of truth)
**Current:** Correct (PostgreSQL as source of truth)

---

## 🏗️ Complete Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Flutter App (Thin Client)                 │
│                                                              │
│  - UI Rendering Only                                        │
│  - No business logic                                        │
│  - No password handling                                     │
│  - Read from Firebase Firestore (UI cache)                  │
│  - Call Supabase Edge Functions for auth                    │
└────────────┬────────────────────────────────────────────────┘
             │
             │ POST /privileged-auth/verify
             │ POST /privileged-auth/session/logout
             │ GET /privileged-auth/status
             │
┌────────────▼────────────────────────────────────────────────┐
│           Supabase Edge Functions (Trusted Server)           │
│                                                              │
│  - Password verification (constant-time comparison)         │
│  - Rate limiting logic (3→5min, 6→15min, 7+→admin)          │
│  - Session creation/management                              │
│  - Device trust management                                  │
│  - Admin operations (issue, reset, revoke, unlock)          │
│  - Audit logging                                            │
│  - All business logic                                       │
│  - ALL authentication decisions                             │
└────────────┬────────────────────────────────────────────────┘
             │
             │ Read/Write
             │
┌────────────▼────────────────────────────────────────────────┐
│              PostgreSQL (Source of Truth)                    │
│                                                              │
│  security.privileged_credentials                            │
│  security.privileged_sessions                               │
│  security.privileged_devices                                │
│  security.rate_limits (durable state)                       │
│  security.audit_logs (complete history)                     │
│  security.password_history (prevent reuse)                  │
└────────────┬────────────────────────────────────────────────┘
             │
        ┌────┴────┐
        │          │
┌───────▼───┐  ┌──▼─────────┐
│   Redis   │  │  Firestore  │
│           │  │             │
│ Ephemeral │  │ Read-Only   │
│ State     │  │ UI Sync     │
│           │  │             │
│ Rate      │  │ Status:     │
│ Limits    │  │  isLocked   │
│ Session   │  │  lockUntil  │
│ Cache     │  │  sessCount  │
└───────────┘  │  lastLogin  │
               └─────────────┘
```

---

## 📋 PostgreSQL Schema (Source of Truth)

### 1. **security.privileged_credentials**
```
user_id (PK)
email
role (admin|shopOwner|employee|deliveryAgent)
password_hash (pbkdf2$sha256$10000$salt$hash)
password_hash_algorithm
status (active|revoked|expired)
is_first_login
requires_password_change
requires_admin_approval
created_at, updated_at
created_by, revoked_by, revoked_at
last_login_at, last_password_change_at
password_expires_at
max_password_age_days (default: 90)
password_history[] (last 10 hashes)
admin_approval_at, approved_by
```

### 2. **security.privileged_sessions**
```
id (PK, UUID)
user_id (FK)
token_hash (SHA256 only - never plain token)
refresh_token_hash
created_at, expires_at
last_activity_at
idle_timeout_minutes (default: 30)
absolute_timeout_minutes (default: 1440)
device_id, device_fingerprint
ip_address, user_agent
app_version, platform, os_version
is_remembered_device, device_trusted_at
is_active
correlation_id, request_id
```

### 3. **security.privileged_devices**
```
id (PK, UUID)
user_id (FK)
device_fingerprint (unique per device)
device_id, device_name, device_model
platform (ios|android|web)
os_version, app_version
is_trusted, is_revoked
trusted_at, revoked_at
registered_at, last_seen_at, last_ip_address
public_key (for future device verification)
security_score (device risk)
```

### 4. **security.rate_limits**
```
id (PK, UUID)
user_id (FK, UNIQUE)
failed_attempts (int)
last_failed_attempt_at
last_successful_attempt_at
locked_until (timestamp)
lock_reason, lock_applied_by (auto|admin)
requires_admin_approval
cooldown_until
window_start_at, window_attempt_count
created_at, updated_at
```

### 5. **security.audit_logs**
```
id (PK, UUID)
event_type (PASSWORD_CREATED, LOGIN_FAILED, etc.)
status (success|failed|blocked)
user_id, email, role
actor_id, actor_role (admin who performed action)
ip_address, user_agent
device_id, device_fingerprint
platform, app_version, os_version
country, timezone
request_id, correlation_id
reason (incorrect_password, rate_limit_exceeded, etc.)
error_code
metadata (JSONB - rate limit info, etc.)
duration_ms
created_at
```

### 6. **security.password_history**
```
id (PK, UUID)
user_id (FK)
password_hash (for comparison only)
password_hash_algorithm
changed_at
changed_by (self|admin user_id)
reason (initial|manual|reset|expiration)
created_at
```

---

## 🔧 Supabase Edge Functions (All Business Logic)

### Core Functions
1. **POST /privileged-auth/verify**
   - Input: userId, password, ipAddress, deviceId, userAgent
   - Logic: Password verify → Rate limit check → Session create
   - Output: sessionId, token, expiresAt OR error with rate limit info
   - **NEVER** trusts client for auth decisions

2. **POST /privileged-auth/setup** (First-time admin/owner)
   - Input: userId, newPassword
   - Logic: Validate password → Hash → Store → Log
   - Output: Success OR error

3. **POST /privileged-auth/change-password** (User-initiated)
   - Input: sessionId, currentPassword, newPassword
   - Logic: Verify session → Verify current → Check history → Hash new → Store
   - Output: Success OR error

4. **POST /admin/privileged-auth/issue**
   - Input: adminId, targetUserId, targetEmail, targetRole
   - Logic: **Verify caller is admin** → Check role → Generate password → Store → Return
   - Output: newPassword (shown once only)

5. **POST /admin/privileged-auth/reset**
   - Input: adminId, targetUserId
   - Logic: **Verify admin** → Generate → Store → Log
   - Output: newPassword

6. **POST /admin/privileged-auth/revoke**
   - Input: adminId, targetUserId
   - Logic: **Verify admin** → Mark revoked → Invalidate sessions → Log
   - Output: Success

7. **POST /admin/privileged-auth/unlock**
   - Input: adminId, targetUserId
   - Logic: **Verify admin** → Clear failures → Clear lockout → Log
   - Output: Success

8. **POST /privileged-auth/session/logout**
   - Input: sessionId
   - Logic: Invalidate session → Log
   - Output: Success

9. **POST /privileged-auth/session/logout-all**
   - Input: sessionId
   - Logic: Get user from session → Invalidate all → Log
   - Output: Success

10. **GET /privileged-auth/status**
    - Input: sessionId
    - Logic: Validate session → Return user state
    - Output: User info, last login, active sessions count, etc.

### Key Principle
**Every function verifies:**
1. Caller identity (from session token or Firebase auth)
2. Caller permissions (is admin? is own user?)
3. Current state in PostgreSQL
4. Business rules (rate limits, lockouts, expiration)
5. Before making any changes

---

## ⚡ Redis (Ephemeral State)

Store rapid counters in Redis, not PostgreSQL:

```
privileged:attempts:{userId} → counter (TTL: varies)
privileged:lock:{userId} → timestamp (TTL: 15 min)
privileged:cooldown:{userId} → timestamp (TTL: 5 min)
privileged:session:{sessionId} → metadata (TTL: session lifetime)
privileged:device:{deviceId} → last_seen (TTL: 7 days)
```

**Pattern:**
1. Check Redis for ephemeral state (fast)
2. Update PostgreSQL for durable history
3. Update Redis for next check

---

## 🔐 Firestore (Read-Only Sync)

**NEVER write from client to Firestore.**

Edge Functions sync state asynchronously:

```
/privileged_auth_status/{userId}
{
  isLocked: boolean
  lockUntil: timestamp
  requiresPasswordChange: boolean
  lastLogin: timestamp
  activeSessions: number
  trustedDevicesCount: number
  passwordExpiresAt: timestamp
}

/privileged_audit/{userId}/{eventId}
{
  eventType: string
  status: string
  timestamp: timestamp
  reason?: string
}
```

Flutter reads from Firestore for UI state only.

---

## 🛡️ Row-Level Security (RLS) Policies

```sql
-- User can only read own secrets
CREATE POLICY "users_read_own_credentials" ON security.privileged_credentials
FOR SELECT USING (user_id = auth.uid());

-- Only admins can update credentials
CREATE POLICY "admins_manage_credentials" ON security.privileged_credentials
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- Users read own sessions
CREATE POLICY "users_read_own_sessions" ON security.privileged_sessions
FOR SELECT USING (user_id = auth.uid());

-- Users read own devices
CREATE POLICY "users_read_own_devices" ON security.privileged_devices
FOR SELECT USING (user_id = auth.uid());

-- Users read own audit logs
CREATE POLICY "users_read_own_audit" ON security.audit_logs
FOR SELECT USING (user_id = auth.uid());

-- Admins see all audit
CREATE POLICY "admins_read_all_audit" ON security.audit_logs
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- No direct client writes to rate_limits
CREATE POLICY "no_rate_limit_writes" ON security.rate_limits
FOR ALL USING (false);
```

---

## 📱 Flutter Layer (Thin Client)

**Old (Wrong):**
```dart
// DON'T DO THIS - privilege escalation risk
final result = await secondaryAuthService.verifyPassword(userId, password);
if (result.success) {
  // Trust client decision
  navigateToHome();
}
```

**New (Correct):**
```dart
// Client calls Edge Function only
final response = await supabaseClient.functions.invoke(
  'privileged-auth-verify',
  body: {
    'userId': user.uid,
    'password': password,
    'ipAddress': ipAddress,
    'deviceId': deviceId,
  },
);

if (response['success']) {
  // Edge Function made the decision, not client
  final sessionToken = response['token'];
  await localStorage.saveSessionToken(sessionToken);
  navigateToHome();
} else {
  // Show error with rate limit info from server
  showError(response['error']);
}
```

**Services become thin:**
```dart
class PrivilegedAuthService {
  final SupabaseClient supabase;

  // Call Edge Function
  Future<Map> verifyPassword(String userId, String password) {
    return supabase.functions.invoke('privileged-auth-verify', body: {...});
  }

  // Call Edge Function
  Future<bool> logout(String sessionId) {
    return supabase.functions.invoke('privileged-auth-logout', body: {...});
  }

  // Call Edge Function
  Future<List> getActiveSessions(String sessionId) {
    return supabase.functions.invoke('privileged-auth-status', body: {...});
  }
  
  // NO local business logic
}
```

---

## ✅ Deployment Checklist

- [ ] PostgreSQL schema migration (db_migrations_privileged_auth.sql)
- [ ] Create all 6 PostgreSQL tables with indexes
- [ ] Enable RLS on all tables
- [ ] Create RLS policies for access control
- [ ] Deploy Supabase Edge Functions (10 functions)
- [ ] Configure Redis for ephemeral state
- [ ] Update Flutter service layer (thin clients)
- [ ] Configure Firestore sync (read-only collections)
- [ ] Test Edge Functions with curl/Postman
- [ ] Test RLS policies
- [ ] Build Flutter UI screens
- [ ] Create unit tests for Edge Functions
- [ ] Create integration tests
- [ ] Security audit
- [ ] Load testing

---

## 🎯 Key Improvements Over Previous Design

| Aspect | Previous | New |
|--------|----------|-----|
| Source of Truth | Firestore ❌ | PostgreSQL ✅ |
| Business Logic | Client services ❌ | Edge Functions ✅ |
| Privileged Operations | Client calls ❌ | Server-side only ✅ |
| Rate Limiting | Firestore writes ❌ | Redis + PostgreSQL ✅ |
| Session Tokens | Plain text ❌ | Hashed only ✅ |
| Admin Verification | Trust client ❌ | Verify server ✅ |
| Password Storage | Firestore ❌ | PostgreSQL ✅ |
| Audit Trail | Firestore ❌ | PostgreSQL ✅ |
| Firestore Role | Source of truth ❌ | Read-only sync ✅ |

---

## 📊 Architecture Alignment

**Now matches:**
- ✅ Firebase Auth for identity only
- ✅ PostgreSQL as source of truth
- ✅ Supabase Edge Functions for business logic
- ✅ Redis for ephemeral state
- ✅ Firestore as read-only sync
- ✅ Server-side verification for all privileged ops
- ✅ Never trust client for authorization
- ✅ Complete audit trail in PostgreSQL

**Project Compliance:**
- ✅ Follows CLAUDE.md architecture
- ✅ Uses Supabase, not Firebase Cloud Functions
- ✅ PostgreSQL as single source of truth
- ✅ Firestore syncing pattern
- ✅ No client-side privilege escalation

---

## 🚀 Next Steps

1. **Deploy PostgreSQL schema** (5 minutes)
2. **Create Edge Functions** (2-3 hours)
3. **Update Flutter layer** (1 hour)
4. **Configure RLS policies** (30 minutes)
5. **Test** (2-3 hours)
6. **Build UI screens** (1.5-2 hours)

**Total:** 7-9 hours to production-ready privileged authentication

---

**Status: ✅ Architecture Refactored | Ready for Implementation** 🚀
