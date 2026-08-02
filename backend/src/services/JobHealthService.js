const { getPool } = require('../db/pool');

class JobHealthService {
  /**
   * Log the start of a cron job
   */
  async logStart(jobName) {
    const pool = getPool();
    await pool.query(
      `INSERT INTO cron_job_health (job_name, last_run_at, last_status)
       VALUES ($1, NOW(), 'STARTED')
       ON CONFLICT (job_name) DO UPDATE 
       SET last_run_at = NOW(), last_status = 'STARTED'`,
      [jobName]
    );
  }

  /**
   * Log the success of a cron job
   */
  async logSuccess(jobName, durationMs) {
    const pool = getPool();
    await pool.query(
      `UPDATE cron_job_health 
       SET last_status = 'SUCCESS', last_duration_ms = $1, retry_count = 0, last_error = NULL, updated_at = NOW()
       WHERE job_name = $2`,
      [durationMs, jobName]
    );
  }

  /**
   * Log the failure of a cron job
   */
  async logFailure(jobName, errorMsg, durationMs = 0) {
    const pool = getPool();
    await pool.query(
      `UPDATE cron_job_health 
       SET last_status = 'FAILURE', last_error = $1, last_duration_ms = $2, retry_count = retry_count + 1, updated_at = NOW()
       WHERE job_name = $3`,
      [errorMsg, durationMs, jobName]
    );
  }
}

module.exports = new JobHealthService();
