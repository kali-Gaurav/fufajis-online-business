const DeliveryStateMachine = require('../DeliveryStateMachine');
const EventDispatcher = require('../../events/EventDispatcher');

// Mock dbClient
const mockClient = {
  query: jest.fn()
};

// Mock EventDispatcher
jest.mock('../../events/EventDispatcher', () => ({
  dispatch: jest.fn()
}));

describe('DeliveryStateMachine', () => {
  
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const STATES = DeliveryStateMachine.getStates();

  describe('Valid Transitions', () => {
    it('should allow PENDING_ASSIGNMENT -> ASSIGNED', async () => {
      // Mock the SELECT query to return the current state
      mockClient.query.mockResolvedValueOnce({
        rows: [{ status: STATES.PENDING_ASSIGNMENT, order_id: 'order-123' }]
      });

      // Mock the UPDATE queries
      mockClient.query.mockResolvedValueOnce({ rows: [] }); // delivery_tasks
      mockClient.query.mockResolvedValueOnce({ rows: [] }); // orders
      mockClient.query.mockResolvedValueOnce({ rows: [] }); // delivery_events

      const result = await DeliveryStateMachine.transition(mockClient, 'task-1', STATES.ASSIGNED, { riderId: 'rider-1' });

      expect(result.success).toBe(true);
      expect(result.newState).toBe(STATES.ASSIGNED);
      expect(mockClient.query).toHaveBeenCalledTimes(4); // 1 select, 2 updates, 1 insert
      expect(EventDispatcher.dispatch).toHaveBeenCalled();
    });

    it('should allow PICKED_UP -> IN_TRANSIT', async () => {
      mockClient.query.mockResolvedValueOnce({
        rows: [{ status: STATES.PICKED_UP, order_id: 'order-123' }]
      });

      mockClient.query.mockResolvedValueOnce({ rows: [] }); 
      mockClient.query.mockResolvedValueOnce({ rows: [] }); 
      mockClient.query.mockResolvedValueOnce({ rows: [] }); 

      const result = await DeliveryStateMachine.transition(mockClient, 'task-1', STATES.IN_TRANSIT);

      expect(result.success).toBe(true);
      expect(result.newState).toBe(STATES.IN_TRANSIT);
    });
  });

  describe('Invalid Transitions', () => {
    it('should reject DELIVERED -> ASSIGNED', async () => {
      mockClient.query.mockResolvedValueOnce({
        rows: [{ status: STATES.DELIVERED, order_id: 'order-123' }]
      });

      await expect(
        DeliveryStateMachine.transition(mockClient, 'task-1', STATES.ASSIGNED)
      ).rejects.toThrow('Invalid transition: Cannot move from delivered to assigned');

      // Only the first SELECT should have been called
      expect(mockClient.query).toHaveBeenCalledTimes(1);
      expect(EventDispatcher.dispatch).not.toHaveBeenCalled();
    });

    it('should reject FAILED -> IN_TRANSIT', async () => {
      mockClient.query.mockResolvedValueOnce({
        rows: [{ status: STATES.FAILED, order_id: 'order-123' }]
      });

      await expect(
        DeliveryStateMachine.transition(mockClient, 'task-1', STATES.IN_TRANSIT)
      ).rejects.toThrow('Invalid transition: Cannot move from failed to in_transit');
    });
  });

  describe('Edge Cases', () => {
    it('should throw error if task does not exist', async () => {
      mockClient.query.mockResolvedValueOnce({
        rows: []
      });

      await expect(
        DeliveryStateMachine.transition(mockClient, 'invalid-task', STATES.ASSIGNED)
      ).rejects.toThrow('Task invalid-task not found');
    });
  });
});
