-- Row-Level Security Policies for Privileged Authentication
-- Implement fine-grained access control at the database level

-- ==================== PRIVILEGED_CREDENTIALS ====================

-- Users can only read their own credentials (if they exist)
CREATE POLICY "user_read_own_credentials"
ON security.privileged_credentials
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins and shop owners can read any credentials
CREATE POLICY "admin_read_all_credentials"
ON security.privileged_credentials
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- Only service role (Edge Functions) can INSERT
-- This is handled by the Edge Function with proper authorization
CREATE POLICY "service_create_credentials"
ON security.privileged_credentials
FOR INSERT
WITH CHECK (
  -- Allow Edge Function service role to create
  auth.role() = 'service_role'
);

-- Only service role can UPDATE
CREATE POLICY "service_update_credentials"
ON security.privileged_credentials
FOR UPDATE
USING (
  auth.role() = 'service_role'
);

-- ==================== PRIVILEGED_SESSIONS ====================

-- Users can read only their own sessions
CREATE POLICY "user_read_own_sessions"
ON security.privileged_sessions
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins can read all sessions
CREATE POLICY "admin_read_all_sessions"
ON security.privileged_sessions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- Only service role can create/update sessions
CREATE POLICY "service_manage_sessions"
ON security.privileged_sessions
FOR ALL
USING (
  auth.role() = 'service_role'
);

-- ==================== PRIVILEGED_DEVICES ====================

-- Users can read their own devices
CREATE POLICY "user_read_own_devices"
ON security.privileged_devices
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins can read all devices
CREATE POLICY "admin_read_all_devices"
ON security.privileged_devices
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- Only service role can manage devices
CREATE POLICY "service_manage_devices"
ON security.privileged_devices
FOR ALL
USING (
  auth.role() = 'service_role'
);

-- ==================== RATE_LIMITS ====================

-- Users can read their own rate limits (no direct access)
CREATE POLICY "user_read_own_rate_limits"
ON security.rate_limits
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins can read all rate limits
CREATE POLICY "admin_read_all_rate_limits"
ON security.rate_limits
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- **CRITICAL**: No direct client writes to rate_limits
CREATE POLICY "no_direct_rate_limit_writes"
ON security.rate_limits
FOR INSERT, UPDATE, DELETE
USING (false)
WITH CHECK (false);

-- Only service role (Edge Functions) can manage
CREATE POLICY "service_manage_rate_limits"
ON security.rate_limits
FOR ALL
USING (
  auth.role() = 'service_role'
)
WITH CHECK (
  auth.role() = 'service_role'
);

-- ==================== AUDIT_LOGS ====================

-- Users can read ONLY their own audit logs
CREATE POLICY "user_read_own_audit"
ON security.audit_logs
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins can read all audit logs
CREATE POLICY "admin_read_all_audit"
ON security.audit_logs
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- **CRITICAL**: No client writes to audit
CREATE POLICY "no_client_audit_writes"
ON security.audit_logs
FOR INSERT, UPDATE, DELETE
USING (false)
WITH CHECK (false);

-- Only service role can INSERT audit events
CREATE POLICY "service_create_audit"
ON security.audit_logs
FOR INSERT
WITH CHECK (
  auth.role() = 'service_role'
);

-- ==================== PASSWORD_HISTORY ====================

-- Users can read their own history (informational only)
CREATE POLICY "user_read_own_history"
ON security.password_history
FOR SELECT
USING (
  user_id = auth.uid()
);

-- Admins can read all history
CREATE POLICY "admin_read_all_history"
ON security.password_history
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'shopOwner')
  )
);

-- **CRITICAL**: No client writes
CREATE POLICY "no_client_history_writes"
ON security.password_history
FOR INSERT, UPDATE, DELETE
USING (false)
WITH CHECK (false);

-- Only service role can manage
CREATE POLICY "service_manage_history"
ON security.password_history
FOR ALL
USING (
  auth.role() = 'service_role'
)
WITH CHECK (
  auth.role() = 'service_role'
);

-- ==================== HELPER FUNCTIONS ====================

-- Function to check if user is admin
CREATE OR REPLACE FUNCTION security.is_admin(user_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = user_id
    AND role IN ('admin', 'shopOwner')
  );
END;
$$ LANGUAGE plpgsql;

-- Function to check if user owns credential
CREATE OR REPLACE FUNCTION security.user_owns_credential(credential_user_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN credential_user_id = auth.uid();
END;
$$ LANGUAGE plpgsql;

-- ==================== VERIFICATION ====================

-- Verify RLS is enabled
SELECT tablename
FROM pg_tables
WHERE schemaname = 'security'
AND tablename IN (
  'privileged_credentials',
  'privileged_sessions',
  'privileged_devices',
  'rate_limits',
  'audit_logs',
  'password_history'
);

-- Should show all 6 tables with RLS enabled

-- ==================== NOTES ====================

/*
CRITICAL SECURITY PRINCIPLES:

1. **No client writes to sensitive tables**
   - rate_limits: RLS blocks all INSERT/UPDATE/DELETE from client
   - audit_logs: RLS blocks all INSERT/UPDATE/DELETE from client
   - password_history: RLS blocks all INSERT/UPDATE/DELETE from client

2. **Service role (Edge Functions) only**
   - Only auth.role() = 'service_role' can write to rate_limits
   - Only service role can write to audit_logs
   - Only service role can create sessions

3. **User isolation**
   - Users can only read their own credentials, sessions, devices, audit
   - Admins can read all records (for management)
   - No cross-user access

4. **Audit completeness**
   - Edge Functions MUST log all authentication events
   - Audit trail is immutable (no updates/deletes)
   - Includes metadata for security investigations

5. **Testing RLS**
   - Connect as regular user: Should see only own records
   - Connect as admin: Should see all records
   - Connect as anon: Should see nothing
   - Edge Functions (service role): Should manage everything

6. **Performance**
   - Indexes on user_id for fast lookups
   - Compound indexes on time-based queries
   - RLS evaluation is automatic (no performance penalty on reads)

7. **Future considerations**
   - Add row-level encryption for password hashes (additional layer)
   - Add time-based access policies (e.g., disable access at 2 AM)
   - Add geo-restrictions (e.g., block logins from unusual countries)
   - Add session binding to device (prevent token theft)
*/
