const OrderStatusService = require('../../services/OrderStatusService');
const { admin } = require('../../firestore');
const inventoryService = require('../../services/SupabaseInventoryService');

jest.mock('../../firestore', () => ({
  admin: {
    firestore: jest.fn(),
    firestore: {
      FieldValue: {
        serverTimestamp: jest.fn(() => 'TIMESTAMP'),
        increment: jest.fn((val) => val)
      }
    }
  }
}));

jest.mock('../../services/SupabaseInventoryService', () => ({
  releaseReservedStock: jest.fn()
}));

describe('OrderStateMachine (OrderStatusService)', () => {
  let dbMock;

  beforeEach(() => {
    jest.clearAllMocks();

    dbMock = {
      collection: jest.fn().mockReturnThis(),
      doc: jest.fn().mockReturnThis(),
      get: jest.fn(),
      update: jest.fn(),
      set: jest.fn(),
      where: jest.fn().mockReturnThis()
    };

    admin.firestore = jest.fn(() => dbMock);
    admin.firestore.FieldValue = {
      serverTimestamp: jest.fn(() => 'TIMESTAMP'),
      increment: jest.fn((val) => val)
    };
  });

  it('normalizeStatus should map legacy formats to standard formats', () => {
    expect(OrderStatusService.normalizeStatus('paymentverified')).toBe('payment_verified');
    expect(OrderStatusService.normalizeStatus('outfordelivery')).toBe('out_for_delivery');
    expect(OrderStatusService.normalizeStatus('UNKNOWN')).toBe('pending');
  });

  it('should process refund and update status to REFUNDED', async () => {
    const orderId = 'order-123';
    dbMock.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        items: [{ productId: 'prod-1', quantity: 2 }],
        shopId: 'shop-1',
        paymentMethod: 'wallet',
        customerId: 'user-1',
        totalAmount: 100
      })
    });

    inventoryService.releaseReservedStock.mockResolvedValueOnce(true);

    const result = await OrderStatusService.processRefund(orderId, 'test refund');

    expect(result.success).toBe(true);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledWith('prod-1', 'shop-1', 2);
    expect(dbMock.update).toHaveBeenCalledWith(expect.objectContaining({
      status: 'refunded',
      refundReason: 'test refund'
    }));
  });

  it('should transition to CANCELLED state and release stock', async () => {
    const orderId = 'order-456';
    dbMock.get.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        items: [{ productId: 'prod-2', quantity: 1 }],
        shopId: 'shop-2'
      })
    });

    inventoryService.releaseReservedStock.mockResolvedValueOnce(true);

    const result = await OrderStatusService.cancelOrder(orderId, 'changed mind');

    expect(result.success).toBe(true);
    expect(inventoryService.releaseReservedStock).toHaveBeenCalledWith('prod-2', 'shop-2', 1);
    expect(dbMock.update).toHaveBeenCalledWith(expect.objectContaining({
      status: 'cancelled',
      cancelReason: 'changed mind'
    }));
  });
});
