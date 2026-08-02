const cron = require('node-cron');
const { getPool } = require('../db/pool');
const logger = require('../services/logger');

/**
 * Cleanup Policies:
 * 1. Expired, unused OTPs -> delete after 24 hours
 * 2. Consumed/Verified OTPs -> retain for 30 days
 * 3. Audit logs -> retain for at least 6 months
 */
const cleanupJob = cron.schedule('0 3 * * *', async () => {
  // Runs every day at 3:00 AM
  logger.info('[CleanupJob] Starting email verification and audit log cleanup...');
  const pool = getPool();

  try {
    // 1. Delete expired, unused OTPs (older than 24 hours)
    const resultUnused = await pool.query(`
      DELETE FROM email_verifications
      WHERE consumed_at IS NULL
        AND expires_at < NOW() - INTERVAL '24 hours'
    `);
    logger.info(`[CleanupJob] Deleted ${resultUnused.rowCount} expired unused OTPs.`);

    // 2. Delete consumed OTPs (older than 30 days)
    const resultConsumed = await pool.query(`
      DELETE FROM email_verifications
      WHERE consumed_at IS NOT NULL
        AND consumed_at < NOW() - INTERVAL '30 days'
    `);
    logger.info(`[CleanupJob] Deleted ${resultConsumed.rowCount} consumed OTPs.`);

    // 3. Delete old audit logs (older than 6 months)
    const resultAudit = await pool.query(`
      DELETE FROM auth_audit_logs
      WHERE created_at < NOW() - INTERVAL '6 months'
    `);
    logger.info(`[CleanupJob] Deleted ${resultAudit.rowCount} old audit logs.`);

  } catch (error) {
    logger.error('[CleanupJob] Error during cleanup:', { error: error.message });
  }
}, {
  scheduled: false // Exported so server.js can start it
});

module.exports = cleanupJob;
