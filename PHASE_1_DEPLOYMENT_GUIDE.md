# 🚀 PHASE 1: DATABASE FOUNDATION - DEPLOYMENT GUIDE

**Status:** Complete migration files ready for deployment
**Time to Deploy:** 30 minutes
**Validation:** Automated verification included

---

## 📋 Migration Files Created

| Migration | File | Purpose |
|-----------|------|---------|
| 001 | `migrations_phase1_001_create_security_schema.sql` | Create schema & metadata tracking |
| 002 | `migrations_phase1_002_create_privileged_credentials.sql` | Password records (source of truth) |
| 003 | `migrations_phase1_003_create_privileged_sessions.sql` | Session tracking with device info |
| 004-007 | `migrations_phase1_004_005_006_007_complete_tables.sql` | Devices, rate limits, audit logs, password history |
| 008 | `migrations_phase1_cleanup_functions_and_triggers.sql` | Maintenance functions & triggers |

---

## 🔄 Deployment Steps

### Option 1: Supabase Dashboard (Recommended for first-time)

1. **Open Supabase Dashboard**
   - Go to: https://app.supabase.com
   - Select your Fufaji project
   - Navigate to: SQL Editor

2. **Create New Query**
   - Click "New Query"
   - Name: `Phase 1 - 001 Create Schema`
   - Paste contents of `migrations_phase1_001_create_security_schema.sql`
   - Click "Run"

3. **Repeat for each migration**
   - 002 - Privileged Credentials
   - 003 - Privileged Sessions
   - 004-007 - Complete Tables
   - 008 - Cleanup Functions

4. **Verify Success**
   - Should see: "Success. No results" for each query

### Option 2: Supabase CLI (For automated pipelines)

```bash
# Navigate to your Supabase project directory
cd /path/to/supabase

# Create new migrations
supabase migration new "phase_1_001_create_schema"
supabase migration new "phase_1_002_privileged_credentials"
supabase migration new "phase_1_003_privileged_sessions"
supabase migration new "phase_1_004_007_complete_tables"
supabase migration new "phase_1_008_cleanup_functions"

# Copy migration contents to generated files:
# supabase/migrations/{timestamp}_phase_1_*.sql

# Push to database
supabase db push

# Apply to production (after testing)
supabase db push --linked
```

### Option 3: Direct PostgreSQL Connection

```bash
# Using psql (if you have direct access)
psql postgresql://user:password@host:5432/fufaji < migrations_phase1_001_create_security_schema.sql
psql postgresql://user:password@host:5432/fufaji < migrations_phase1_002_create_privileged_credentials.sql
# ... continue for other migrations
```

---

## ✅ Verification Checklist

After deploying all migrations, run these verification queries in SQL Editor:

### 1. Schema Exists
```sql
SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'security';
-- Should return: security
```

### 2. All Tables Created
```sql
SELECT COUNT(*) as table_count
FROM information_schema.tables
WHERE table_schema = 'security'
AND table_type = 'BASE TABLE';
-- Should return: 7 (6 core tables + metadata)
```

### 3. Tables List
```sql
SELECT table_name, row_count
FROM (
  SELECT
    table_name,
    (SELECT COUNT(*) FROM information_schema.tables t2 
     WHERE t2.table_schema = 'security' 
     AND t2.table_name = t1.table_name)::BIGINT as row_count
  FROM information_schema.tables t1
  WHERE table_schema = 'security'
) sub
ORDER BY table_name;
```

Expected output:
```
password_history
privileged_credentials
privileged_devices
privileged_sessions
rate_limits
audit_logs
schema_metadata
```

### 4. RLS Enabled
```sql
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'security'
ORDER BY tablename;
-- All should show: rowsecurity = t (true)
```

### 5. Indexes Created
```sql
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'security'
ORDER BY tablename, indexname;
-- Should show multiple indexes per table
```

### 6. Schema Version
```sql
SELECT * FROM security.list_migrations();
-- Should show all 8 migrations with version 1.0.0 through 1.7.0
```

### 7. Helper Functions Exist
```sql
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'security'
ORDER BY routine_name;
-- Should include: cleanup_expired_sessions, get_expired_passwords, etc.
```

---

## 🔐 Security Verification

### 1. Constraints Working
```sql
-- This should FAIL (invalid role)
INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash
) VALUES (
  'test', 'test@example.com', 'invalid_role', 'hash'
);
-- Expected error: new row for relation "privileged_credentials" violates check constraint "valid_role"
```

### 2. Foreign Keys Working
```sql
-- This should FAIL (user doesn't exist)
INSERT INTO security.privileged_sessions (
  user_id, token_hash, expires_at, ip_address
) VALUES (
  'nonexistent', 'hash', now() + INTERVAL '1 hour', '127.0.0.1'
);
-- Expected error: violates foreign key constraint
```

### 3. Triggers Working
```sql
-- Insert a credential (should work)
INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash
) VALUES (
  'test-user-1', 'test@fufaji.local', 'employee', 'pbkdf2$...'
);

-- Check updated_at was set
SELECT created_at, updated_at
FROM security.privileged_credentials
WHERE user_id = 'test-user-1';
-- Should have same created_at and updated_at
```

---

## 🧪 Functional Tests

### Test 1: Insert Credential
```sql
BEGIN;

INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash, created_by
) VALUES (
  'emp-001',
  'employee@fufaji.local',
  'employee',
  'pbkdf2$sha256$10000$salt$hash',
  'admin-001'
);

-- Verify it was created
SELECT user_id, email, role, status
FROM security.privileged_credentials
WHERE user_id = 'emp-001';

-- Clean up
DELETE FROM security.privileged_credentials WHERE user_id = 'emp-001';

COMMIT;
```

### Test 2: Insert Session
```sql
BEGIN;

-- First create a credential
INSERT INTO security.privileged_credentials (
  user_id, email, role, password_hash
) VALUES (
  'sess-test-user',
  'test@fufaji.local',
  'admin',
  'pbkdf2$sha256$10000$salt$hash'
);

-- Create a session
INSERT INTO security.privileged_sessions (
  user_id, token_hash, expires_at, ip_address
) VALUES (
  'sess-test-user',
  'token-hash-123',
  now() + INTERVAL '1 hour',
  '192.168.1.1'
);

-- Verify
SELECT user_id, is_active FROM security.privileged_sessions
WHERE user_id = 'sess-test-user';

-- Clean up
DELETE FROM security.privileged_sessions WHERE user_id = 'sess-test-user';
DELETE FROM security.privileged_credentials WHERE user_id = 'sess-test-user';

COMMIT;
```

### Test 3: Audit Logging
```sql
-- Insert an audit event
INSERT INTO security.audit_logs (
  event_type, status, user_id, email, reason, ip_address
) VALUES (
  'LOGIN_SUCCESS',
  'success',
  'test-user',
  'test@fufaji.local',
  'login_attempt',
  '192.168.1.1'
);

-- Verify
SELECT event_type, status, user_id
FROM security.audit_logs
WHERE user_id = 'test-user';

-- Try to update (should FAIL)
UPDATE security.audit_logs
SET status = 'failed'
WHERE user_id = 'test-user';
-- Expected error: Audit logs cannot be modified
```

---

## 🧹 Cleanup After Testing

```sql
-- Delete test data
DELETE FROM security.privileged_sessions WHERE user_id LIKE 'test-%' OR user_id LIKE 'emp-%' OR user_id = 'sess-test-user';
DELETE FROM security.password_history WHERE user_id LIKE 'test-%' OR user_id LIKE 'emp-%' OR user_id = 'sess-test-user';
DELETE FROM security.privileged_credentials WHERE user_id LIKE 'test-%' OR user_id LIKE 'emp-%' OR user_id = 'sess-test-user';
DELETE FROM security.rate_limits WHERE user_id LIKE 'test-%' OR user_id LIKE 'emp-%' OR user_id = 'sess-test-user';
DELETE FROM security.audit_logs WHERE user_id LIKE 'test-%' OR user_id LIKE 'emp-%' OR user_id = 'sess-test-user';
```

---

## 📊 Post-Deployment Checks

### 1. Performance Baseline
```sql
-- Check index usage (should show indexes being used)
SELECT schemaname, tablename, indexname
FROM pg_stat_user_indexes
WHERE schemaname = 'security'
ORDER BY idx_scan DESC;
```

### 2. Table Sizes
```sql
SELECT
  tablename,
  pg_size_pretty(pg_total_relation_size('security.' || tablename)) as size
FROM pg_tables
WHERE schemaname = 'security'
ORDER BY pg_total_relation_size('security.' || tablename) DESC;
```

### 3. Active Locks (should be none for new schema)
```sql
SELECT * FROM pg_locks
WHERE relation::text LIKE '%security%';
-- Should return no rows
```

---

## ✨ Phase 1 Complete!

**Verify:**
- [ ] All 8 migrations deployed successfully
- [ ] All 7 tables created (6 core + metadata)
- [ ] All indexes created
- [ ] All RLS enabled
- [ ] All constraints working
- [ ] All triggers working
- [ ] All helper functions created
- [ ] All verification queries passed
- [ ] All functional tests passed
- [ ] Test data cleaned up

**Next Phase:** Phase 2 - Security Layer (RLS Policies)

---

## 🆘 Troubleshooting

### Migration Failed
```sql
-- Check which migrations were applied
SELECT * FROM security.schema_metadata ORDER BY applied_at;

-- If a migration failed, check for errors in Supabase logs
-- Retry failed migrations after fixing the issue
```

### Permission Denied
```sql
-- Ensure you're using service_role key (has full access)
-- Or grant permissions:
GRANT ALL PRIVILEGES ON SCHEMA security TO authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA security TO authenticated;
```

### Table Doesn't Exist
```sql
-- If table not found, re-run the relevant migration
-- Verify schema is created first:
CREATE SCHEMA IF NOT EXISTS security;
```

---

**Phase 1 Deployment Time: 30 minutes | Status: Ready** ✅
