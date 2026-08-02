-- ============================================================================
-- Migration: Add Auth Audit Logs & Improve Email Verifications
-- ============================================================================

-- 1. Add fields to email_verifications table
ALTER TABLE email_verifications 
  ADD COLUMN consumed_at TIMESTAMP,
  ADD COLUMN created_ip INET,
  ADD COLUMN device_id TEXT,
  ADD COLUMN user_agent TEXT;

-- 2. Create auth_audit_logs table
CREATE TABLE IF NOT EXISTS auth_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    email TEXT,
    event_type TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    device_id TEXT,
    success BOOLEAN,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Indexes for fast querying of audit logs
CREATE INDEX IF NOT EXISTS idx_auth_audit_email ON auth_audit_logs(email);
CREATE INDEX IF NOT EXISTS idx_auth_audit_created ON auth_audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_auth_audit_event ON auth_audit_logs(event_type);
