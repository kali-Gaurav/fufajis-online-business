const { getPool } = require('../db/pool');

class InventoryReservationService {
  /**
   * Reserves inventory for a checkout session.
   */
  async reserveInventory(client, sessionId, items, timeoutMinutes = 10) {
    const sortedItems = [...items].sort((a, b) => a.product_id.localeCompare(b.product_id));
    
    for (const item of sortedItems) {
      const res = await client.query(
        `SELECT stock_quantity FROM products WHERE id = $1 FOR UPDATE`,
        [item.product_id]
      );

      if (res.rows.length === 0) {
        throw new Error(`Product not found: ${item.product_id}`);
      }

      const availableStock = res.rows[0].stock_quantity;

      if (availableStock < item.quantity) {
        throw new Error(`Insufficient stock for product ${item.product_id}. Requested: ${item.quantity}, Available: ${availableStock}`);
      }

      await client.query(
        `UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2`,
        [item.quantity, item.product_id]
      );

      await client.query(
        `INSERT INTO inventory_reservations (checkout_session_id, product_id, quantity, status, expires_at)
         VALUES ($1, $2, $3, 'RESERVED', NOW() + INTERVAL '${timeoutMinutes} minutes')`,
        [sessionId, item.product_id, item.quantity]
      );
    }
  }

  /**
   * Consumes reservations (called when payment succeeds).
   */
  async consumeReservations(client, sessionId) {
    // Lock the reservations first
    const res = await client.query(
      `SELECT id FROM inventory_reservations WHERE checkout_session_id = $1 AND status = 'RESERVED' FOR UPDATE`,
      [sessionId]
    );

    if (res.rows.length > 0) {
      await client.query(
        `UPDATE inventory_reservations 
         SET status = 'CONSUMED', updated_at = NOW() 
         WHERE checkout_session_id = $1 AND status = 'RESERVED'`,
        [sessionId]
      );
    }
  }

  /**
   * Releases reservations back to stock (called when payment fails or checkout is abandoned).
   */
  async releaseReservations(client, sessionId) {
    // 1. Find reserved items and lock them
    const res = await client.query(
      `SELECT product_id, quantity FROM inventory_reservations 
       WHERE checkout_session_id = $1 AND status = 'RESERVED' FOR UPDATE`,
      [sessionId]
    );

    const items = res.rows;
    if (items.length === 0) return;

    // 2. Restore stock for each item (locking products)
    const sortedItems = [...items].sort((a, b) => a.product_id.localeCompare(b.product_id));
    for (const item of sortedItems) {
      // Must acquire row lock on product to prevent concurrent update races
      await client.query(`SELECT id FROM products WHERE id = $1 FOR UPDATE`, [item.product_id]);
      
      await client.query(
        `UPDATE products SET stock_quantity = stock_quantity + $1 WHERE id = $2`,
        [item.quantity, item.product_id]
      );
    }

    // 3. Mark as released
    await client.query(
      `UPDATE inventory_reservations 
       SET status = 'RELEASED', updated_at = NOW() 
       WHERE checkout_session_id = $1 AND status = 'RESERVED'`,
      [sessionId]
    );
  }

  /**
   * Cleans up all expired reservations globally. 
   * Intended to be called by a background cron job every minute.
   */
  async cleanupExpiredReservations() {
    const pool = getPool();
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Find all expired sessions and LOCK them to prevent webhook from racing
      const sessionsRes = await client.query(
        `SELECT id FROM checkout_sessions 
         WHERE status IN ('STARTED', 'RESERVING', 'PAYMENT_PENDING') 
         AND expires_at <= NOW()
         FOR UPDATE SKIP LOCKED`
      );

      for (const row of sessionsRes.rows) {
        // Release inventory
        await this.releaseReservations(client, row.id);
        
        // Mark session as abandoned
        await client.query(
          `UPDATE checkout_sessions SET status = 'ABANDONED', updated_at = NOW() WHERE id = $1`,
          [row.id]
        );
      }

      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}

module.exports = new InventoryReservationService();
