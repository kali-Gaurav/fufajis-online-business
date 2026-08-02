const cron = require('node-cron');
const { getPool } = require('../db/pool');
const firestoreSyncService = require('../services/FirestoreSyncService');
const logger = require('../services/logger');

/**
 * Background job to process pending/failed Firestore syncs.
 * Runs every minute to pick up missed syncs.
 */
const firestoreSyncJob = cron.schedule('* * * * *', async () => {
  const pool = getPool();

  try {
    // Find up to 50 jobs that are pending and ready for retry
    const result = await pool.query(`
      SELECT id FROM firestore_sync_queue 
      WHERE status = 'pending' 
        AND next_retry_at <= NOW()
        AND retry_count < 10
      ORDER BY next_retry_at ASC
      LIMIT 50
    `);

    if (result.rows.length > 0) {
      logger.info(`[SyncRetryJob] Processing ${result.rows.length} pending Firestore syncs`);
      for (const row of result.rows) {
        await firestoreSyncService.executeSync(row.id).catch(() => {
          // Error already logged and queue updated in executeSync
        });
      }
    }
  } catch (error) {
    logger.error('[SyncRetryJob] Error fetching jobs:', { error: error.message });
  }
}, {
  scheduled: false // Exported so server.js can start it
});

module.exports = firestoreSyncJob;
