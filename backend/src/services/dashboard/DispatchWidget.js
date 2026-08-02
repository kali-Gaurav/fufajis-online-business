const { getPool } = require('../../db/pool');

class DispatchWidget {
  static async getData() {
    const pool = getPool();
    try {
      const assignmentQueueRes = await pool.query(`
        SELECT COUNT(*) as count FROM orders WHERE status = 'READY_FOR_DISPATCH'
      `);
      
      let riderStats = {};
      try {
        const riderStatsRes = await pool.query(`
          SELECT status, COUNT(*) as count FROM riders GROUP BY status
        `);
        riderStats = riderStatsRes.rows.reduce((acc, row) => {
          acc[row.status] = parseInt(row.count, 10);
          return acc;
        }, {});
      } catch (err) {
        console.warn('riders table might not exist:', err.message);
      }

      return {
        assignmentQueue: parseInt(assignmentQueueRes.rows[0]?.count || 0, 10),
        riderStats
      };
    } catch (error) {
      console.error('Error fetching DispatchWidget data:', error);
      return { assignmentQueue: 0, riderStats: {}, error: 'Failed to load data' };
    }
  }
}

module.exports = DispatchWidget;
