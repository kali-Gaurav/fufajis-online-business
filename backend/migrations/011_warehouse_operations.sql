-- Migration: 011_warehouse_operations.sql
-- Purpose: Schema for Picking, Packing, and Warehouse Operations

BEGIN TRANSACTION;

-- 1. Pick Lists
CREATE TABLE IF NOT EXISTS pick_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL, -- the picker
    status TEXT DEFAULT 'PENDING', -- PENDING, PICKING, COMPLETED
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Pick List Items
CREATE TABLE IF NOT EXISTS pick_list_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pick_list_id UUID NOT NULL REFERENCES pick_lists(id) ON DELETE CASCADE,
    product_id UUID NOT NULL,
    expected_quantity INT NOT NULL CHECK (expected_quantity > 0),
    picked_quantity INT DEFAULT 0 CHECK (picked_quantity >= 0 AND picked_quantity <= expected_quantity),
    status TEXT DEFAULT 'PENDING', -- PENDING, PICKED, OUT_OF_STOCK, PARTIALLY_PICKED
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Packing Sessions
CREATE TABLE IF NOT EXISTS packing_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    packer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'PACKING', -- PACKING, VERIFIED, READY_FOR_DISPATCH
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Triggers for updated_at
CREATE TRIGGER trg_pick_lists_updated_at BEFORE UPDATE ON pick_lists FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER trg_pick_list_items_updated_at BEFORE UPDATE ON pick_list_items FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
CREATE TRIGGER trg_packing_sessions_updated_at BEFORE UPDATE ON packing_sessions FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

COMMIT;
