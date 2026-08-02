/**
 * ============================================================================
 * email-otp.js - Email OTP Verification Routes (SECURE)
 * ============================================================================
 * Security:
 * - OTPs hashed with Argon2 before storage
 * - Stored in PostgreSQL
 * - Rate limiting by Email, IP, and Device
 * - Max attempt tracking
 * - Detailed Audit Logging
 * ============================================================================
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const argon2 = require('argon2');
const { admin } = require('../firestore');
const ResendService = require('../services/ResendService');
const { getPool } = require('../db/pool');
const { Redis } = require('@upstash/redis');
const logger = require('../services/logger'); // Assuming winston logger

const redisClient = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

const resendService = new ResendService();

const OTP_CONFIG = {
  LENGTH: 6,
  VALIDITY_MINUTES: 10,
  MAX_ATTEMPTS: 5,
  COOLDOWN_SECONDS: 60,
  RATE_LIMIT: {
    EMAIL_PER_HOUR: 5,
    IP_PER_HOUR: 20,
    DEVICE_PER_HOUR: 10,
    USER_PER_DAY: 50,
  },
};

/**
 * Helper to insert audit logs
 */
async function logAudit(pool, { userId = null, email, eventType, req, success = true, metadata = {} }) {
  try {
    const ip = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || null;
    const deviceId = req.headers['x-device-id'] || null;

    await pool.query(
      `INSERT INTO auth_audit_logs (user_id, email, event_type, ip_address, user_agent, device_id, success, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, email, eventType, ip, userAgent, deviceId, success, metadata]
    );
  } catch (err) {
    logger.error('[AuditLog] Failed to insert audit log', { error: err.message, eventType, email });
  }
}

/**
 * POST /api/auth/email/request-otp
 */
router.post('/request-otp', async (req, res) => {
  const pool = getPool();
  let { email, purpose = 'login' } = req.body;
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const deviceId = req.headers['x-device-id'] || 'unknown';
  const userAgent = req.headers['user-agent'] || null;

  try {
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Invalid email address' });
    }
    
    // Normalize email
    email = email.trim().toLowerCase();

    const validPurposes = ['signup', 'login', 'password_reset', 'email_verification'];
    if (!validPurposes.includes(purpose)) {
      return res.status(400).json({ success: false, error: 'Invalid purpose' });
    }

    await logAudit(pool, { email, eventType: 'OTP Requested', req, metadata: { purpose } });

    // Cooldown
    const cooldownKey = `otp:cooldown:${email}:${purpose}`;
    if (await redisClient.get(cooldownKey)) {
      await logAudit(pool, { email, eventType: 'Rate Limited', req, success: false, metadata: { reason: 'cooldown' } });
      return res.status(429).json({ success: false, error: 'Please wait 60 seconds before requesting another OTP.', retryAfter: 60 });
    }

    // Rate limits (Email, IP, Device)
    const rateChecks = [
      { key: `otp:rate:email:${email}`, limit: OTP_CONFIG.RATE_LIMIT.EMAIL_PER_HOUR, expiry: 3600, name: 'Email' },
      { key: `otp:rate:ip:${ip}`, limit: OTP_CONFIG.RATE_LIMIT.IP_PER_HOUR, expiry: 3600, name: 'IP' },
      { key: `otp:rate:device:${deviceId}`, limit: OTP_CONFIG.RATE_LIMIT.DEVICE_PER_HOUR, expiry: 3600, name: 'Device' },
      { key: `otp:rate:user:${email}:day`, limit: OTP_CONFIG.RATE_LIMIT.USER_PER_DAY, expiry: 86400, name: 'User Daily' }
    ];

    for (const check of rateChecks) {
      if (check.name === 'Device' && deviceId === 'unknown') continue;
      const count = await redisClient.incr(check.key);
      if (count === 1) await redisClient.expire(check.key, check.expiry);
      if (count > check.limit) {
        await logAudit(pool, { email, eventType: 'Rate Limited', req, success: false, metadata: { reason: `${check.name} limit exceeded` } });
        return res.status(429).json({ success: false, error: `Too many OTP requests. ${check.name} limit exceeded.` });
      }
    }

    // Generate and Hash OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const hashedOtp = await argon2.hash(otp, { type: argon2.argon2i, memoryCost: 2 ** 16, timeCost: 3, parallelism: 1 });
    const expiresAt = new Date(Date.now() + OTP_CONFIG.VALIDITY_MINUTES * 60 * 1000);

    // Invalidate previous OTP implicitly via ON CONFLICT DO UPDATE
    await pool.query(
      `INSERT INTO email_verifications (email, purpose, otp_hash, expires_at, attempts, verified, created_at, created_ip, device_id, user_agent, consumed_at)
       VALUES ($1, $2, $3, $4, 0, false, NOW(), $5, $6, $7, NULL)
       ON CONFLICT (email, purpose)
       DO UPDATE SET
         otp_hash = $3, expires_at = $4, attempts = 0, verified = false, created_at = NOW(), created_ip = $5, device_id = $6, user_agent = $7, consumed_at = NULL`,
      [email, purpose, hashedOtp, expiresAt, ip, deviceId, userAgent]
    );

    await redisClient.set(cooldownKey, '1', { ex: OTP_CONFIG.COOLDOWN_SECONDS });

    const emailResult = await resendService.sendOtpCode(email, otp, purpose);

    if (!emailResult.success) {
      logger.error('[EmailOTP] Failed to send OTP', { error: emailResult.error, email });
      await logAudit(pool, { email, eventType: 'OTP Failed to Send', req, success: false, metadata: { error: emailResult.error } });
      return res.status(500).json({ success: false, error: 'Failed to send OTP. Please try again.' });
    }

    logger.info(`[EmailOTP] OTP sent to ${email} for ${purpose}`);
    await logAudit(pool, { email, eventType: 'OTP Sent', req });

    return res.json({ success: true, message: `OTP sent to ${email}`, expiresIn: OTP_CONFIG.VALIDITY_MINUTES * 60, purpose });
  } catch (error) {
    logger.error('[EmailOTP] Error requesting OTP', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * POST /api/auth/email/verify-otp
 */
router.post('/verify-otp', async (req, res) => {
  const pool = getPool();
  let { email, code, purpose } = req.body;

  if (!email || typeof email !== 'string' || !code || !purpose) {
    return res.status(400).json({ success: false, error: 'Email, code, and purpose are required' });
  }
  if (code.length !== 6 || !/^\d+$/.test(code)) {
    return res.status(400).json({ success: false, error: 'Invalid OTP format' });
  }

  // Normalize email
  email = email.trim().toLowerCase();

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Fetch active OTP record with ROW LOCK to prevent concurrent validations
    const result = await client.query(
      `SELECT id, otp_hash, expires_at, attempts FROM email_verifications 
       WHERE email = $1 AND purpose = $2 AND verified = false AND consumed_at IS NULL 
       FOR UPDATE`,
      [email, purpose]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      await logAudit(pool, { email, eventType: 'OTP Failed', req, success: false, metadata: { reason: 'not_found_or_consumed' } });
      return res.status(400).json({ success: false, error: 'OTP not found, already consumed, or expired. Request a new one.' });
    }

    const record = result.rows[0];

    // Check expiry
    if (new Date() > new Date(record.expires_at)) {
      await client.query('UPDATE email_verifications SET consumed_at = NOW() WHERE id = $1', [record.id]);
      await client.query('COMMIT');
      await logAudit(pool, { email, eventType: 'OTP Expired', req, success: false });
      return res.status(400).json({ success: false, error: 'OTP expired. Request a new one.' });
    }

    // Check attempt limit
    if (record.attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
      await client.query('UPDATE email_verifications SET consumed_at = NOW() WHERE id = $1', [record.id]);
      await client.query('COMMIT');
      await logAudit(pool, { email, eventType: 'Rate Limited', req, success: false, metadata: { reason: 'max_attempts' } });
      return res.status(429).json({ success: false, error: 'Too many incorrect attempts. Request a new OTP.' });
    }

    // Verify hash
    let isValid = false;
    try { isValid = await argon2.verify(record.otp_hash, code); } catch (err) { logger.error('[EmailOTP] Argon2 verification error', { error: err.message }); }

    if (!isValid) {
      await client.query('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1', [record.id]);
      await client.query('COMMIT');
      await logAudit(pool, { email, eventType: 'OTP Failed', req, success: false, metadata: { reason: 'invalid_code' } });
      const remainingAttempts = OTP_CONFIG.MAX_ATTEMPTS - record.attempts - 1;
      return res.status(400).json({ success: false, error: 'Invalid OTP', remainingAttempts });
    }

    // Mark Consumed & Verified
    await client.query('UPDATE email_verifications SET verified = true, consumed_at = NOW() WHERE id = $1', [record.id]);
    
    // Only proceed to token issuance if we successfully update the DB
    await client.query('COMMIT');
    await logAudit(pool, { email, eventType: 'OTP Verified', req });

    logger.info(`[EmailOTP] OTP verified for ${email} (${purpose})`);

    if (purpose === 'login' || purpose === 'signup') {
      const db = admin.firestore();
      const userQuery = await db.collection('users').where('email', '==', email).limit(1).get();
      let userId, userData;

      if (userQuery.empty && purpose === 'signup') {
        userId = crypto.randomUUID();
        userData = { id: userId, email, createdAt: admin.firestore.FieldValue.serverTimestamp(), lastLogin: admin.firestore.FieldValue.serverTimestamp(), verified: true, verifiedAt: admin.firestore.FieldValue.serverTimestamp(), role: 'UserRole.customer' };
        await db.collection('users').doc(userId).set(userData);
        await resendService.sendWelcomeEmail(email, email.split('@')[0]);
      } else if (!userQuery.empty) {
        const userDoc = userQuery.docs[0];
        userId = userDoc.id;
        userData = userDoc.data();
        await db.collection('users').doc(userId).update({ lastLogin: admin.firestore.FieldValue.serverTimestamp(), verified: true, verifiedAt: admin.firestore.FieldValue.serverTimestamp() });
      } else {
        return res.status(400).json({ success: false, error: 'User not found. Sign up first.' });
      }

      const customToken = await admin.auth().createCustomToken(userId, { email, verified: true });
      await logAudit(pool, { userId, email, eventType: 'Custom Token Issued', req });
      await logAudit(pool, { userId, email, eventType: 'Login Success', req });

      return res.json({ success: true, token: customToken, user: { id: userId, email: userData.email, name: userData.name || email.split('@')[0], verified: true } });
    }

    if (purpose === 'password_reset') {
      const resetToken = crypto.randomBytes(32).toString('hex');
      await redisClient.set(`reset:${resetToken}`, email, { ex: 900 });
      return res.json({ success: true, resetToken, message: 'Email verified. You can now reset your password.' });
    }

    return res.json({ success: true, message: 'OTP verified' });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('[EmailOTP] Error verifying OTP', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  } finally {
    client.release();
  }
});

module.exports = router;
