-- ============================================================================
-- Migration: Create email_verifications table
-- ============================================================================
-- Stores OTP hashes and verification state for email-based authentication
-- OTPs are hashed with Argon2 before storage (never stored in plain text)
-- ============================================================================

CREATE TABLE IF NOT EXISTS email_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  purpose VARCHAR(50) NOT NULL CHECK (purpose IN ('signup', 'login', 'password_reset', 'email_verification')),
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

  -- Unique constraint: only one active OTP per email and purpose
  CONSTRAINT unique_email_purpose UNIQUE (email, purpose)
);

-- Index for fast lookups by email + purpose
CREATE INDEX idx_email_verifications_email_purpose ON email_verifications(email, purpose);

-- Index for cleanup of expired records
CREATE INDEX idx_email_verifications_expires_at ON email_verifications(expires_at);

-- Trigger to update updated_at on every change
CREATE OR REPLACE FUNCTION update_email_verifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_email_verifications_timestamp
BEFORE UPDATE ON email_verifications
FOR EACH ROW
EXECUTE FUNCTION update_email_verifications_updated_at();

-- ============================================================================
-- Security Notes:
-- ============================================================================
-- 1. otp_hash is stored (never plain OTP)
-- 2. Verification is done with argon2.verify() in application code
-- 3. Expired records should be cleaned up by a background job
-- 4. Max 5 attempts per OTP (enforced in application)
-- 5. 60-second cooldown between requests (enforced in Redis)
-- ============================================================================
