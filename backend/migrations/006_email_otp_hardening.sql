-- ============================================================================
-- Migration: Add constraints and partial indexes for Email OTP hardening
-- ============================================================================

-- 1. Add constraints for data integrity
ALTER TABLE email_verifications
  ADD CONSTRAINT chk_attempts_positive CHECK (attempts >= 0),
  ADD CONSTRAINT chk_expires_after_created CHECK (expires_at > created_at),
  ADD CONSTRAINT chk_consumed_after_created CHECK (consumed_at IS NULL OR consumed_at >= created_at);

-- 2. Drop the old unique constraint (which was just UNIQUE (email, purpose))
ALTER TABLE email_verifications DROP CONSTRAINT IF EXISTS unique_email_purpose;

-- 3. Add partial unique index: only one active OTP per email and purpose
CREATE UNIQUE INDEX idx_unique_active_otp ON email_verifications (email, purpose)
WHERE consumed_at IS NULL AND verified = false;
