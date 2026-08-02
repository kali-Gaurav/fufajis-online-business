# 🔒 PRIVILEGED AUTHENTICATION SUBSYSTEM

**Architecture:** Complete security-first design
**Structure:** Isolated subsystem (not mixed with business logic)
**Implementation:** 7-phase, defense-in-depth approach

---

## 📁 Subsystem Directory Structure

```
security/
├── database/
│   ├── migrations/
│   │   ├── 001_create_security_schema.sql
│   │   ├── 002_create_privileged_credentials.sql
│   │   ├── 003_create_privileged_sessions.sql
│   │   ├── 004_create_privileged_devices.sql
│   │   ├── 005_create_rate_limits.sql
│   │   ├── 006_create_audit_logs.sql
│   │   ├── 007_create_password_history.sql
│   │   └── 008_add_schema_metadata.sql
│   ├── schema_metadata.sql
│   ├── triggers.sql
│   └── cleanup_functions.sql
├── rls/
│   ├── rls_policies.sql
│   ├── rls_helpers.sql
│   └── rls_tests.sql
├── edge-functions/
│   ├── privileged-auth-setup/
│   ├── privileged-auth-verify/
│   ├── privileged-auth-change-password/
│   ├── admin/privileged-auth-issue/
│   ├── admin/privileged-auth-reset/
│   ├── admin/privileged-auth-revoke/
│   ├── admin/privileged-auth-unlock/
│   ├── privileged-auth-session-logout/
│   ├── privileged-auth-session-logout-all/
│   ├── privileged-auth-status/
│   ├── shared/
│   │   ├── password_service.ts
│   │   ├── rate_limiter.ts
│   │   ├── audit_logger.ts
│   │   └── transaction_wrapper.ts
│   └── tests/
├── redis/
│   ├── redis_client.ts
│   ├── rate_limit_manager.ts
│   ├── session_cache.ts
│   └── cleanup_jobs.ts
├── firestore-sync/
│   ├── sync_function.ts
│   ├── schemas.ts
│   └── sync_queue.ts
├── flutter-client/
│   ├── lib/
│   │   ├── models/
│   │   │   └── privileged_auth_models.dart
│   │   ├── services/
│   │   │   └── privileged_auth_service.dart (THIN CLIENT ONLY)
│   │   └── screens/
│   │       ├── privileged_password_verify_screen.dart
│   │       ├── privileged_password_setup_screen.dart
│   │       ├── admin_privileged_auth_management_screen.dart
│   │       └── active_sessions_screen.dart
├── tests/
│   ├── database/
│   │   ├── migrations_test.sql
│   │   ├── rls_test.sql
│   │   └── triggers_test.sql
│   ├── edge-functions/
│   │   ├── verify_test.ts
│   │   ├── setup_test.ts
│   │   ├── admin_test.ts
│   │   └── session_test.ts
│   ├── integration/
│   │   └── e2e_auth_flow_test.ts
│   └── flutter/
│       ├── privileged_auth_service_test.dart
│       ├── screens_test.dart
│       └── e2e_test.dart
├── documentation/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DEPLOYMENT.md
│   ├── SECURITY.md
│   ├── TESTING.md
│   └── TROUBLESHOOTING.md
└── SUBSYSTEM.md (This file)
```

---

## 🎯 7-Phase Implementation (In Order)

### **PHASE 1: Database Foundation** (2-3 hours)
**Goal:** PostgreSQL can enforce security standalone, even without application layer

#### 1.1 Schema Metadata Table
```sql
CREATE TABLE security.schema_metadata (
  id SERIAL PRIMARY KEY,
  version TEXT NOT NULL,
  migration TEXT NOT NULL,
  applied_at TIMESTAMP DEFAULT now(),
  UNIQUE(version)
);

-- Track all migrations
INSERT INTO security.schema_metadata (version, migration)
VALUES ('1.0.0', '001_create_security_schema');
```

#### 1.2 All Six Core Tables
- `privileged_credentials`
- `privileged_sessions`
- `privileged_devices`
- `rate_limits`
- `audit_logs`
- `password_history`

**Deliverable:** 
- [ ] `security` schema exists
- [ ] All 6 tables created
- [ ] All indexes in place
- [ ] All constraints active
- [ ] Schema metadata table tracks migrations
- [ ] Triggers for audit logging work

**Verify:**
```sql
-- Confirm tables exist
SELECT table_name FROM information_schema.tables WHERE table_schema = 'security';
-- Should return 7 tables (6 + metadata)

-- Confirm constraints work
INSERT INTO security.privileged_credentials 
  (user_id, email, role, password_hash)
VALUES ('test', 'test@example.com', 'invalid_role', 'hash');
-- Should fail: constraint violation
```

---

### **PHASE 2: Security Layer** (1-2 hours)
**Goal:** Database rejects unauthorized operations, even if Edge Functions have bugs

#### 2.1 RLS Policies
- User isolation: Read own only
- Admin access: Read all
- Service role management: Edge Functions only
- **Block direct writes** to sensitive tables

#### 2.2 Helper Functions
```sql
CREATE OR REPLACE FUNCTION security.is_admin(user_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = user_id
    AND role IN ('admin', 'shopOwner')
  );
$$ LANGUAGE sql;

CREATE OR REPLACE FUNCTION security.user_owns_credential(credential_user_id TEXT)
RETURNS BOOLEAN AS $$
  SELECT credential_user_id = auth.uid();
$$ LANGUAGE sql;
```

#### 2.3 RLS Tests
```sql
-- Test user isolation
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"user123"}';
SELECT * FROM security.privileged_credentials;
-- Should return only own record (if exists)

-- Test admin access
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"admin456"}';
SELECT * FROM security.privileged_credentials;
-- Should return all records (if user is admin)
```

**Deliverable:**
- [ ] All RLS policies deployed
- [ ] No client can directly write to rate_limits
- [ ] No client can directly write to audit_logs
- [ ] User isolation verified
- [ ] Admin access verified
- [ ] Service role can manage everything

---

### **PHASE 3: Edge Functions** (3-4 hours)
**Goal:** All business logic runs server-side, never trusted to client

#### 3.1 Transaction Wrapper Pattern
```typescript
// Wrapper ensures atomicity
async function withTransaction<T>(
  callback: (client: SupabaseClient) => Promise<T>
): Promise<T> {
  const client = createClient(supabaseUrl, supabaseServiceKey);
  
  await client.rpc('begin_transaction');
  try {
    const result = await callback(client);
    await client.rpc('commit_transaction');
    return result;
  } catch (error) {
    await client.rpc('rollback_transaction');
    throw error;
  }
}
```

#### 3.2 Verify Password Function
```typescript
// POST /privileged-auth-verify
// Atomic operation:
//   1. Get credential
//   2. Validate status
//   3. Check rate limit
//   4. Verify password
//   5. (if success) Update session, reset rate limit, log
//   6. (if fail) Increment attempts, apply rate limit, log

async function verifyPassword(userId, password, ipAddress, deviceId) {
  return await withTransaction(async (client) => {
    // All operations in one transaction
    // If anything fails, everything rolls back
  });
}
```

#### 3.3 Admin Password Issue
```typescript
// POST /admin/privileged-auth-issue
// Verifies caller is admin BEFORE any writes

async function issuePassword(adminId, targetUserId, targetRole) {
  // 1. Verify caller is admin
  const admin = await getUser(adminId);
  if (!admin || !['admin', 'shopOwner'].includes(admin.role)) {
    throw new Error('Unauthorized');
  }
  
  // 2. Verify target role is not customer
  if (targetRole === 'customer') {
    throw new Error('Cannot issue password to customer');
  }
  
  return await withTransaction(async (client) => {
    // Generate, hash, store in one transaction
  });
}
```

#### 3.4 All 10 Functions with Transactions
1. `privileged-auth-setup` - First login setup
2. `privileged-auth-verify` - Login verification
3. `privileged-auth-change-password` - User password change
4. `admin/privileged-auth-issue` - Admin issues password
5. `admin/privileged-auth-reset` - Admin resets password
6. `admin/privileged-auth-revoke` - Admin revokes
7. `admin/privileged-auth-unlock` - Admin unlocks
8. `privileged-auth-session-logout` - User logout
9. `privileged-auth-session-logout-all` - Logout all devices
10. `privileged-auth-status` - Get status

**Deliverable:**
- [ ] All 10 functions deployed
- [ ] Each function verifies caller identity
- [ ] Each function uses transaction wrapper
- [ ] Each function logs audit event
- [ ] Password hashing uses PBKDF2 (10,000 iterations)
- [ ] Session tokens hashed (not plain)
- [ ] Rate limiting progression: 3→5min | 6→15min | 7+→admin
- [ ] Admin-only operations blocked for non-admins

---

### **PHASE 4: Redis Integration** (1 hour)
**Goal:** Ephemeral state (rate limiting) is fast and doesn't slow database

#### 4.1 Rate Limit Manager
```typescript
export class RateLimitManager {
  async checkAttempt(userId: string): Promise<{allowed: boolean; remaining: number}> {
    const key = `privileged:attempts:${userId}`;
    const attempts = await redis.incr(key);
    
    if (attempts === 1) {
      await redis.expire(key, 3600); // 1 hour window
    }
    
    return {
      allowed: attempts < 7,
      remaining: Math.max(0, 7 - attempts)
    };
  }

  async lockAccount(userId: string) {
    await redis.setex(`privileged:lock:${userId}`, 900, 'locked');
  }

  async unlockAccount(userId: string) {
    await redis.del(`privileged:lock:${userId}`);
  }
}
```

#### 4.2 Session Cache
```typescript
export class SessionCache {
  async cacheSession(sessionId: string, data: SessionData, ttl: number) {
    await redis.setex(`session:${sessionId}`, ttl, JSON.stringify(data));
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    const data = await redis.get(`session:${sessionId}`);
    return data ? JSON.parse(data) : null;
  }

  async invalidateSession(sessionId: string) {
    await redis.del(`session:${sessionId}`);
  }
}
```

**Deliverable:**
- [ ] Redis client configured
- [ ] Rate limit manager working
- [ ] Session cache working
- [ ] Cleanup jobs for expired keys
- [ ] Redis monitoring configured

---

### **PHASE 5: Firestore Synchronization** (1 hour)
**Goal:** Flutter reads UI state from Firestore (read-only), never security-critical data

#### 5.1 Sync Schemas
```typescript
interface PrivilegedStatus {
  userId: string;
  isLocked: boolean;
  lockUntil?: timestamp;
  requiresPasswordChange: boolean;
  lastLogin?: timestamp;
  activeSessionsCount: number;
  trustedDevicesCount: number;
  passwordExpiresAt?: timestamp;
  // NO password hashes, NO secrets, NO sensitive data
}

interface PrivilegedAuditEvent {
  id: string;
  eventType: string;
  status: string;
  timestamp: timestamp;
  reason?: string;
  // NO sensitive metadata
}
```

#### 5.2 Sync Function
```typescript
// Triggered after privileged auth events
export async function syncToFirestore(userId: string) {
  const secret = await getCredential(userId);
  const sessions = await getSessions(userId);
  
  const status: PrivilegedStatus = {
    userId,
    isLocked: !!secret.locked_until,
    lockUntil: secret.locked_until,
    requiresPasswordChange: secret.requires_password_change,
    lastLogin: secret.last_login_at,
    activeSessionsCount: sessions.length,
    // ... etc
  };

  await firestore.doc(`privileged_status/${userId}`).set(status);
}
```

**Deliverable:**
- [ ] Firestore collections designed (read-only)
- [ ] Sync function triggered after events
- [ ] NO secrets in Firestore
- [ ] UI can read status for display
- [ ] Real-time updates for active sessions

---

### **PHASE 6: Flutter Integration** (2-3 hours)
**Goal:** Thin client - Flutter is UI only, all logic server-side

#### 6.1 Flutter Service Layer
```dart
class PrivilegedAuthService {
  final SupabaseClient supabase;

  // NO password hashing on client
  // NO rate limiting on client
  // NO business logic on client
  
  // Only call Edge Functions
  Future<Map> verifyPassword(String userId, String password) async {
    return supabase.functions.invoke('privileged-auth-verify', body: {
      'userId': userId,
      'password': password,
    });
  }

  Future<bool> logout() async {
    return supabase.functions.invoke('privileged-auth-session-logout');
  }
  
  // Read from Firestore for UI only
  Stream<PrivilegedStatus> getStatus(String userId) {
    return firestore.doc('privileged_status/$userId').snapshots()
      .map((doc) => PrivilegedStatus.fromJson(doc.data()));
  }
}
```

#### 6.2 Four UI Screens
1. **Verify Password Screen**
   - Call Edge Function
   - Display rate limit info from server response
   - Show countdown to unlock

2. **Setup Password Screen**
   - Call Edge Function
   - Display validation from server

3. **Admin Management**
   - Call Edge Function to issue/reset/revoke
   - Read user list from Firestore
   - No local validation (server is source of truth)

4. **Active Sessions**
   - Read from Firestore
   - Call Edge Function to logout

**Deliverable:**
- [ ] 4 screens created
- [ ] All call Edge Functions (not local logic)
- [ ] Read from Firestore for display
- [ ] No password handling on client
- [ ] No rate limit logic on client

---

### **PHASE 7: Testing** (2-3 hours)
**Goal:** Security-first test coverage at every layer

#### 7.1 Database Tests
```sql
-- Test migrations work
-- Test RLS prevents unauthorized access
-- Test triggers create audit records
-- Test constraints prevent invalid states
```

#### 7.2 Edge Function Tests
```typescript
// Test each function independently
// Test with valid inputs
// Test with invalid inputs
// Test authorization checks
// Test transactions rollback on error
```

#### 7.3 Integration Tests
```typescript
// Full flow: Setup → Verify → Sessions → Logout
// Rate limiting progression
// Admin operations
// Password history check
```

#### 7.4 Security Tests
```typescript
// Try to escalate privilege (should fail)
// Try to modify audit log (should fail)
// Try to access other user's data (should fail)
// Try to bypass rate limiting (should fail)
```

**Deliverable:**
- [ ] 80%+ code coverage
- [ ] All security tests passing
- [ ] All integration tests passing
- [ ] No edge cases missed

---

## 🔐 Security Principles Embedded at Each Layer

| Layer | Security Mechanism |
|-------|-------------------|
| Database | RLS blocks unauthorized access |
| Database | Constraints prevent invalid states |
| Database | Triggers log all changes |
| Database | Transactions ensure atomicity |
| Edge Functions | Verify caller identity |
| Edge Functions | Check authorization before operations |
| Edge Functions | Hash passwords (not store plaintext) |
| Edge Functions | Rate limit with progressive delays |
| Flutter | Read from Firestore (never authenticate) |
| Flutter | Call Edge Functions (never local logic) |

---

## 📊 Implementation Timeline

| Phase | Component | Time | Blocker |
|-------|-----------|------|---------|
| 1 | Database | 2-3h | None |
| 2 | RLS | 1-2h | Phase 1 |
| 3 | Edge Functions | 3-4h | Phase 2 |
| 4 | Redis | 1h | Phase 3 |
| 5 | Firestore Sync | 1h | Phase 3 |
| 6 | Flutter | 2-3h | Phase 3,5 |
| 7 | Testing | 2-3h | Phase 6 |
| **Total** | | **12-16h** | **Linear** |

---

## ✅ Production Readiness Checklist

**Phase 1 Complete?**
- [ ] All migrations applied
- [ ] All tables created
- [ ] All indexes exist
- [ ] Schema metadata tracked
- [ ] Database stands alone

**Phase 2 Complete?**
- [ ] RLS blocks unauthorized reads
- [ ] RLS blocks unauthorized writes
- [ ] Service role has full access
- [ ] Client has zero privilege

**Phase 3 Complete?**
- [ ] All 10 functions deployed
- [ ] All verify caller identity
- [ ] All use transactions
- [ ] All log audit events

**Phase 4 Complete?**
- [ ] Redis connected
- [ ] Rate limiting working
- [ ] Session caching working

**Phase 5 Complete?**
- [ ] Firestore collections synced
- [ ] No secrets in Firestore
- [ ] UI can read state

**Phase 6 Complete?**
- [ ] Thin client service layer
- [ ] All screens working
- [ ] No business logic on client

**Phase 7 Complete?**
- [ ] 80%+ coverage
- [ ] All security tests pass
- [ ] All integration tests pass
- [ ] No vulnerabilities found

---

## 🚀 Ready to Begin?

**Start with Phase 1:** Build the database foundation that can stand on its own.

Shall I create the complete Phase 1 implementation files now?
