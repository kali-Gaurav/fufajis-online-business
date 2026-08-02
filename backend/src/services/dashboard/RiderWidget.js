const { getPool } = require('../../db/pool');

class RiderWidget {
  static async getData() {
    const pool = getPool();
    try {
      const activeRes = await pool.query(`
        SELECT COUNT(DISTINCT rider_id) as active_count 
        FROM delivery_assignments 
        WHERE status IN ('IN_PROGRESS', 'IN_TRANSIT', 'OUT_FOR_DELIVERY')
      `);
      
      let totalRiders = 0;
      try {
        const totalRes = await pool.query(`SELECT COUNT(*) as count FROM riders`);
        totalRiders = parseInt(totalRes.rows[0]?.count || 0, 10);
      } catch (e) {
        console.warn('riders table might not exist:', e.message);
      }

      const activeRiders = parseInt(activeRes.rows[0]?.active_count || 0, 10);
      const idleRiders = Math.max(0, totalRiders - activeRiders);

      return {
        activeRiders,
        idleRiders,
        totalRiders
      };
    } catch (error) {
      console.error('Error fetching RiderWidget data:', error);
      return { activeRiders: 0, idleRiders: 0, totalRiders: 0, error: 'Failed to load data' };
    }
  }
}

module.exports = RiderWidget;
