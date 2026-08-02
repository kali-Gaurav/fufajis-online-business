-- Privileged Authentication Schema for Fufaji
-- Source of truth: PostgreSQL
-- Business logic: Supabase Edge Functions
-- Cache/Rate limiting: Redis
-- UI sync: Firestore (read-only)

-- Create security schema for isolation
CREATE SCHEMA IF NOT EXISTS security;

-- 1. Privileged Credentials Table
CREATE TABLE IF NOT EXISTS security.privileged_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL, -- 'admin', 'shopOwner', 'employee', 'deliveryAgent'

  -- Password management
  password_hash TEXT NOT NULL, -- pbkdf2$sha256$10000$salt$hash
  password_hash_algorithm TEXT DEFAULT 'pbkdf2-sha256-10000',

  -- Status tracking
  status TEXT DEFAULT 'active', -- 'active', 'revoked', 'expired'
  is_first_login BOOLEAN DEFAULT true,
  requires_password_change BOOLEAN DEFAULT false,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by TEXT, -- Admin user_id who created this
  revoked_at TIMESTAMP WITH TIME ZONE,
  revoked_by TEXT, -- Admin user_id who revoked
  last_password_change_at TIMESTAMP WITH TIME ZONE,
  last_login_at TIMESTAMP WITH TIME ZONE,

  -- Expiration
  password_expires_at TIMESTAMP WITH TIME ZONE,
  max_password_age_days INT DEFAULT 90,

  -- Password history (prevent reuse)
  password_history TEXT[] DEFAULT '{}', -- Array of previous hashes
  max_password_history INT DEFAULT 10,

  -- Admin approval
  requires_admin_approval BOOLEAN DEFAULT false,
  admin_approval_at TIMESTAMP WITH TIME ZONE,
  approved_by TEXT,

  CONSTRAINT valid_status CHECK (status IN ('active', 'revoked', 'expired')),
  CONSTRAINT valid_role CHECK (role IN ('admin', 'shopOwner', 'employee', 'deliveryAgent')),
  UNIQUE(user_id)
);

CREATE INDEX idx_privileged_credentials_user_id ON security.privileged_credentials(user_id);
CREATE INDEX idx_privileged_credentials_email ON security.privileged_credentials(email);
CREATE INDEX idx_privileged_credentials_status ON security.privileged_credentials(status);

-- 2. Privileged Sessions Table
CREATE TABLE IF NOT EXISTS security.privileged_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,

  -- Session token (stored as hash only)
  token_hash TEXT NOT NULL, -- SHA256(random_token)
  refresh_token_hash TEXT, -- For token rotation

  -- Session lifecycle
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

  -- Idle vs absolute timeout
  idle_timeout_minutes INT DEFAULT 30,
  absolute_timeout_minutes INT DEFAULT 1440, -- 24 hours

  -- Device info
  device_id TEXT,
  device_fingerprint TEXT,
  ip_address TEXT,
  user_agent TEXT,
  app_version TEXT,
  platform TEXT, -- 'ios', 'android', 'web'
  os_version TEXT,

  -- Device trust
  is_remembered_device BOOLEAN DEFAULT false,
  device_trusted_at TIMESTAMP WITH TIME ZONE,

  -- Session state
  is_active BOOLEAN DEFAULT true,

  -- Correlation
  correlation_id TEXT, -- For tracing requests
  request_id TEXT,

  CONSTRAINT session_active_or_not CHECK (is_active IN (true, false))
);

CREATE INDEX idx_privileged_sessions_user_id ON security.privileged_sessions(user_id);
CREATE INDEX idx_privileged_sessions_expires_at ON security.privileged_sessions(expires_at);
CREATE INDEX idx_privileged_sessions_is_active ON security.privileged_sessions(is_active);
CREATE INDEX idx_privileged_sessions_device_id ON security.privileged_sessions(device_id);

-- 3. Privileged Devices Table
CREATE TABLE IF NOT EXISTS security.privileged_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,

  -- Device identification
  device_fingerprint TEXT NOT NULL,
  device_id TEXT,
  device_name TEXT,
  device_model TEXT,

  -- OS info
  platform TEXT, -- 'ios', 'android', 'web'
  os_version TEXT,
  app_version TEXT,

  -- Trust status
  is_trusted BOOLEAN DEFAULT false,
  is_revoked BOOLEAN DEFAULT false,
  trusted_at TIMESTAMP WITH TIME ZONE,
  revoked_at TIMESTAMP WITH TIME ZONE,

  -- History
  registered_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  last_seen_at TIMESTAMP WITH TIME ZONE,
  last_ip_address TEXT,

  -- Security
  public_key TEXT, -- For future device verification
  security_score INT DEFAULT 0, -- Device risk score

  CONSTRAINT device_trust_or_revoked CHECK (
    (is_trusted = false AND is_revoked = false) OR
    (is_trusted = true AND is_revoked = false) OR
    (is_trusted = false AND is_revoked = true)
  )
);

CREATE INDEX idx_privileged_devices_user_id ON security.privileged_devices(user_id);
CREATE INDEX idx_privileged_devices_fingerprint ON security.privileged_devices(device_fingerprint);
CREATE INDEX idx_privileged_devices_is_trusted ON security.privileged_devices(is_trusted);

-- 4. Rate Limits Table (durable state, ephemeral in Redis)
CREATE TABLE IF NOT EXISTS security.rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,

  -- Attempt tracking
  failed_attempts INT DEFAULT 0,
  last_failed_attempt_at TIMESTAMP WITH TIME ZONE,
  last_successful_attempt_at TIMESTAMP WITH TIME ZONE,

  -- Lockout state
  locked_until TIMESTAMP WITH TIME ZONE,
  lock_reason TEXT,
  lock_applied_by TEXT, -- 'auto' or admin user_id

  -- Cooldown state
  cooldown_until TIMESTAMP WITH TIME ZONE,

  -- Admin approval
  requires_admin_approval BOOLEAN DEFAULT false,

  -- Window tracking
  window_start_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  window_attempt_count INT DEFAULT 0,

  -- History
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

  UNIQUE(user_id)
);

CREATE INDEX idx_rate_limits_user_id ON security.rate_limits(user_id);
CREATE INDEX idx_rate_limits_locked_until ON security.rate_limits(locked_until);

-- 5. Audit Logs Table
CREATE TABLE IF NOT EXISTS security.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Event info
  event_type TEXT NOT NULL, -- PASSWORD_CREATED, LOGIN_SUCCESS, LOGIN_FAILED, etc.
  status TEXT NOT NULL, -- 'success', 'failed', 'blocked'

  -- Subject
  user_id TEXT NOT NULL,
  email TEXT,
  role TEXT,

  -- Actor (who performed the action)
  actor_id TEXT, -- NULL for user self-actions, admin user_id for admin actions
  actor_role TEXT,

  -- Context
  ip_address TEXT,
  user_agent TEXT,
  device_id TEXT,
  device_fingerprint TEXT,

  -- Operational metadata
  platform TEXT,
  app_version TEXT,
  os_version TEXT,
  country TEXT, -- Geo-location from IP
  timezone TEXT,

  -- Request tracking
  request_id TEXT,
  correlation_id TEXT,

  -- Reason / Details
  reason TEXT, -- 'incorrect_password', 'rate_limit_exceeded', 'account_locked', etc.
  error_code TEXT,

  -- Rich metadata
  metadata JSONB, -- {failed_attempts: 3, lock_duration_minutes: 15, ...}

  -- Duration
  duration_ms INT, -- Time taken for operation

  -- Timestamp
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

  CONSTRAINT valid_event_type CHECK (event_type IN (
    'PASSWORD_CREATED', 'PASSWORD_CHANGED', 'PASSWORD_RESET', 'PASSWORD_REVOKED',
    'PASSWORD_EXPIRED', 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED',
    'ACCOUNT_UNLOCKED', 'SESSION_CREATED', 'SESSION_EXPIRED', 'SESSION_TERMINATED',
    'DEVICE_REGISTERED', 'DEVICE_REVOKED', 'DEVICE_TRUSTED', 'ADMIN_OVERRIDE'
  )),
  CONSTRAINT valid_status CHECK (status IN ('success', 'failed', 'blocked'))
);

CREATE INDEX idx_audit_logs_user_id ON security.audit_logs(user_id);
CREATE INDEX idx_audit_logs_event_type ON security.audit_logs(event_type);
CREATE INDEX idx_audit_logs_created_at ON security.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_actor_id ON security.audit_logs(actor_id);
CREATE INDEX idx_audit_logs_status ON security.audit_logs(status);

-- 6. Password History Table
CREATE TABLE IF NOT EXISTS security.password_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,

  password_hash TEXT NOT NULL,
  password_hash_algorithm TEXT DEFAULT 'pbkdf2-sha256-10000',

  changed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  changed_by TEXT, -- self or admin user_id

  reason TEXT, -- 'initial', 'manual', 'reset', 'expiration'

  -- Retention
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_password_history_user_id ON security.password_history(user_id);
CREATE INDEX idx_password_history_changed_at ON security.password_history(changed_at DESC);

-- Enable RLS
ALTER TABLE security.privileged_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE security.privileged_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE security.privileged_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE security.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE security.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security.password_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies (to be implemented with auth context)
-- These will be set up in the RLS policies file

-- Triggers for audit trail
CREATE OR REPLACE FUNCTION security.log_privileged_credential_change()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    INSERT INTO security.audit_logs (
      event_type, status, user_id, email, reason, metadata, created_at
    ) VALUES (
      'PASSWORD_CHANGED',
      'success',
      NEW.user_id,
      NEW.email,
      'password_update',
      jsonb_build_object(
        'previous_update': OLD.updated_at,
        'new_update': NEW.updated_at
      ),
      now()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_log_credential_change
AFTER UPDATE ON security.privileged_credentials
FOR EACH ROW
WHEN (OLD.password_hash IS DISTINCT FROM NEW.password_hash)
EXECUTE FUNCTION security.log_privileged_credential_change();

-- Function to clean up expired sessions
CREATE OR REPLACE FUNCTION security.cleanup_expired_sessions()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INT;
BEGIN
  DELETE FROM security.privileged_sessions
  WHERE expires_at < now() OR (is_active = false AND created_at < now() - INTERVAL '7 days');

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Grant permissions (adjust based on your auth setup)
-- GRANT SELECT, INSERT ON security.privileged_credentials TO authenticated;
-- GRANT SELECT ON security.audit_logs TO authenticated;

COMMIT;
