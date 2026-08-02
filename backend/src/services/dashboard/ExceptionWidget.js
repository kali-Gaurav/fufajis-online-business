const { getPool } = require('../../db/pool');

class ExceptionWidget {
  static async getData() {
    const pool = getPool();
    try {
      let exceptions = [];
      try {
        const taskExRes = await pool.query(`
          SELECT id, order_id, status, error_details, created_at 
          FROM delivery_tasks 
          WHERE status = 'EXCEPTION' 
          ORDER BY created_at DESC 
          LIMIT 20
        `);
        exceptions = taskExRes.rows;
      } catch (e) {
        console.warn('delivery_tasks table missing or error:', e.message);
      }

      const orderExRes = await pool.query(`
        SELECT id, status, updated_at 
        FROM orders 
        WHERE status IN ('CANCELLED', 'FAILED', 'EXCEPTION') 
        ORDER BY updated_at DESC 
        LIMIT 20
      `);

      return {
        deliveryTaskExceptions: exceptions,
        orderExceptions: orderExRes.rows
      };
    } catch (error) {
      console.error('Error fetching ExceptionWidget data:', error);
      return { deliveryTaskExceptions: [], orderExceptions: [], error: 'Failed to load data' };
    }
  }
}

module.exports = ExceptionWidget;
