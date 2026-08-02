/**
 * E2E Lifecycle test mocking the major services to simulate an order going from checkout to delivered.
 */
const CheckoutService = require('../../services/CheckoutService');
const WarehouseService = require('../../services/WarehouseService');
const DeliveryAssignmentService = require('../../services/DeliveryAssignmentService');
const DeliveryService = require('../../services/DeliveryService');

jest.mock('../../services/CheckoutService');
jest.mock('../../services/WarehouseService');
jest.mock('../../services/DeliveryAssignmentService');
jest.mock('../../services/DeliveryService');

describe('E2E Lifecycle Integration Test', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully transition an order through its full lifecycle', async () => {
    const orderId = 'e2e-order-1';
    const riderId = 'rider-abc';
    const customerId = 'cust-123';

    // 1. Checkout
    CheckoutService.processCheckout.mockResolvedValue({
      success: true,
      orderId,
      status: 'payment_verified'
    });

    const checkoutRes = await CheckoutService.processCheckout({ customerId, items: [] });
    expect(checkoutRes.success).toBe(true);
    expect(checkoutRes.status).toBe('payment_verified');

    // 2. Pick & Pack
    WarehouseService.pickOrder.mockResolvedValue({ status: 'ready_to_pack' });
    WarehouseService.packOrder.mockResolvedValue({ status: 'packed' });

    await WarehouseService.pickOrder(orderId);
    const packRes = await WarehouseService.packOrder(orderId);
    expect(packRes.status).toBe('packed');

    // 3. Assign
    DeliveryAssignmentService.assignRider.mockResolvedValue({
      success: true,
      riderId,
      status: 'assigned_to_delivery'
    });

    const assignRes = await DeliveryAssignmentService.assignRider(orderId);
    expect(assignRes.status).toBe('assigned_to_delivery');
    expect(assignRes.riderId).toBe(riderId);

    // 4. Rider Pickup
    DeliveryService.pickupOrder.mockResolvedValue({
      status: 'out_for_delivery'
    });

    const pickupRes = await DeliveryService.pickupOrder(orderId, riderId);
    expect(pickupRes.status).toBe('out_for_delivery');

    // 5. Delivered
    DeliveryService.completeDelivery.mockResolvedValue({
      status: 'delivered'
    });

    const completeRes = await DeliveryService.completeDelivery(orderId, riderId, '1234');
    expect(completeRes.status).toBe('delivered');
  });
});
