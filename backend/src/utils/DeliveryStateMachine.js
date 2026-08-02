const EventDispatcher = require('../events/EventDispatcher');
const EVENT_TYPES = require('../events/eventTypes');

// Define Delivery States explicitly
const STATES = {
  PENDING_ASSIGNMENT: 'pending_assignment',
  ASSIGNED: 'assigned',
  ACCEPTED: 'accepted',
  READY_TO_PICKUP: 'ready_to_pickup',
  PICKED_UP: 'picked_up',
  IN_TRANSIT: 'in_transit',
  ARRIVED: 'arrived',
  DELIVERED: 'delivered',
  FAILED: 'failed',
  CANCELLED: 'cancelled'
};

// Define valid state transitions
const VALID_TRANSITIONS = {
  [STATES.PENDING_ASSIGNMENT]: [STATES.ASSIGNED, STATES.CANCELLED],
  [STATES.ASSIGNED]: [STATES.ACCEPTED, STATES.PENDING_ASSIGNMENT, STATES.CANCELLED],
  [STATES.ACCEPTED]: [STATES.READY_TO_PICKUP, STATES.PENDING_ASSIGNMENT, STATES.CANCELLED],
  [STATES.READY_TO_PICKUP]: [STATES.PICKED_UP, STATES.CANCELLED],
  [STATES.PICKED_UP]: [STATES.IN_TRANSIT, STATES.FAILED],
  [STATES.IN_TRANSIT]: [STATES.ARRIVED, STATES.FAILED],
  [STATES.ARRIVED]: [STATES.DELIVERED, STATES.FAILED],
  [STATES.FAILED]: [STATES.PENDING_ASSIGNMENT, STATES.CANCELLED],
  [STATES.DELIVERED]: [],
  [STATES.CANCELLED]: []
};

// Mapping of delivery state to order status
const ORDER_STATUS_MAP = {
  [STATES.PENDING_ASSIGNMENT]: 'ready',
  [STATES.ASSIGNED]: 'assigned',
  [STATES.ACCEPTED]: 'assigned',
  [STATES.READY_TO_PICKUP]: 'ready', // ready for rider
  [STATES.PICKED_UP]: 'picked_up',
  [STATES.IN_TRANSIT]: 'out_for_delivery',
  [STATES.ARRIVED]: 'arrived',
  [STATES.DELIVERED]: 'delivered',
  [STATES.FAILED]: 'delivery_failed',
  [STATES.CANCELLED]: 'cancelled'
};

// Event Types for transitions
const TRANSITION_EVENTS = {
  [STATES.ASSIGNED]: EVENT_TYPES.DELIVERY_ASSIGNED,
  [STATES.ACCEPTED]: EVENT_TYPES.DELIVERY_ACCEPTED,
  [STATES.PICKED_UP]: 'delivery.picked_up',
  [STATES.IN_TRANSIT]: EVENT_TYPES.DELIVERY_STARTED,
  [STATES.ARRIVED]: EVENT_TYPES.DELIVERY_ARRIVED,
  [STATES.DELIVERED]: EVENT_TYPES.DELIVERY_COMPLETED,
  [STATES.FAILED]: EVENT_TYPES.DELIVERY_EXCEPTION
};

class DeliveryStateMachine {
  
  /**
   * Transition a delivery task to a new state
   * MUST be executed inside a pool.transaction client if participating in a larger tx,
   * or provide just the pool if managing its own.
   * 
   * @param {Object} dbClient - Postgres client
   * @param {string} taskId - The ID of the delivery_tasks row
   * @param {string} newState - The target state from STATES
   * @param {Object} context - Contextual data (riderId, reason, lat, lng, etc.)
   */
  async transition(dbClient, taskId, newState, context = {}) {
    // 1. Fetch current state
    const taskRes = await dbClient.query(`
      SELECT status, order_id, expected_otp 
      FROM delivery_tasks 
      WHERE id = $1 FOR UPDATE
    `, [taskId]);

    if (taskRes.rows.length === 0) {
      throw new Error(`Task ${taskId} not found`);
    }

    const task = taskRes.rows[0];
    const currentState = task.status;
    const orderId = task.order_id;

    // 2. Validate Transition
    if (!VALID_TRANSITIONS[currentState] || !VALID_TRANSITIONS[currentState].includes(newState)) {
      throw new Error(`Invalid transition: Cannot move from ${currentState} to ${newState}`);
    }

    // 3. Persist State on Delivery Task
    const updates = ['status = $1', 'updated_at = NOW()'];
    const values = [newState, taskId];
    
    // Handle timestamp updates based on state
    if (newState === STATES.ASSIGNED) {
      updates.push('assigned_at = NOW()');
    } else if (newState === STATES.PICKED_UP) {
      updates.push('picked_up_at = NOW()');
    } else if (newState === STATES.DELIVERED) {
      updates.push('delivered_at = NOW()');
    }

    await dbClient.query(`
      UPDATE delivery_tasks 
      SET ${updates.join(', ')} 
      WHERE id = $${values.length}
    `, values);

    // 4. Update parent Order status
    const newOrderStatus = ORDER_STATUS_MAP[newState];
    if (newOrderStatus) {
      const orderUpdates = ['status = $1', 'updated_at = NOW()'];
      if (newState === STATES.DELIVERED) {
        orderUpdates.push('delivered_at = NOW()');
      }
      await dbClient.query(`
        UPDATE orders 
        SET ${orderUpdates.join(', ')} 
        WHERE id = $2
      `, [newOrderStatus, orderId]);
    }

    // 5. Append to delivery_events timeline
    const eventType = TRANSITION_EVENTS[newState] || `delivery.state_changed`;
    const metadata = { previousState: currentState, newState, ...context };
    
    await dbClient.query(`
      INSERT INTO delivery_events (task_id, event_type, latitude, longitude, metadata) 
      VALUES ($1, $2, $3, $4, $5)
    `, [
      taskId, 
      eventType, 
      context.lat || null, 
      context.lng || null, 
      JSON.stringify(metadata)
    ]);

    // 6. Emit Domain Event (fire-and-forget for listeners)
    EventDispatcher.dispatch(eventType, {
      taskId,
      orderId,
      newState,
      previousState: currentState,
      ...context
    });

    return {
      success: true,
      previousState: currentState,
      newState,
      orderId
    };
  }

  getStates() {
    return STATES;
  }
}

module.exports = new DeliveryStateMachine();
