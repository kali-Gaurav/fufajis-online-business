const { getPool } = require('../../db/pool');

class HealthWidget {
  static async getData() {
    const pool = getPool();
    try {
      let cronHealth = [];
      try {
        const healthRes = await pool.query(`
          SELECT job_name, status, last_run, next_run 
          FROM cron_job_health
        `);
        cronHealth = healthRes.rows;
      } catch (e) {
        console.warn('cron_job_health table missing or error:', e.message);
      }

      let dbStatus = 'DOWN';
      try {
        const dbCheck = await pool.query('SELECT 1 as ok');
        if (dbCheck.rows[0]?.ok === 1) {
          dbStatus = 'UP';
        }
      } catch (e) {
        console.error('DB health check failed:', e.message);
      }

      return {
        database: dbStatus,
        cronJobs: cronHealth,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error fetching HealthWidget data:', error);
      return { database: 'DOWN', cronJobs: [], error: 'Failed to load data' };
    }
  }
}

module.exports = HealthWidget;
