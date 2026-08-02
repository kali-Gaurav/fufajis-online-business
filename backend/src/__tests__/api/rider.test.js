const request = require('supertest');
const express = require('express');

// Mock middlewares
jest.mock('../../auth', () => ({
  verifyToken: (req, res, next) => {
    req.user = { id: 123, role: 'rider' };
    next();
  },
  requireRole: () => (req, res, next) => next()
}));

// Mock DeliveryService
const DeliveryService = require('../../services/DeliveryService');
jest.mock('../../services/DeliveryService', () => ({
  getRiderTasks: jest.fn(),
  acceptTask: jest.fn(),
  completeDelivery: jest.fn()
}));

const riderRoutes = require('../../routes/rider');

const app = express();
app.use(express.json());
app.use('/api/v1/rider', riderRoutes);

describe('Rider API Routes', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('GET /api/v1/rider/tasks - should fetch tasks for the rider', async () => {
    DeliveryService.getRiderTasks.mockResolvedValue([{ id: 'task-1' }]);
    
    const response = await request(app).get('/api/v1/rider/tasks');
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([{ id: 'task-1' }]);
    expect(DeliveryService.getRiderTasks).toHaveBeenCalledWith(123);
  });

  it('POST /api/v1/rider/tasks/:id/accept - should accept a task', async () => {
    DeliveryService.acceptTask.mockResolvedValue({ id: 'task-1', status: 'accepted' });
    
    const response = await request(app).post('/api/v1/rider/tasks/task-1/accept');
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('accepted');
    expect(DeliveryService.acceptTask).toHaveBeenCalledWith('task-1', 123);
  });

  it('POST /api/v1/rider/tasks/:id/complete - should complete delivery with otp', async () => {
    DeliveryService.completeDelivery.mockResolvedValue({ id: 'task-1', status: 'delivered' });
    
    const response = await request(app)
      .post('/api/v1/rider/tasks/task-1/complete')
      .send({ otp: '1234', notes: 'Left at door' });
    
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('delivered');
    expect(DeliveryService.completeDelivery).toHaveBeenCalledWith('task-1', 123, '1234', undefined, 'Left at door', undefined);
  });
});
