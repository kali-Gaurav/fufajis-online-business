const request = require('supertest');
const { getPool } = require('../../db/pool');
const { truncateTables, seedTestData } = require('./setup');
const EVENT_TYPES = require('../../events/eventTypes');
const EventDispatcher = require('../../events/EventDispatcher');

// We must mock auth middleware to inject user roles
jest.mock('../../auth', () => {
  const original = jest.requireActual('../../auth');
  return {
    ...original,
    verifyToken: jest.fn((req, res, next) => {
      const role = req.headers['x-mock-role'];
      const uid = req.headers['x-mock-uid'];
      if (!role || !uid) return res.status(401).json({ success: false });
      req.user = { id: uid, role };
      next();
    }),
  };
});

// Mock external providers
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
jest.mock('../../services/RazorpayService');
jest.mock('../../services/ResendService');
// Mock Event listeners to verify events are dispatched properly
jest.spyOn(EventDispatcher, 'dispatch');

const app = require('../../app'); 
const ROLES = require('../../constants/roles');

describe('End-to-End Order Lifecycle', () => {
  let pool;
  let testData;

  beforeAll(async () => {
    pool = getPool();
    await pool.init();
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    await truncateTables();
    testData = await seedTestData();
  });

  afterAll(async () => {
    await pool.end();
  });

  const getCustomer = () => testData.users.find(u => u.role === ROLES.CUSTOMER);
  const getWarehouse = () => testData.users.find(u => u.role === ROLES.WAREHOUSE);
  const getDispatcher = () => testData.users.find(u => u.role === ROLES.DISPATCHER);
  const getRider = () => testData.users.find(u => u.role === ROLES.RIDER);

  it('completes full order lifecycle: checkout -> picking -> packing -> delivery', async () => {
    const customer = getCustomer();
    const warehouse = getWarehouse();
    const dispatcher = getDispatcher();
    const rider = getRider();
    const product = testData.product;

    // 1. Checkout (Initialize)
    const initRes = await request(app)
      .post('/api/v1/checkout/initialize')
      .set('x-mock-role', ROLES.CUSTOMER)
      .set('x-mock-uid', customer.id)
      .send({
        idempotencyKey: 'test-key-1',
        items: [{ productId: product.id, quantity: 2 }]
      });
    
    expect(initRes.status).toBe(200);
    const sessionId = initRes.body.data.sessionId;

    // 2. Checkout (Confirm with COD)
    const confirmRes = await request(app)
      .post('/api/v1/checkout/confirm')
      .set('x-mock-role', ROLES.CUSTOMER)
      .set('x-mock-uid', customer.id)
      .send({
        sessionId,
        paymentMethod: 'COD'
      });
      
    expect(confirmRes.status).toBe(200);
    const orderId = confirmRes.body.data.orderId;
    
    // Verify EVENT ORDER_CONFIRMED was emitted
    expect(EventDispatcher.dispatch).toHaveBeenCalledWith(
      EVENT_TYPES.ORDER_CONFIRMED,
      expect.objectContaining({ orderId })
    );

    // 3. Warehouse: Get Pending Orders
    const pendingRes = await request(app)
      .get('/api/v1/warehouse/orders/pending')
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);
    
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.data.some(o => o.id === orderId)).toBe(true);

    // 4. Warehouse: Start Picking
    const pickStartRes = await request(app)
      .post(`/api/v1/warehouse/orders/${orderId}/pick/start`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);

    expect(pickStartRes.status).toBe(200);
    const pickListId = pickStartRes.body.data.pickListId;

    // 5. Warehouse: Scan Item
    const scanRes = await request(app)
      .post(`/api/v1/warehouse/pick/${pickListId}/item/${product.id}/scan`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);
      
    expect(scanRes.status).toBe(200);
    expect(scanRes.body.picked_quantity).toBe(1);

    // Scan again for the second item
    await request(app)
      .post(`/api/v1/warehouse/pick/${pickListId}/item/${product.id}/scan`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);

    // 6. Warehouse: Complete Picking
    const pickCompleteRes = await request(app)
      .post(`/api/v1/warehouse/pick/${pickListId}/complete`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);

    expect(pickCompleteRes.status).toBe(200);
    expect(EventDispatcher.dispatch).toHaveBeenCalledWith(
      EVENT_TYPES.ORDER_PICKED,
      expect.objectContaining({ orderId, pickListId })
    );

    // 7. Warehouse: Start Packing
    const packStartRes = await request(app)
      .post(`/api/v1/warehouse/pack/${orderId}/start`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);

    expect(packStartRes.status).toBe(200);

    // 8. Warehouse: Complete Packing
    const packCompleteRes = await request(app)
      .post(`/api/v1/warehouse/pack/${orderId}/complete`)
      .set('x-mock-role', ROLES.WAREHOUSE)
      .set('x-mock-uid', warehouse.id);

    expect(packCompleteRes.status).toBe(200);
    expect(EventDispatcher.dispatch).toHaveBeenCalledWith(
      EVENT_TYPES.ORDER_PACKED,
      expect.objectContaining({ orderId })
    );

    // (The EventListener for ORDER_PACKED should auto-create the Delivery Task)
    // We will wait slightly for the async event handler to create the task, or query DB directly.
    // In Jest, since events are synchronous by default in EventEmitter, the DB should already be updated.
    
    const taskCheck = await pool.query(`SELECT id FROM delivery_tasks WHERE order_id = $1`, [orderId]);
    expect(taskCheck.rows.length).toBe(1);
    const taskId = taskCheck.rows[0].id;

    // 9. Dispatcher: Assign Task
    const assignRes = await request(app)
      .post(`/api/v1/delivery/tasks/${taskId}/assign`)
      .set('x-mock-role', ROLES.DISPATCHER)
      .set('x-mock-uid', dispatcher.id)
      .send({ riderId: rider.id });

    expect(assignRes.status).toBe(200);

    // 10. Rider: Accept Task
    const acceptRes = await request(app)
      .post(`/api/v1/delivery/tasks/${taskId}/accept`)
      .set('x-mock-role', ROLES.RIDER)
      .set('x-mock-uid', rider.id);
      
    expect(acceptRes.status).toBe(200);

    // 11. Rider: Start Navigation
    const startRes = await request(app)
      .post(`/api/v1/delivery/tasks/${taskId}/start`)
      .set('x-mock-role', ROLES.RIDER)
      .set('x-mock-uid', rider.id);
      
    expect(startRes.status).toBe(200);

    // Retrieve OTP from DB to simulate rider viewing it
    const otpRes = await pool.query(`SELECT expected_otp FROM delivery_tasks WHERE id = $1`, [taskId]);
    const expectedOtp = otpRes.rows[0].expected_otp;
    expect(expectedOtp).toBeDefined();

    // 12. Rider: Arrive
    await request(app)
      .post(`/api/v1/delivery/tasks/${taskId}/arrive`)
      .set('x-mock-role', ROLES.RIDER)
      .set('x-mock-uid', rider.id)
      .send({ lat: 10, lng: 20 });

    // 13. Rider: Complete Delivery
    const completeRes = await request(app)
      .post(`/api/v1/delivery/tasks/${taskId}/complete`)
      .set('x-mock-role', ROLES.RIDER)
      .set('x-mock-uid', rider.id)
      .send({
        otp: expectedOtp,
        photoUrl: 'http://test/photo.jpg',
        recipientName: 'Gaurav'
      });
      
    expect(completeRes.status).toBe(200);

    // Verify Final Status
    const finalOrder = await pool.query(`SELECT status FROM orders WHERE id = $1`, [orderId]);
    expect(finalOrder.rows[0].status).toBe('DELIVERED');
  });
});
