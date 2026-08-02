const request = require('supertest');
const express = require('express');
const { requireRole, verifyToken } = require('../../auth');
const ROLES = require('../../constants/roles');
const warehouseRoutes = require('../../routes/warehouse');
const deliveryRoutes = require('../../routes/delivery');

jest.mock('../../services/firebaseAdmin', () => ({
  db: () => ({
    collection: () => ({
      doc: () => ({
        get: jest.fn().mockResolvedValue({ exists: false })
      })
    })
  }),
  auth: () => ({})
}));

// Mock verifyToken to inject user roles for testing
jest.mock('../../auth', () => {
  const originalModule = jest.requireActual('../../auth');
  return {
    ...originalModule,
    verifyToken: jest.fn((req, res, next) => {
      // In tests, we pass the desired role via a header
      const role = req.headers['x-mock-role'];
      if (!role) {
        return res.status(401).json({ success: false, error: 'unauthenticated' });
      }
      req.user = { id: 'mock-uuid', role };
      next();
    }),
  };
});

const app = express();
app.use(express.json());
app.use('/api/v1/warehouse', warehouseRoutes);
app.use('/api/v1/delivery', deliveryRoutes);

describe('RBAC Middleware Validation', () => {

  describe('Warehouse Routes', () => {
    const route = '/api/v1/warehouse/orders/pending';
    
    it('allows WAREHOUSE role', async () => {
      const res = await request(app).get(route).set('x-mock-role', ROLES.WAREHOUSE);
      // It might fail in DB, but it shouldn't return 403
      expect(res.status).not.toBe(403);
      expect(res.status).not.toBe(401);
    });

    it('allows ADMIN role', async () => {
      const res = await request(app).get(route).set('x-mock-role', ROLES.ADMIN);
      expect(res.status).not.toBe(403);
    });

    it('blocks CUSTOMER role', async () => {
      const res = await request(app).get(route).set('x-mock-role', ROLES.CUSTOMER);
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('permission-denied');
    });

    it('blocks RIDER role', async () => {
      const res = await request(app).get(route).set('x-mock-role', ROLES.RIDER);
      expect(res.status).toBe(403);
    });
  });

  describe('Delivery Routes', () => {
    const dispatchRoute = '/api/v1/delivery/tasks/test-task/assign';
    const riderRoute = '/api/v1/delivery/tasks/test-task/accept';

    it('allows DISPATCHER to assign tasks', async () => {
      const res = await request(app).post(dispatchRoute).set('x-mock-role', ROLES.DISPATCHER).send({ riderId: 'test' });
      expect(res.status).not.toBe(403);
    });

    it('blocks RIDER from assigning tasks', async () => {
      const res = await request(app).post(dispatchRoute).set('x-mock-role', ROLES.RIDER).send({ riderId: 'test' });
      expect(res.status).toBe(403);
    });

    it('allows RIDER to accept tasks', async () => {
      const res = await request(app).post(riderRoute).set('x-mock-role', ROLES.RIDER).send({});
      expect(res.status).not.toBe(403);
    });

    it('blocks DISPATCHER from accepting tasks', async () => {
      const res = await request(app).post(riderRoute).set('x-mock-role', ROLES.DISPATCHER).send({});
      expect(res.status).toBe(403);
    });
  });

  it('blocks unauthenticated requests', async () => {
    const res = await request(app).get('/api/v1/warehouse/orders/pending');
    expect(res.status).toBe(401);
  });
});
