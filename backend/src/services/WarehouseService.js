const { getPool } = require('../db/pool');
const EventDispatcher = require('../events/EventDispatcher');
const EVENT_TYPES = require('../events/eventTypes');

class WarehouseService {
  /**
   * Get orders that are confirmed and ready for picking
   */
  async getPendingOrders() {
    const pool = getPool();
    const res = await pool.query(
      `SELECT id, order_number, total_amount, created_at 
       FROM orders 
       WHERE status = 'CONFIRMED' 
       ORDER BY created_at ASC`
    );
    return res.rows;
  }

  /**
   * Start picking an order
   */
  async startPicking(orderId, pickerId) {
    const pool = getPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Ensure order is CONFIRMED and not already picked
      const orderRes = await client.query(
        `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId]
      );

      if (orderRes.rows.length === 0 || orderRes.rows[0].status !== 'CONFIRMED') {
        throw new Error('Order is not in CONFIRMED state or does not exist.');
      }

      // Update Order Status
      await client.query(
        `UPDATE orders SET status = 'PICKING', updated_at = NOW() WHERE id = $1`,
        [orderId]
      );

      // Create Pick List
      const pickListRes = await client.query(
        `INSERT INTO pick_lists (order_id, assigned_to, status, started_at) 
         VALUES ($1, $2, 'PICKING', NOW()) RETURNING id`,
        [orderId, pickerId]
      );
      const pickListId = pickListRes.rows[0].id;

      // Create Pick List Items based on Order Items
      await client.query(
        `INSERT INTO pick_list_items (pick_list_id, product_id, expected_quantity, status)
         SELECT $1, product_id, quantity, 'PENDING' FROM order_items WHERE order_id = $2`,
        [pickListId, orderId]
      );

      // Audit Log
      await client.query(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, source, changed_by, reason)
         VALUES ($1, 'CONFIRMED', 'PICKING', 'ADMIN', $2, 'Picking started')`,
        [orderId, pickerId]
      );

      await client.query('COMMIT');
      
      EventDispatcher.dispatch(EVENT_TYPES.ORDER_PICKING_STARTED, { orderId, pickerId, pickListId });
      
      return { pickListId };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Scan an item barcode to increment picked quantity
   */
  async scanItem(pickListId, productId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const itemRes = await client.query(
        `SELECT id, expected_quantity, picked_quantity FROM pick_list_items 
         WHERE pick_list_id = $1 AND product_id = $2 FOR UPDATE`,
        [pickListId, productId]
      );

      if (itemRes.rows.length === 0) {
        throw new Error('Product not in pick list.');
      }

      const item = itemRes.rows[0];
      if (item.picked_quantity >= item.expected_quantity) {
        throw new Error('Expected quantity already picked for this item.');
      }

      const newPickedQuantity = item.picked_quantity + 1;
      const newStatus = newPickedQuantity === item.expected_quantity ? 'PICKED' : 'PARTIALLY_PICKED';

      await client.query(
        `UPDATE pick_list_items SET picked_quantity = $1, status = $2, updated_at = NOW() WHERE id = $3`,
        [newPickedQuantity, newStatus, item.id]
      );

      await client.query('COMMIT');
      return { success: true, picked_quantity: newPickedQuantity, status: newStatus };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Complete picking list
   * Handles out-of-stock or partially picked logic
   */
  async completePicking(pickListId) {
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const pickListRes = await client.query(`SELECT order_id FROM pick_lists WHERE id = $1 FOR UPDATE`, [pickListId]);
      if (pickListRes.rows.length === 0) throw new Error('Pick list not found.');
      
      const orderId = pickListRes.rows[0].order_id;

      // Lock all items
      const itemsRes = await client.query(`SELECT * FROM pick_list_items WHERE pick_list_id = $1 FOR UPDATE`, [pickListId]);
      let isFullyPicked = true;
      let hasMissingItems = false;

      for (const item of itemsRes.rows) {
        if (item.picked_quantity < item.expected_quantity) {
          isFullyPicked = false;
          hasMissingItems = true;
          // Mark as out of stock/partial for the unpicked portion
          await client.query(
            `UPDATE pick_list_items SET status = $1 WHERE id = $2`,
            [item.picked_quantity === 0 ? 'OUT_OF_STOCK' : 'PARTIALLY_PICKED', item.id]
          );
        }
      }

      // Update pick list status
      await client.query(`UPDATE pick_lists SET status = 'COMPLETED', completed_at = NOW() WHERE id = $1`, [pickListId]);

      // If missing items, we might trigger partial refund logic.
      // For MVP, if it's missing items, we STILL move to PACKED but we need to adjust total_amount.
      // Assuming Option A: Partial fulfillment allowed.
      if (hasMissingItems) {
        // Adjust order total amount
        let newTotal = 0;
        for (const item of itemsRes.rows) {
           const orderItemRes = await client.query(`SELECT unit_price FROM order_items WHERE order_id = $1 AND product_id = $2`, [orderId, item.product_id]);
           if (orderItemRes.rows.length > 0) {
              const price = parseFloat(orderItemRes.rows[0].unit_price);
              newTotal += price * item.picked_quantity;
              
              // Update order item quantity to picked quantity
              await client.query(
                `UPDATE order_items SET quantity = $1, subtotal = $2 WHERE order_id = $3 AND product_id = $4`,
                [item.picked_quantity, price * item.picked_quantity, orderId, item.product_id]
              );
           }
        }

        // Add back delivery charge if applicable
        const orderInfoRes = await client.query(`SELECT delivery_charge, payment_method FROM orders WHERE id = $1`, [orderId]);
        const finalTotal = newTotal + parseFloat(orderInfoRes.rows[0].delivery_charge);

        await client.query(`UPDATE orders SET total_amount = $1 WHERE id = $2`, [finalTotal, orderId]);
        
        // TODO: Trigger Refund event if Payment = RAZORPAY and finalTotal < original_amount
      }

      // We skip PACKING status for the Order right away since picking completed implies it's ready for packing stage.
      // It stays 'PICKING' status until Packing starts? Or we can introduce 'PICKED' state. 
      // Let's keep it 'PICKING' and let startPacking transition it.
      
      await client.query('COMMIT');
      EventDispatcher.dispatch(EVENT_TYPES.ORDER_PICKED, { orderId, pickListId, hasMissingItems });

      return { success: true, hasMissingItems };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Start packing phase
   */
  async startPacking(orderId, packerId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Check if order is in PICKING state and has completed picklist
      const pickListCheck = await client.query(`SELECT status FROM pick_lists WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1`, [orderId]);
      if (pickListCheck.rows.length === 0 || pickListCheck.rows[0].status !== 'COMPLETED') {
         throw new Error('Order must have a completed pick list before packing.');
      }

      const sessionRes = await client.query(
        `INSERT INTO packing_sessions (order_id, packer_id, status) VALUES ($1, $2, 'PACKING') RETURNING id`,
        [orderId, packerId]
      );
      const packingSessionId = sessionRes.rows[0].id;

      await client.query(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, source, changed_by, reason)
         VALUES ($1, 'PICKING', 'PACKED', 'ADMIN', $2, 'Packing started')`, // new_status to 'PACKED'
        [orderId, packerId]
      );
      
      await client.query(`UPDATE orders SET status = 'PACKED' WHERE id = $1`, [orderId]);

      await client.query('COMMIT');
      
      EventDispatcher.dispatch(EVENT_TYPES.ORDER_PACKING_STARTED, { orderId, packingSessionId, packerId });
      
      return { packingSessionId };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * Complete packing phase
   */
  async completePacking(orderId) {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE packing_sessions SET status = 'READY_FOR_DISPATCH', completed_at = NOW() WHERE order_id = $1 AND status = 'PACKING'`,
        [orderId]
      );
      
      // Order status doesn't change here, remains 'PACKED' until 'OUT_FOR_DELIVERY'.

      await client.query('COMMIT');
      EventDispatcher.dispatch(EVENT_TYPES.ORDER_PACKED, { orderId });
      
      return { success: true };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

}

module.exports = new WarehouseService();
