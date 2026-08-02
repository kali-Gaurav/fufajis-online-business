const { getPool } = require('../db/pool');
const DeliveryStateMachine = require('../utils/DeliveryStateMachine');
const EarningsService = require('./EarningsService');

class DeliveryService {

  /**
   * Automates the creation of a delivery task when an order is PACKED.
   * Can be called by an event listener.
   */
  async createDeliveryTask(orderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Note: State machine doesn't have an "insert" helper, so we insert as pending_assignment
      const res = await client.query(
        `INSERT INTO delivery_tasks (order_id, status) VALUES ($1, $2) RETURNING id`,
        [orderId, DeliveryStateMachine.getStates().PENDING_ASSIGNMENT]
      );
      const taskId = res.rows[0].id;
      
      // Update order status implicitly
      await client.query(`UPDATE orders SET status = 'ready', updated_at = NOW() WHERE id = $1`, [orderId]);
      
      await client.query('COMMIT');
      return { taskId };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider accepts the assignment
   */
  async acceptTask(taskId, riderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      const assignmentRes = await client.query(
        `SELECT id FROM delivery_assignments WHERE task_id = $1 AND rider_id = $2 AND accepted_at IS NULL FOR UPDATE`,
        [taskId, riderId]
      );

      if (assignmentRes.rows.length === 0) {
         throw new Error('Assignment not found or already accepted/completed.');
      }

      await client.query(
        `UPDATE delivery_assignments SET accepted_at = NOW() WHERE id = $1`,
        [assignmentRes.rows[0].id]
      );

      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().ACCEPTED, { riderId });

      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
  
  /**
   * Task marked ready to pickup
   */
  async readyToPickup(taskId, riderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().READY_TO_PICKUP, { riderId });
      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider picks up the order
   */
  async pickupOrder(taskId, riderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().PICKED_UP, { riderId });
      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider starts navigating to customer (Generates OTP here per instructions)
   */
  async startDelivery(taskId, riderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Generate OTP (6 digits)
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      
      await client.query(`UPDATE delivery_tasks SET expected_otp = $1 WHERE id = $2`, [otp, taskId]);

      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().IN_TRANSIT, { riderId, otp });

      await client.query('COMMIT');
      return { success: true, otpGenerated: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider Arrives at Location
   */
  async arriveAtLocation(taskId, riderId, lat, lng) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().ARRIVED, { riderId, lat, lng });
      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider completes delivery (Verifies OTP)
   */
  async completeDelivery(taskId, riderId, otp, photoUrl, notes, recipientName) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      const taskRes = await client.query(`SELECT expected_otp FROM delivery_tasks WHERE id = $1 FOR UPDATE`, [taskId]);
      if (taskRes.rows.length === 0) throw new Error('Task not found');
      
      const { expected_otp } = taskRes.rows[0];

      if (expected_otp && expected_otp !== otp) {
        throw new Error('Invalid OTP');
      }

      await client.query(
        `UPDATE delivery_assignments SET completed_at = NOW() WHERE task_id = $1 AND rider_id = $2`,
        [taskId, riderId]
      );

      await client.query(
        `INSERT INTO delivery_proofs (task_id, otp_provided, photo_url, notes, recipient_name) VALUES ($1, $2, $3, $4, $5)`,
        [taskId, otp, photoUrl, notes, recipientName]
      );

      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().DELIVERED, { riderId, otp, photoUrl, notes });

      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Rider or Dispatcher logs a delivery exception
   */
  async logException(taskId, riderId, reason) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      await client.query(
        `INSERT INTO delivery_exceptions (task_id, rider_id, reason) VALUES ($1, $2, $3)`,
        [taskId, riderId, reason]
      );

      await DeliveryStateMachine.transition(client, taskId, DeliveryStateMachine.getStates().FAILED, { riderId, reason });

      await client.query('COMMIT');
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Get Rider active and historical tasks
   */
  async getRiderTasks(riderId) {
    const pool = getPool();
    const result = await pool.query(`
      SELECT 
        dt.id as task_id,
        dt.order_id,
        dt.status,
        dt.created_at,
        o.order_number,
        o.total_amount,
        c.first_name as customer_name,
        a.address_line1,
        a.city,
        a.state,
        a.zip_code
      FROM delivery_tasks dt
      JOIN orders o ON dt.order_id = o.id
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN addresses a ON o.shipping_address_id = a.id
      WHERE dt.rider_id = $1
      ORDER BY 
        CASE dt.status 
          WHEN 'in_transit' THEN 1
          WHEN 'picked_up' THEN 2
          WHEN 'ready_to_pickup' THEN 3
          WHEN 'accepted' THEN 4
          WHEN 'assigned' THEN 5
          ELSE 99 
        END ASC,
        dt.created_at DESC
    `, [riderId]);
    return result.rows;
  }

  /**
   * Get detailed info for a specific task for the rider
   */
  async getRiderTaskDetails(taskId, riderId) {
    const pool = getPool();
    const result = await pool.query(`
      SELECT 
        dt.id as task_id,
        dt.order_id,
        dt.status,
        o.order_number,
        o.customer_notes,
        c.first_name as customer_name,
        c.phone as customer_phone,
        a.address_line1,
        a.city,
        a.state,
        a.zip_code
      FROM delivery_tasks dt
      JOIN orders o ON dt.order_id = o.id
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN addresses a ON o.shipping_address_id = a.id
      WHERE dt.id = $1 AND dt.rider_id = $2
    `, [taskId, riderId]);
    
    if (result.rows.length === 0) {
      throw new Error('Task not found or not assigned to you');
    }
    return result.rows[0];
  }

  /**
   * Get MVP Rider Metrics (Earnings & active count)
   */
  async getRiderMetrics(riderId) {
    const pool = getPool();
    const result = await pool.query(`
      SELECT status, COUNT(*) as count 
      FROM delivery_tasks 
      WHERE rider_id = $1 AND DATE(created_at) = CURRENT_DATE
      GROUP BY status
    `, [riderId]);
    
    let deliveredToday = 0;
    let activeDeliveries = 0;
    
    result.rows.forEach(r => {
      const c = parseInt(r.count, 10);
      if (r.status === DeliveryStateMachine.getStates().DELIVERED) {
        deliveredToday += c;
      } else if (!['failed', 'cancelled'].includes(r.status)) {
        activeDeliveries += c;
      }
    });

    const earningsToday = EarningsService.calculateEarnings(deliveredToday);

    return {
      deliveredToday,
      activeDeliveries,
      earningsToday
    };
  }

  /**
   * Update Rider Location (Streaming)
   */
  async updateRiderLocation(riderId, lat, lng) {
    const pool = getPool();
    
    // Throttle updates to rider_locations to once per minute
    const lastUpdateRes = await pool.query(
      `SELECT updated_at FROM rider_locations WHERE rider_id = $1 ORDER BY updated_at DESC LIMIT 1`,
      [riderId]
    );
    
    let shouldInsert = true;
    if (lastUpdateRes.rows.length > 0) {
      const lastUpdate = new Date(lastUpdateRes.rows[0].updated_at);
      const now = new Date();
      if ((now - lastUpdate) < 60000) {
        shouldInsert = false;
      }
    }
    
    if (shouldInsert) {
      await pool.query(
        `INSERT INTO rider_locations (rider_id, latitude, longitude) VALUES ($1, $2, $3)`,
        [riderId, lat, lng]
      );
    }

    const activeTasks = await pool.query(`
      SELECT id FROM delivery_tasks 
      WHERE rider_id = $1 AND status = 'in_transit'
    `, [riderId]);

    if (activeTasks.rows.length > 0) {
      const taskId = activeTasks.rows[0].id;
      await pool.query(`
        INSERT INTO delivery_events (task_id, event_type, latitude, longitude, metadata)
        VALUES ($1, 'delivery.location_updated', $2, $3, $4)
      `, [taskId, lat, lng, JSON.stringify({ riderId })]);
    }
    return { success: true };
  }
}

module.exports = new DeliveryService();
