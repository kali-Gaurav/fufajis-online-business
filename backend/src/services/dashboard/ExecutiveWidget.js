const { getPool } = require('../../db/pool');

class ExecutiveWidget {
  static async getData() {
    const pool = getPool();
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const ordersRes = await pool.query(`
        SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as revenue 
        FROM orders 
        WHERE DATE(created_at) = $1
      `, [today]);
      
      const activeDeliveriesRes = await pool.query(`
        SELECT COUNT(*) as count 
        FROM delivery_assignments 
        WHERE status IN ('IN_TRANSIT', 'OUT_FOR_DELIVERY', 'IN_PROGRESS')
      `);
      
      const pendingDispatchRes = await pool.query(`
        SELECT COUNT(*) as count 
        FROM orders 
        WHERE status = 'READY_FOR_DISPATCH'
      `);

      return {
        ordersToday: parseInt(ordersRes.rows[0]?.count || 0, 10),
        revenueToday: parseFloat(ordersRes.rows[0]?.revenue || 0),
        activeDeliveries: parseInt(activeDeliveriesRes.rows[0]?.count || 0, 10),
        pendingDispatch: parseInt(pendingDispatchRes.rows[0]?.count || 0, 10),
      };
    } catch (error) {
      console.error('Error fetching ExecutiveWidget data:', error);
      return { ordersToday: 0, revenueToday: 0, activeDeliveries: 0, pendingDispatch: 0, error: 'Failed to load data' };
    }
  }
}

module.exports = ExecutiveWidget;
