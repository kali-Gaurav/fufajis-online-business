const { getPool } = require('../db/pool');
const { admin } = require('../firestore');
const logger = require('./logger');

class FirestoreSyncService {
  /**
   * Queue a sync operation to be executed in the background or retried later.
   * We attempt to execute it immediately for low latency (best effort).
   * If it fails, it remains in the queue for the retry worker.
   * 
   * @param {Object} params
   * @param {string} params.entityType - 'customer_profile', 'customer_address', etc.
   * @param {string} params.entityId - UUID of the entity in Postgres
   * @param {string} params.firebaseUid - Firebase UID for routing to correct Firestore path
   * @param {string} params.operation - 'UPSERT' or 'DELETE'
   * @param {Object} params.payload - JSON payload to sync
   */
  async queueSync({ entityType, entityId, firebaseUid, operation, payload }) {
    const pool = getPool();
    
    try {
      // 1. Insert into queue
      const result = await pool.query(
        `INSERT INTO firestore_sync_queue 
         (entity_type, entity_id, firebase_uid, operation, payload, status)
         VALUES ($1, $2, $3, $4, $5, 'pending')
         RETURNING id`,
        [entityType, entityId, firebaseUid, operation, payload]
      );
      
      const queueId = result.rows[0].id;

      // 2. Best-effort immediate sync (fire and forget)
      // We don't await this so it doesn't block the API response
      this.executeSync(queueId).catch(err => {
        logger.warn('[FirestoreSync] Immediate sync failed, will retry later', { queueId, error: err.message });
      });

    } catch (error) {
      logger.error('[FirestoreSync] Failed to enqueue sync', { error: error.message, entityType, entityId });
    }
  }

  /**
   * Execute a specific sync operation from the queue
   */
  async executeSync(queueId) {
    const pool = getPool();
    const db = admin.firestore();

    const result = await pool.query(
      `SELECT * FROM firestore_sync_queue WHERE id = $1 AND status = 'pending' FOR UPDATE SKIP LOCKED`,
      [queueId]
    );

    if (result.rows.length === 0) return; // Already processed or locked

    const job = result.rows[0];
    await pool.query(`UPDATE firestore_sync_queue SET status = 'processing' WHERE id = $1`, [queueId]);

    try {
      // Route the operation to the correct Firestore collection based on entity type
      const userRef = db.collection('users').doc(job.firebase_uid);
      
      if (job.entity_type === 'customer_profile') {
        if (job.operation === 'UPSERT') {
          await userRef.set(job.payload, { merge: true });
        }
      } else if (job.entity_type === 'customer_addresses') {
        const addressRef = userRef.collection('addresses').doc(job.entity_id);
        if (job.operation === 'UPSERT') {
          await addressRef.set(job.payload, { merge: true });
        } else if (job.operation === 'DELETE') {
          await addressRef.delete();
        }
      } else if (job.entity_type === 'customer_preferences') {
        if (job.operation === 'UPSERT') {
          await userRef.collection('preferences').doc('default').set(job.payload, { merge: true });
        }
      } else if (job.entity_type === 'suppliers') {
        if (job.operation === 'UPSERT') {
          await db.collection('suppliers').doc(job.firebase_uid).set(job.payload, { merge: true });
        } else if (job.operation === 'DELETE') {
          await db.collection('suppliers').doc(job.firebase_uid).delete();
        }
      } else if (job.entity_type === 'supplier_orders') {
        const orderRef = db.collection('suppliers').doc(job.firebase_uid).collection('orders').doc(job.entity_id);
        if (job.operation === 'UPSERT') {
          await orderRef.set(job.payload, { merge: true });
        } else if (job.operation === 'DELETE') {
          await orderRef.delete();
        }
      }

      // Success: Delete from queue
      await pool.query(`DELETE FROM firestore_sync_queue WHERE id = $1`, [queueId]);
      logger.info(`[FirestoreSync] Successfully synced ${job.entity_type} to Firestore for uid ${job.firebase_uid}`);
      
    } catch (error) {
      // Failure: Update queue for retry
      const nextRetryAt = new Date(Date.now() + Math.pow(2, job.retry_count) * 60000); // Exponential backoff
      await pool.query(
        `UPDATE firestore_sync_queue 
         SET status = 'pending', retry_count = retry_count + 1, next_retry_at = $1, last_error = $2
         WHERE id = $3`,
        [nextRetryAt, error.message, queueId]
      );
      throw error;
    }
  }
}

module.exports = new FirestoreSyncService();
