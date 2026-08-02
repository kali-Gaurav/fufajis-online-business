const { getPool } = require('../../db/pool');

process.env.SUPABASE_URL = 'http://mock-supabase.local';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-key';

/**
 * Helper to truncate all relevant operational tables before/after tests
 * to ensure test isolation.
 */
async function truncateTables() {
  const pool = getPool();
  
  // Disable foreign key checks for truncation (cascade)
  await pool.query(`
    TRUNCATE TABLE 
      users,
      user_addresses,
      products,
      inventory,
      inventory_reservations,
      checkout_sessions,
      orders,
      order_items,
      payments,
      pick_lists,
      pick_list_items,
      packing_sessions,
      delivery_tasks,
      delivery_assignments,
      delivery_events,
      delivery_proofs,
      delivery_exceptions
    CASCADE;
  `);
}

/**
 * Creates mock users and products for tests
 */
async function seedTestData() {
  const pool = getPool();
  
  // Insert Users
  const userRes = await pool.query(`
    INSERT INTO users (id, phone_number, email, role) VALUES 
    ('00000000-0000-0000-0000-000000000001', '+919999999991', 'customer@example.com', 'CUSTOMER'),
    ('00000000-0000-0000-0000-000000000002', '+919999999992', 'warehouse@example.com', 'WAREHOUSE'),
    ('00000000-0000-0000-0000-000000000003', '+919999999993', 'dispatcher@example.com', 'DISPATCHER'),
    ('00000000-0000-0000-0000-000000000004', '+919999999994', 'rider@example.com', 'RIDER'),
    ('00000000-0000-0000-0000-000000000005', '+919999999995', 'admin@example.com', 'ADMIN')
    RETURNING id, role
  `);

  // Insert Mock Product
  const prodRes = await pool.query(`
    INSERT INTO products (id, name, description, unit_price, mrp, category) VALUES 
    ('11111111-1111-1111-1111-111111111111', 'Mock Product 1', 'Test', 100.00, 120.00, 'Test')
    RETURNING id
  `);

  // Insert Inventory
  await pool.query(`
    INSERT INTO inventory (product_id, available_quantity) VALUES 
    ('11111111-1111-1111-1111-111111111111', 50)
  `);

  return {
    users: userRes.rows,
    product: prodRes.rows[0]
  };
}

module.exports = {
  truncateTables,
  seedTestData
};

test('setup file', () => {
  expect(true).toBe(true);
});
