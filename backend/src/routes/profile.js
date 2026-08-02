const express = require('express');
const router = express.Router();
const { getPool } = require('../db/pool');
const firestoreSyncService = require('../services/FirestoreSyncService');
const logger = require('../services/logger');
const { admin } = require('../firestore');

/**
 * Middleware to verify Firebase Auth Token
 * (In a real app, this might be imported from a shared middlewares file)
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    
    // Fetch PostgreSQL user_id to avoid repeated lookups
    const pool = getPool();
    const userResult = await pool.query('SELECT id FROM users WHERE firebase_uid = $1', [decodedToken.uid]);
    
    if (userResult.rows.length === 0) {
      // Create user if not exists (lazy migration from Phase 1)
      const newUser = await pool.query(
        `INSERT INTO users (firebase_uid, email, email_verified) VALUES ($1, $2, $3) RETURNING id`,
        [decodedToken.uid, decodedToken.email, decodedToken.email_verified || false]
      );
      req.user.pg_id = newUser.rows[0].id;
      
      // Initialize profile and preferences
      await pool.query(`INSERT INTO customer_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [req.user.pg_id]);
      await pool.query(`INSERT INTO customer_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [req.user.pg_id]);
    } else {
      req.user.pg_id = userResult.rows[0].id;
    }
    
    next();
  } catch (err) {
    logger.error('[AuthMiddleware] Verification failed', { error: err.message });
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
}

router.use(requireAuth);

/**
 * GET /api/v1/profile
 * Returns the aggregated customer profile, addresses, and preferences.
 */
router.get('/', async (req, res) => {
  const pool = getPool();
  try {
    const profileRes = await pool.query(`SELECT * FROM customer_profiles WHERE user_id = $1`, [req.user.pg_id]);
    const addressesRes = await pool.query(`SELECT * FROM customer_addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`, [req.user.pg_id]);
    const preferencesRes = await pool.query(`SELECT * FROM customer_preferences WHERE user_id = $1`, [req.user.pg_id]);

    return res.json({
      success: true,
      data: {
        profile: profileRes.rows[0] || {},
        addresses: addressesRes.rows,
        preferences: preferencesRes.rows[0] || {}
      }
    });
  } catch (error) {
    logger.error('[ProfileAPI] Error fetching profile', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to fetch profile' });
  }
});

/**
 * PATCH /api/v1/profile
 * Update core profile details
 */
router.patch('/', async (req, res) => {
  const pool = getPool();
  const { first_name, last_name, display_name, phone, gender, date_of_birth, locale, timezone } = req.body;
  
  // Calculate completion
  let completion = 0;
  if (first_name) completion += 25;
  if (last_name) completion += 25;
  if (phone) completion += 25;
  if (date_of_birth) completion += 25;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const result = await client.query(
      `UPDATE customer_profiles 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           display_name = COALESCE($3, display_name),
           phone = COALESCE($4, phone),
           gender = COALESCE($5, gender),
           date_of_birth = COALESCE($6, date_of_birth),
           locale = COALESCE($7, locale),
           timezone = COALESCE($8, timezone),
           profile_completion = $9
       WHERE user_id = $10
       RETURNING *`,
      [first_name, last_name, display_name, phone, gender, date_of_birth, locale, timezone, completion, req.user.pg_id]
    );

    // Audit log
    await client.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, metadata) VALUES ($1, $2, 'Profile Updated', $3)`,
      [req.user.pg_id, req.user.email, { updated_fields: Object.keys(req.body) }]
    );

    await client.query('COMMIT');

    // Sync to Firestore (Best Effort)
    await firestoreSyncService.queueSync({
      entityType: 'customer_profile',
      entityId: result.rows[0].id,
      firebaseUid: req.user.uid,
      operation: 'UPSERT',
      payload: result.rows[0]
    });

    return res.json({ success: true, profile: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[ProfileAPI] Error updating profile', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to update profile' });
  } finally {
    client.release();
  }
});

/**
 * POST /api/v1/profile/addresses
 * Add a new address
 */
router.post('/addresses', async (req, res) => {
  const pool = getPool();
  const { recipient_name, phone, house_number, street, city, state, postal_code, is_default = false } = req.body;

  if (!recipient_name || !phone || !city) {
    return res.status(400).json({ success: false, error: 'recipient_name, phone, and city are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // If setting default, unset existing default
    if (is_default) {
      await client.query(`UPDATE customer_addresses SET is_default = false WHERE user_id = $1`, [req.user.pg_id]);
    }

    const result = await client.query(
      `INSERT INTO customer_addresses (user_id, recipient_name, phone, house_number, street, city, state, postal_code, is_default)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [req.user.pg_id, recipient_name, phone, house_number, street, city, state, postal_code, is_default]
    );

    await client.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, metadata) VALUES ($1, $2, 'Address Added', $3)`,
      [req.user.pg_id, req.user.email, { address_id: result.rows[0].id }]
    );

    await client.query('COMMIT');

    await firestoreSyncService.queueSync({
      entityType: 'customer_addresses',
      entityId: result.rows[0].id,
      firebaseUid: req.user.uid,
      operation: 'UPSERT',
      payload: result.rows[0]
    });

    return res.json({ success: true, address: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[ProfileAPI] Error adding address', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to add address' });
  } finally {
    client.release();
  }
});

/**
 * PATCH /api/v1/profile/addresses/:id
 */
router.patch('/addresses/:id', async (req, res) => {
  const pool = getPool();
  const { id } = req.params;
  const { recipient_name, phone, house_number, street, city, is_default } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Check ownership
    const check = await client.query(`SELECT id FROM customer_addresses WHERE id = $1 AND user_id = $2`, [id, req.user.pg_id]);
    if (check.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Address not found' });
    }

    if (is_default) {
      await client.query(`UPDATE customer_addresses SET is_default = false WHERE user_id = $1`, [req.user.pg_id]);
    }

    const result = await client.query(
      `UPDATE customer_addresses 
       SET recipient_name = COALESCE($1, recipient_name),
           phone = COALESCE($2, phone),
           house_number = COALESCE($3, house_number),
           street = COALESCE($4, street),
           city = COALESCE($5, city),
           is_default = COALESCE($6, is_default)
       WHERE id = $7 AND user_id = $8 RETURNING *`,
      [recipient_name, phone, house_number, street, city, is_default, id, req.user.pg_id]
    );

    await client.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, metadata) VALUES ($1, $2, 'Address Updated', $3)`,
      [req.user.pg_id, req.user.email, { address_id: id }]
    );

    await client.query('COMMIT');

    await firestoreSyncService.queueSync({
      entityType: 'customer_addresses',
      entityId: id,
      firebaseUid: req.user.uid,
      operation: 'UPSERT',
      payload: result.rows[0]
    });

    return res.json({ success: true, address: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[ProfileAPI] Error updating address', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to update address' });
  } finally {
    client.release();
  }
});

/**
 * DELETE /api/v1/profile/addresses/:id
 */
router.delete('/addresses/:id', async (req, res) => {
  const pool = getPool();
  const { id } = req.params;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const result = await client.query(`DELETE FROM customer_addresses WHERE id = $1 AND user_id = $2 RETURNING id`, [id, req.user.pg_id]);
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Address not found' });
    }

    await client.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, metadata) VALUES ($1, $2, 'Address Removed', $3)`,
      [req.user.pg_id, req.user.email, { address_id: id }]
    );

    await client.query('COMMIT');

    await firestoreSyncService.queueSync({
      entityType: 'customer_addresses',
      entityId: id,
      firebaseUid: req.user.uid,
      operation: 'DELETE',
      payload: null
    });

    return res.json({ success: true, message: 'Address removed' });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[ProfileAPI] Error deleting address', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to delete address' });
  } finally {
    client.release();
  }
});

/**
 * PATCH /api/v1/profile/preferences
 */
router.patch('/preferences', async (req, res) => {
  const pool = getPool();
  const { language, notifications_enabled, marketing_opt_in, theme, voice_search_enabled } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE customer_preferences 
       SET language = COALESCE($1, language),
           notifications_enabled = COALESCE($2, notifications_enabled),
           marketing_opt_in = COALESCE($3, marketing_opt_in),
           theme = COALESCE($4, theme),
           voice_search_enabled = COALESCE($5, voice_search_enabled)
       WHERE user_id = $6 RETURNING *`,
      [language, notifications_enabled, marketing_opt_in, theme, voice_search_enabled, req.user.pg_id]
    );

    await client.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, metadata) VALUES ($1, $2, 'Preferences Updated', $3)`,
      [req.user.pg_id, req.user.email, { updated_fields: Object.keys(req.body) }]
    );

    await client.query('COMMIT');

    await firestoreSyncService.queueSync({
      entityType: 'customer_preferences',
      entityId: result.rows[0].id,
      firebaseUid: req.user.uid,
      operation: 'UPSERT',
      payload: result.rows[0]
    });

    return res.json({ success: true, preferences: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[ProfileAPI] Error updating preferences', { error: error.message });
    return res.status(500).json({ success: false, error: 'Failed to update preferences' });
  } finally {
    client.release();
  }
});

module.exports = router;
