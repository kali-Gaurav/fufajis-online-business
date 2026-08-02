-- Migration: 010_checkout_hardening.sql
-- Purpose: Add strict constraints and idempotency features to the checkout flow.

BEGIN TRANSACTION;

-- 1. Enforce strict 1:1 relationship between orders and checkout sessions.
-- This ensures multiple webhooks or retries cannot spawn duplicate orders for the same cart.
ALTER TABLE orders 
ADD CONSTRAINT unique_checkout_session UNIQUE (checkout_session_id);

-- 2. Add idempotency_key to checkout_sessions to prevent double-charging on network retries.
ALTER TABLE checkout_sessions
ADD COLUMN idempotency_key UUID UNIQUE;

-- 3. Prevent processing the same Razorpay payment twice.
ALTER TABLE payments
ADD CONSTRAINT unique_provider_payment UNIQUE (provider_payment_id);

-- 4. Create cron_job_health table for operational visibility.
CREATE TABLE IF NOT EXISTS cron_job_health (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_name TEXT UNIQUE NOT NULL,
    last_run_at TIMESTAMPTZ,
    last_status TEXT, -- 'SUCCESS', 'FAILURE'
    last_duration_ms INT,
    last_error TEXT,
    retry_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger for updated_at on cron_job_health
CREATE TRIGGER trg_cron_job_health_updated_at BEFORE UPDATE ON cron_job_health FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

COMMIT;
