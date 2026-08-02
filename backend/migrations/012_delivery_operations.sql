-- Migration: 012_delivery_operations.sql
-- Purpose: Schema for Delivery Operations

BEGIN TRANSACTION;

-- 1. Delivery Tasks
CREATE TABLE IF NOT EXISTS delivery_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'PENDING', -- PENDING, ASSIGNED, IN_TRANSIT, DELIVERED, FAILED
    priority INT DEFAULT 5,
    estimated_duration INT, -- in minutes
    scheduled_start TIMESTAMPTZ,
    scheduled_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Delivery Assignments
CREATE TABLE IF NOT EXISTS delivery_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
    rider_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- 3. Delivery Events (Timeline)
CREATE TABLE IF NOT EXISTS delivery_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL, -- e.g., 'delivery.started', 'delivery.arrived', 'delivery.completed'
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Delivery Proofs
CREATE TABLE IF NOT EXISTS delivery_proofs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
    otp_provided TEXT,
    photo_url TEXT,
    notes TEXT,
    recipient_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Delivery Exceptions
CREATE TABLE IF NOT EXISTS delivery_exceptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES delivery_tasks(id) ON DELETE CASCADE,
    rider_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL, -- e.g., CUSTOMER_UNAVAILABLE, WRONG_ADDRESS, VEHICLE_ISSUE
    resolved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Triggers for updated_at
CREATE TRIGGER trg_delivery_tasks_updated_at BEFORE UPDATE ON delivery_tasks FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER trg_delivery_exceptions_updated_at BEFORE UPDATE ON delivery_exceptions FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

COMMIT;
