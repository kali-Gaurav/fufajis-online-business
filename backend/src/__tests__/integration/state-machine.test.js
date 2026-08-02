const request = require('supertest');
const { getPool } = require('../../db/pool');
const { truncateTables, seedTestData } = require('./setup');

// Mock Auth
jest.mock('../../services/firebaseAdmin', () => ({
  init: jest.fn().mockResolvedValue(true),
  db: () => ({
    collection: () => ({
      doc: () => ({
        get: jest.fn().mockResolvedValue({ exists: false })
      })
    })
  }),
  auth: () => ({})
}));

jest.mock('../../auth', () => {
  const original = jest.requireActual('../../auth');
  return {
    ...original,
    verifyToken: jest.fn((req, res, next) => {
      const role = req.headers['x-mock-role'];
      const uid = req.headers['x-mock-uid'];
      if (!role) return res.status(401).json({ success: false });
      req.user = { id: uid, role };
      next();
    }),
  };
});

const app = require('../../app');
const ROLES = require('../../constants/roles');

describe('State Machine & Edge Cases', () => {
  let pool;
  let testData;

  beforeAll(async () => {
    pool = getPool();
    await pool.init();
  });

  beforeEach(async () => {
    await truncateTables();
    testData = await seedTestData();
  });

  afterAll(async () => {
    await pool.end();
  });

  const getRole = (role) => testData.users.find(u => u.role === role);

  describe('Warehouse Transitions', () => {
    let orderId;

    beforeEach(async () => {
      // Create a raw order manually for testing
      const res = await pool.query(`
        INSERT INTO orders (customer_id, status, total_amount, payment_method)
        VALUES ($1, 'CONFIRMED', 100, 'COD') RETURNING id
      `, [getRole(ROLES.CUSTOMER).id]);
      orderId = res.rows[0].id;
    });

    it('rejects packing if picking is not completed', async () => {
      const warehouse = getRole(ROLES.WAREHOUSE);
      
      const res = await request(app)
        .post(`/api/v1/warehouse/pack/${orderId}/start`)
        .set('x-mock-role', ROLES.WAREHOUSE)
        .set('x-mock-uid', warehouse.id);

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('must have a completed pick list');
    });

    it('rejects starting pick if order is not CONFIRMED', async () => {
      await pool.query(`UPDATE orders SET status = 'PACKED' WHERE id = $1`, [orderId]);
      
      const warehouse = getRole(ROLES.WAREHOUSE);
      const res = await request(app)
        .post(`/api/v1/warehouse/orders/${orderId}/pick/start`)
        .set('x-mock-role', ROLES.WAREHOUSE)
        .set('x-mock-uid', warehouse.id);

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('not in CONFIRMED state');
    });
  });

  describe('Delivery Edge Cases', () => {
    let taskId;
    let orderId;

    beforeEach(async () => {
      const res = await pool.query(`
        INSERT INTO orders (customer_id, status, total_amount, payment_method)
        VALUES ($1, 'PACKED', 100, 'COD') RETURNING id
      `, [getRole(ROLES.CUSTOMER).id]);
      orderId = res.rows[0].id;

      const taskRes = await pool.query(`
        INSERT INTO delivery_tasks (order_id, status, expected_otp) 
        VALUES ($1, 'IN_TRANSIT', '123456') RETURNING id
      `, [orderId]);
      taskId = taskRes.rows[0].id;
    });

    it('rejects delivery completion with invalid OTP', async () => {
      const rider = getRole(ROLES.RIDER);

      const res = await request(app)
        .post(`/api/v1/delivery/tasks/${taskId}/complete`)
        .set('x-mock-role', ROLES.RIDER)
        .set('x-mock-uid', rider.id)
        .send({
          otp: '000000', // Invalid
          recipientName: 'Gaurav'
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid OTP');
    });
    
    it('allows logging an exception', async () => {
      const rider = getRole(ROLES.RIDER);

      const res = await request(app)
        .post(`/api/v1/delivery/tasks/${taskId}/exception`)
        .set('x-mock-role', ROLES.RIDER)
        .set('x-mock-uid', rider.id)
        .send({
          reason: 'CUSTOMER_UNAVAILABLE'
        });

      expect(res.status).toBe(200);

      const check = await pool.query(`SELECT status FROM delivery_tasks WHERE id = $1`, [taskId]);
      expect(check.rows[0].status).toBe('FAILED');
    });
  });
});
