const { getPool } = require('../../db/pool');

class MetricsWidget {
  static async getData() {
    const pool = getPool();
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const kpisRes = await pool.query(`
        SELECT 
          COUNT(*) as total_orders,
          COALESCE(AVG(total_amount), 0) as average_order_value,
          SUM(CASE WHEN status IN ('FAILED', 'CANCELLED') THEN 1 ELSE 0 END) as failed_deliveries
        FROM orders 
        WHERE DATE(created_at) = $1
      `, [today]);

      const row = kpisRes.rows[0] || {};

      return {
        dailyOrders: parseInt(row.total_orders || 0, 10),
        averageOrderValue: parseFloat(row.average_order_value || 0),
        failedDeliveries: parseInt(row.failed_deliveries || 0, 10),
      };
    } catch (error) {
      console.error('Error fetching MetricsWidget data:', error);
      return { dailyOrders: 0, averageOrderValue: 0, failedDeliveries: 0, error: 'Failed to load data' };
    }
  }
}

module.exports = MetricsWidget;
