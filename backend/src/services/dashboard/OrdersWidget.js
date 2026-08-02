const { getPool } = require('../../db/pool');

class OrdersWidget {
  static async getData() {
    const pool = getPool();
    try {
      const stateCountsRes = await pool.query(`
        SELECT status, COUNT(*) as count 
        FROM orders 
        GROUP BY status
      `);
      
      const oldestPendingRes = await pool.query(`
        SELECT id, created_at, status 
        FROM orders 
        WHERE status IN ('PENDING', 'PENDING_PICKING', 'PICKING') 
        ORDER BY created_at ASC 
        LIMIT 10
      `);

      const countsByState = stateCountsRes.rows.reduce((acc, row) => {
        acc[row.status] = parseInt(row.count, 10);
        return acc;
      }, {});

      return {
        countsByState,
        oldestPending: oldestPendingRes.rows
      };
    } catch (error) {
      console.error('Error fetching OrdersWidget data:', error);
      return { countsByState: {}, oldestPending: [], error: 'Failed to load data' };
    }
  }
}

module.exports = OrdersWidget;
