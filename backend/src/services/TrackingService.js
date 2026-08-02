const pool = require('../db/pool');

class TrackingService {
  /**
   * Get complete order tracking information
   */
  async getOrderTracking(orderId, customerId) {
    // 1. Fetch Order and Customer data
    // Ensure the customer requesting is the owner of the order
    const orderResult = await pool.query(`
      SELECT o.*, c.first_name, c.last_name, c.phone 
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      WHERE o.id = $1 AND o.customer_id = $2
    `, [orderId, customerId]);

    if (orderResult.rows.length === 0) {
      throw new Error('Order not found or unauthorized');
    }

    const order = orderResult.rows[0];

    // 2. Fetch Delivery task (if any)
    const deliveryResult = await pool.query(`
      SELECT d.*, r.first_name as rider_name, r.phone as rider_phone
      FROM deliveries d
      LEFT JOIN customers r ON d.rider_id = r.id
      WHERE d.order_id = $1
      ORDER BY d.created_at DESC
      LIMIT 1
    `, [orderId]);

    const delivery = deliveryResult.rows[0] || null;

    // 3. Construct response objects
    const timeline = this._buildTimeline(order, delivery);
    const eta = this._calculateETA(order, delivery);
    const actions = this._determineActions(order, delivery);
    const otpRequired = this._determineOtpPolicy(order);
    const displayStatus = this._getDisplayStatus(order.status);

    return {
      order: {
        id: order.id,
        orderNumber: order.order_number,
        status: order.status,
        displayStatus,
        totalAmount: order.total_amount,
        createdAt: order.created_at,
        items: order.items
      },
      timeline,
      delivery: delivery ? {
        id: delivery.id,
        status: delivery.status,
        currentLat: delivery.current_lat,
        currentLng: delivery.current_lng
      } : null,
      rider: (delivery && delivery.rider_name) ? {
        name: delivery.rider_name,
        phone: 'masked', // Hide personal data as requested
        vehicle: 'Bike' // Hardcoded for MVP, can pull from rider profile later
      } : null,
      eta,
      actions,
      otpRequired
    };
  }

  /**
   * Project timeline dynamically from timestamps and state
   */
  _buildTimeline(order, delivery) {
    const timeline = [];
    
    // 1. Order Confirmed
    timeline.push({
      title: 'Order Confirmed',
      completed: true, // If order exists, it's confirmed
      completedAt: order.created_at
    });

    // 2. Picking
    const isPicking = ['preparing', 'ready', 'assigned', 'picked_up', 'delivered'].includes(order.status);
    // There isn't a specific picking_started_at timestamp in schema, so we rely on status history logic or updated_at
    timeline.push({
      title: 'Being Prepared',
      completed: isPicking,
      completedAt: isPicking ? (order.updated_at || order.created_at) : null
    });

    // 3. Packed
    const isPacked = ['ready', 'assigned', 'picked_up', 'delivered'].includes(order.status);
    timeline.push({
      title: 'Packed',
      completed: isPacked,
      completedAt: isPacked ? (order.updated_at) : null
    });

    // 4. Rider Assigned
    const isAssigned = delivery && delivery.assigned_at != null;
    timeline.push({
      title: 'Rider Assigned',
      completed: isAssigned,
      completedAt: isAssigned ? delivery.assigned_at : null
    });

    // 5. Out for Delivery
    const isOut = delivery && delivery.picked_up_at != null;
    timeline.push({
      title: 'Out for Delivery',
      completed: isOut,
      completedAt: isOut ? delivery.picked_up_at : null
    });

    // 6. Arriving Soon
    const isArriving = delivery && delivery.status === 'in_transit'; // Approximation
    timeline.push({
      title: 'Arriving Soon',
      completed: isArriving || (delivery && delivery.delivered_at != null),
      completedAt: null // We don't have a specific timestamp for 'arriving'
    });

    // 7. Delivered
    const isDelivered = order.status === 'delivered';
    timeline.push({
      title: 'Delivered',
      completed: isDelivered,
      completedAt: order.delivered_at
    });

    return timeline;
  }

  /**
   * Calculate ETA dynamically based on current status
   */
  _calculateETA(order, delivery) {
    let remainingMinutes = 45;
    
    if (order.status === 'delivered') remainingMinutes = 0;
    else if (delivery && delivery.status === 'in_transit') remainingMinutes = 10;
    else if (delivery && delivery.assigned_at) remainingMinutes = 15;
    else if (order.status === 'ready') remainingMinutes = 20;
    else if (order.status === 'preparing') remainingMinutes = 35;
    
    const now = new Date();
    const estimatedArrival = new Date(now.getTime() + remainingMinutes * 60000);

    return {
      estimatedArrival: estimatedArrival.toISOString(),
      remainingMinutes,
      confidence: 'medium'
    };
  }

  /**
   * Actions customer is allowed to take
   */
  _determineActions(order, delivery) {
    return {
      canCancel: ['pending', 'confirmed'].includes(order.status),
      canContactSupport: true,
      canReorder: order.status === 'delivered',
      canDownloadInvoice: ['ready', 'assigned', 'picked_up', 'delivered'].includes(order.status)
    };
  }

  /**
   * OTP Policy
   */
  _determineOtpPolicy(order) {
    // Backend policy: Future rules can go here (e.g. COD -> true, High value -> true)
    // For MVP, always require OTP to ensure secure handover.
    return true; 
  }

  /**
   * Map database enums to customer-friendly labels
   */
  _getDisplayStatus(status) {
    const map = {
      'pending': 'Order Placed',
      'confirmed': 'Order Confirmed',
      'preparing': 'Preparing for delivery',
      'ready': 'Packed and Ready',
      'assigned': 'Rider Assigned',
      'picked_up': 'Out for Delivery',
      'delivered': 'Delivered',
      'cancelled': 'Cancelled'
    };
    return map[status] || status;
  }
}

module.exports = new TrackingService();
