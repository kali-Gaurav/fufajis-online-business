# 🔐 PHASE 2: SECURITY LAYER - DEPLOYMENT GUIDE

**Status:** RLS policies ready for deployment
**Time to Deploy:** 20 minutes
**Critical:** This makes database self-defending

---

## 📋 Migration File

**File:** `migrations_phase2_001_row_level_security_policies.sql`

**What it does:**
- Creates 4 authorization helper functions
- Implements RLS policies for all 6 core tables
- **BLOCKS all direct client writes** to sensitive tables
- Grants service role (Edge Functions) full access
- Provides RLS verification tests

---

## 🔄 Deployment Steps

### Supabase Dashboard

1. Open SQL Editor in Supabase
2. Create new query: `Phase 2 - RLS Policies`
3. Paste contents of `migrations_phase2_001_row_level_security_policies.sql`
4. Click "Run"

### Supabase CLI

```bash
# Create migration
supabase migration new "phase_2_001_rls_policies"

# Copy contents to: supabase/migrations/{timestamp}_phase_2_001_rls_policies.sql

# Push to database
supabase db push
```

---

## ✅ Verification Tests

Run these in SQL Editor to verify RLS is working:

### Test 1: Regular User Isolation (READ)
```sql
-- Simulate regular user auth
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"emp-001"}';

-- User should only see their own credential
SELECT user_id, email FROM security.privileged_credentials;
-- Result: Only records where user_id = 'emp-001' (or empty if none exist)
```

**Expected:** User sees only their own data, or nothing.

### Test 2: Admin Access (READ ALL)
```sql
-- Reset to postgres for setup
RESET ROLE;
RESET SESSION "request.jwt.claims";

-- Create test admin user (if not exists)
INSERT INTO public.users (id, email, role)
VALUES ('admin-test-001', 'admin@test.local', 'admin')
ON CONFLICT DO NOTHING;

-- Create test employee (if not exists)
INSERT INTO public.users (id, email, role)
VALUES ('emp-test-001', 'emp@test.local', 'employee')
ON CONFLICT DO NOTHING;

-- Create test credentials
INSERT INTO security.privileged_credentials (user_id, email, role, password_hash)
VALUES
  ('admin-test-001', 'admin@test.local', 'admin', 'hash-001'),
  ('emp-test-001', 'emp@test.local', 'employee', 'hash-002')
ON CONFLICT DO NOTHING;

-- Now test admin access
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"admin-test-001"}';
SELECT COUNT(*) as credential_count FROM security.privileged_credentials;
-- Result: Should show 2 (both admin and employee credentials)
```

**Expected:** Admin sees all credentials.

### Test 3: Client CANNOT Write (WRITE BLOCKED)
```sql
-- Simulate regular employee trying to insert
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"emp-test-001"}';

-- Try to insert a credential
INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash
) VALUES (
  'emp-test-001', 'emp@test.local', 'employee', 'new-hash'
);

-- SHOULD FAIL with: new row violates row-level security policy
```

**Expected:** Error - "new row violates row-level security policy"

### Test 4: Client CANNOT Modify Rate Limits (CRITICAL)
```sql
-- Regular user tries to modify rate_limits
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"emp-test-001"}';

-- Try to update rate limit
UPDATE security.rate_limits
SET failed_attempts = 0
WHERE user_id = 'emp-test-001';

-- SHOULD FAIL: insufficient privilege OR no rows updated
```

**Expected:** Either fails with error or "0 rows updated".

### Test 5: Client CANNOT Write to Audit (CRITICAL)
```sql
-- Regular user tries to insert audit log
SET ROLE authenticated;
SET SESSION "request.jwt.claims" = '{"sub":"emp-test-001"}';

INSERT INTO security.audit_logs (
  event_type, status, user_id, email, reason
) VALUES (
  'LOGIN_SUCCESS', 'success', 'emp-test-001', 'emp@test.local', 'login'
);

-- SHOULD FAIL with: new row violates row-level security policy
```

**Expected:** Error - "new row violates row-level security policy"

### Test 6: Service Role CAN Do Everything
```sql
-- Switch to service role (Edge Functions)
RESET ROLE;
RESET SESSION "request.jwt.claims";
SET ROLE service_role;

-- Service role should be able to insert/update/delete
INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash
) VALUES (
  'service-test-user', 'service@test.local', 'admin', 'service-hash'
);

-- Should succeed

UPDATE security.rate_limits
SET failed_attempts = 5
WHERE user_id = 'service-test-user';

-- Should succeed or create row

DELETE FROM security.privileged_credentials
WHERE user_id = 'service-test-user';

-- Should succeed
```

**Expected:** All operations succeed for service role.

---

## 🧹 Cleanup Test Data

```sql
-- Run as postgres (admin)
RESET ROLE;
RESET SESSION "request.jwt.claims";

-- Delete test data (order matters due to FK)
DELETE FROM security.password_history WHERE user_id LIKE '%test%';
DELETE FROM security.audit_logs WHERE user_id LIKE '%test%';
DELETE FROM security.rate_limits WHERE user_id LIKE '%test%';
DELETE FROM security.privileged_devices WHERE user_id LIKE '%test%';
DELETE FROM security.privileged_sessions WHERE user_id LIKE '%test%';
DELETE FROM security.privileged_credentials WHERE user_id LIKE '%test%';
DELETE FROM public.users WHERE id LIKE '%test%';
```

---

## 🔍 Security Verification Queries

### 1. Verify RLS Enabled
```sql
SELECT
  schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'security'
ORDER BY tablename;

-- All should show: rowsecurity = t (true)
```

### 2. Verify Policies Exist
```sql
SELECT
  schemaname, tablename, policyname, permissive, cmd
FROM pg_policies
WHERE schemaname = 'security'
ORDER BY tablename, policyname;

-- Should show multiple policies per table
```

### 3. List All Policies by Table
```sql
SELECT
  tablename,
  COUNT(*) as policy_count,
  string_agg(policyname, ', ' ORDER BY policyname) as policies
FROM pg_policies
WHERE schemaname = 'security'
GROUP BY tablename
ORDER BY tablename;

-- Expected output:
-- privileged_credentials       | 6 | admin_read_all_..., prevent_direct_..., service_manage_..., user_read_own_...
-- privileged_sessions          | 6 | admin_read_all_..., prevent_direct_..., service_manage_..., user_read_own_...
-- privileged_devices           | 6 | admin_read_all_..., prevent_direct_..., service_manage_..., user_read_own_...
-- rate_limits                  | 5 | admin_read_all_..., prevent_client_..., service_manage_...
-- audit_logs                   | 5 | admin_read_all_..., prevent_client_..., service_create_...
-- password_history             | 5 | admin_read_all_..., prevent_client_..., service_manage_...
```

### 4. Verify Authorization Functions
```sql
SELECT
  routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema = 'security'
AND routine_name LIKE 'is_%' OR routine_name LIKE 'user_%'
ORDER BY routine_name;

-- Should show:
-- is_current_user_admin, is_service_role, user_owns_record
```

---

## 📊 RLS Policy Architecture

```
Table                      | User                  | Admin                | Service Role
---------------------------|----------------------|---------------------|------------------
privileged_credentials     | Read own              | Read all            | Full access
privileged_sessions        | Read own              | Read all            | Full access
privileged_devices         | Read own              | Read all            | Full access
rate_limits                | Read own (blocked)    | Read all (blocked)  | Full access
audit_logs                 | Read own (blocked)    | Read all (blocked)  | Insert only
password_history           | Read own (blocked)    | Read all (blocked)  | Full access
schema_metadata            | DENIED                | Read all (blocked)  | Full access
```

**CRITICAL SECURITY PROPERTIES:**
- ✅ No user can escalate privilege
- ✅ No user can modify rate_limits directly
- ✅ No user can modify audit_logs (immutable)
- ✅ No user can modify password_history directly
- ✅ Only Edge Functions (service role) can manage privileged operations
- ✅ Users can only read their own data (user isolation)
- ✅ Admins can read all data (for management)

---

## 🎯 Phase 2 Complete!

**Verify:**
- [ ] Migration deployed successfully
- [ ] All authorization functions created
- [ ] RLS enabled on all tables
- [ ] All 30+ policies created
- [ ] Test 1 passed (user isolation - read)
- [ ] Test 2 passed (admin access - read all)
- [ ] Test 3 passed (client blocked - write)
- [ ] Test 4 passed (rate_limits protected)
- [ ] Test 5 passed (audit logs protected)
- [ ] Test 6 passed (service role can do everything)
- [ ] Security verification queries passed
- [ ] Test data cleaned up

**Next Phase:** Phase 3 - Edge Functions (Business Logic)

---

## 🏆 Why Phase 2 Matters

This layer is **defense in depth**:

1. **Database enforces security** - Even if application has bugs, database blocks unauthorized access
2. **Rate limits protected** - No client can directly modify failed attempts or locks
3. **Audit logs immutable** - No way to delete or modify event history
4. **User isolation enforced** - No cross-user data access
5. **Admin access for management** - Admins can investigate and manage users
6. **Service role privileged** - Only Edge Functions can perform sensitive operations

This is production-grade security. An attacker would have to compromise the application AND the database layer to escalate privilege.

---

**Phase 2 Status: Ready to Deploy** 🔐
