const pool = require('../db/pool');
const DeliveryStateMachine = require('../utils/DeliveryStateMachine');

class DispatcherService {
  /**
   * Get the live delivery queue
   */
  async getLiveQueue() {
    // We group by status and order by creation time
    const result = await pool.query(`
      SELECT 
        dt.id as task_id,
        dt.order_id,
        dt.status,
        dt.created_at,
        dt.assigned_at,
        dt.picked_up_at,
        o.order_number,
        o.customer_notes,
        c.first_name as customer_name,
        c.phone as customer_phone,
        r.first_name as rider_name,
        r.phone as rider_phone
      FROM delivery_tasks dt
      JOIN orders o ON dt.order_id = o.id
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN deliveries d ON d.order_id = dt.order_id
      LEFT JOIN customers r ON dt.rider_id = r.id
      ORDER BY dt.created_at ASC
    `);

    // Group the tasks
    const queue = {
      pending_assignment: [],
      assigned: [],
      ready_to_pickup: [],
      in_transit: [],
      failed: []
    };

    result.rows.forEach(row => {
      const status = row.status;
      if (queue[status]) {
        queue[status].push(row);
      } else if (['accepted', 'picked_up'].includes(status)) {
        queue.ready_to_pickup.push(row); // group them visually for MVP
      } else if (['arrived'].includes(status)) {
        queue.in_transit.push(row);
      }
    });

    return queue;
  }

  /**
   * Get Rider Fleet availability and current load
   */
  async getRiderFleet() {
    const MAX_ACTIVE_DELIVERIES = 3;

    // Get all riders and their active tasks
    const result = await pool.query(`
      SELECT 
        c.id, c.first_name, c.last_name, c.phone, c.status as account_status,
        COUNT(dt.id) as active_deliveries
      FROM customers c
      LEFT JOIN delivery_tasks dt ON c.id = dt.rider_id 
        AND dt.status IN ('assigned', 'accepted', 'ready_to_pickup', 'picked_up', 'in_transit', 'arrived')
      WHERE c.account_type = 'rider'
      GROUP BY c.id
    `);

    const riders = result.rows.map(r => {
      const activeCount = parseInt(r.active_deliveries, 10) || 0;
      return {
        id: r.id,
        name: `${r.first_name} ${r.last_name}`,
        phone: r.phone,
        activeDeliveries: activeCount,
        maxDeliveries: MAX_ACTIVE_DELIVERIES,
        isAvailable: r.account_status === 'active' && activeCount < MAX_ACTIVE_DELIVERIES
      };
    });

    return riders;
  }

  /**
   * Get Exception Queue
   */
  async getExceptions() {
    const result = await pool.query(`
      SELECT 
        e.id as exception_id,
        e.task_id,
        e.reason,
        e.created_at,
        dt.order_id,
        o.order_number,
        r.first_name as rider_name
      FROM delivery_exceptions e
      JOIN delivery_tasks dt ON e.task_id = dt.id
      JOIN orders o ON dt.order_id = o.id
      LEFT JOIN customers r ON e.rider_id = r.id
      ORDER BY e.created_at DESC
    `);

    return result.rows;
  }

  /**
   * Get Operational Metrics
   */
  async getMetrics() {
    // Delivery Metrics
    const deliveryRes = await pool.query(`
      SELECT status, COUNT(*) as count 
      FROM delivery_tasks 
      WHERE DATE(created_at) = CURRENT_DATE OR status NOT IN ('delivered', 'failed', 'cancelled')
      GROUP BY status
    `);

    const deliveryMetrics = {
      pendingAssignment: 0,
      assigned: 0,
      pickedUp: 0,
      inTransit: 0,
      deliveredToday: 0,
      failedToday: 0
    };

    deliveryRes.rows.forEach(r => {
      const count = parseInt(r.count, 10);
      switch(r.status) {
        case 'pending_assignment': deliveryMetrics.pendingAssignment = count; break;
        case 'assigned':
        case 'accepted':
        case 'ready_to_pickup': deliveryMetrics.assigned += count; break;
        case 'picked_up': deliveryMetrics.pickedUp = count; break;
        case 'in_transit': 
        case 'arrived': deliveryMetrics.inTransit += count; break;
        case 'delivered': deliveryMetrics.deliveredToday = count; break;
        case 'failed': deliveryMetrics.failedToday = count; break;
      }
    });

    // Rider Metrics
    const riders = await this.getRiderFleet();
    const riderMetrics = {
      available: riders.filter(r => r.isAvailable).length,
      busy: riders.filter(r => !r.isAvailable && r.activeDeliveries > 0).length,
      averageDeliveries: riders.length > 0 ? (riders.reduce((sum, r) => sum + r.activeDeliveries, 0) / riders.length).toFixed(1) : 0
    };

    // Warehouse Metrics
    const warehouseRes = await pool.query(`
      SELECT status, COUNT(*) as count FROM orders
      WHERE status IN ('ready', 'assigned')
      GROUP BY status
    `);

    const warehouseMetrics = {
      readyForDispatch: 0,
      awaitingPickup: 0
    };

    warehouseRes.rows.forEach(r => {
      const count = parseInt(r.count, 10);
      if (r.status === 'ready') warehouseMetrics.readyForDispatch = count;
      if (r.status === 'assigned') warehouseMetrics.awaitingPickup = count;
    });

    return {
      delivery: deliveryMetrics,
      riders: riderMetrics,
      warehouse: warehouseMetrics
    };
  }

  /**
   * Assign a rider to a task using explicit rules and state machine
   */
  async assignRider(taskId, riderId) {
    return pool.transaction(async (client) => {
      // 1. Rider Checks
      const riderRes = await client.query(`
        SELECT account_type, status FROM customers WHERE id = $1
      `, [riderId]);

      if (riderRes.rows.length === 0 || riderRes.rows[0].account_type !== 'rider') {
        throw new Error('Invalid rider');
      }

      if (riderRes.rows[0].status !== 'active') {
        throw new Error('Rider is not active');
      }

      // Check workload
      const workloadRes = await client.query(`
        SELECT COUNT(*) as active_count 
        FROM delivery_tasks 
        WHERE rider_id = $1 AND status IN ('assigned', 'accepted', 'ready_to_pickup', 'picked_up', 'in_transit', 'arrived')
      `, [riderId]);

      if (parseInt(workloadRes.rows[0].active_count, 10) >= 3) { // MAX_ACTIVE_DELIVERIES
        throw new Error('Rider is at maximum workload');
      }

      // 2. Delegate to State Machine
      const result = await DeliveryStateMachine.transition(client, taskId, 'assigned', { riderId });

      // 3. Update task with rider_id (since state machine only updates status/timestamps)
      await client.query(`
        UPDATE delivery_tasks SET rider_id = $1 WHERE id = $2
      `, [riderId, taskId]);

      // 4. Create assignment record
      await client.query(`
        INSERT INTO delivery_assignments (task_id, rider_id) 
        VALUES ($1, $2)
      `, [taskId, riderId]);

      return result;
    });
  }
}

module.exports = new DispatcherService();
