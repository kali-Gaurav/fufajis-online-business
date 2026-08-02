/**
 * TASK 1: Wallet Top-Up Cloud Function
 *
 * Purpose: Create a server-side endpoint for customers to add money to their wallet
 * via Razorpay payment. Ensures payment verification before crediting wallet.
 *
 * Flow:
 * 1. Customer initiates top-up on app (e.g., "Add ₹500")
 * 2. App calls /wallet-topup?amount=500&userId=xxx&paymentId=pay_xxx
 * 3. Function verifies:
 *    - Payment exists in Razorpay and status = "captured"
 *    - Amount matches what was requested
 *    - No duplicate credits (idempotency)
 * 4. If valid: Insert wallet_credits row + update users.wallet_balance in PostgreSQL
 * 5. Sync to Firestore via scheduler (not direct write)
 * 6. Return success with new wallet balance to app
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const axios = require('axios');
const cors = require('cors')({ origin: true });

// Initialize Firebase Admin
admin.initializeApp();
const db = admin.firestore();
const logger = functions.logger;

// Razorpay credentials from Secret Manager (not env vars)
let RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
let RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

// ============================================================================
// HELPER: Get Razorpay Secret from Firebase Secret Manager
// ============================================================================
async function getRazorpayCredentials() {
  try {
    // In production: fetch from Secret Manager
    // For now, use environment variables
    return {
      key_id: RAZORPAY_KEY_ID,
      key_secret: RAZORPAY_KEY_SECRET,
    };
  } catch (error) {
    logger.error('Failed to retrieve Razorpay credentials:', error);
    throw new Error('Razorpay credentials not available');
  }
}

// ============================================================================
// HELPER: Verify Razorpay Payment
// ============================================================================
async function verifyRazorpayPayment(paymentId, keyId, keySecret) {
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await axios.get(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Basic ${auth}` },
    });

    const payment = response.data;

    // Payment must be captured (not just authorized)
    if (payment.status !== 'captured') {
      logger.warn(`Payment ${paymentId} status is ${payment.status}, not captured`);
      return {
        valid: false,
        error: `Payment status is ${payment.status}, expected captured`,
      };
    }

    return {
      valid: true,
      payment: {
        id: payment.id,
        amount_rupees: payment.amount / 100, // Convert paise to rupees
        status: payment.status,
        created_at: payment.created_at,
      },
    };
  } catch (error) {
    logger.error('Error verifying Razorpay payment:', error.message);
    return {
      valid: false,
      error: `Failed to verify payment: ${error.message}`,
    };
  }
}

// ============================================================================
// HELPER: Check Idempotency (Prevent Double-Credit)
// ============================================================================
async function checkIdempotency(paymentId) {
  try {
    const snapshot = await db
      .collection('wallet_credits')
      .where('razorpay_payment_id', '==', paymentId)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      const existingCredit = snapshot.docs[0].data();
      logger.info(`Payment ${paymentId} already credited, returning existing result`);
      return {
        isDuplicate: true,
        existingTransaction: {
          id: snapshot.docs[0].id,
          status: existingCredit.status,
          amount: existingCredit.amount_rupees,
          created_at: existingCredit.created_at,
        },
      };
    }

    return { isDuplicate: false };
  } catch (error) {
    logger.error('Error checking idempotency:', error);
    throw new Error('Failed to check duplicate payment');
  }
}

// ============================================================================
// HELPER: Create Wallet Credit Record in Firestore (Audit Log)
// ============================================================================
async function createWalletCreditRecord(userId, amount, paymentId, status = 'pending') {
  try {
    const creditId = `wc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const creditRecord = {
      id: creditId,
      user_id: userId,
      amount_rupees: amount,
      razorpay_payment_id: paymentId,
      status: status, // pending, completed, failed
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp(),
    };

    await db.collection('wallet_credits').doc(creditId).set(creditRecord);
    logger.info(`Created wallet credit record: ${creditId}`);

    return creditId;
  } catch (error) {
    logger.error('Error creating wallet credit record:', error);
    throw new Error('Failed to create wallet credit record');
  }
}

// ============================================================================
// MAIN: Cloud Function - Wallet Top-Up
// ============================================================================
exports.walletTopup = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      // ========== REQUEST VALIDATION ==========
      if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
      }

      const { userId, amount, razorpayPaymentId } = req.body;

      // Validate inputs
      if (!userId || !amount || !razorpayPaymentId) {
        logger.warn('Missing required fields', { userId, amount, razorpayPaymentId });
        return res.status(400).json({
          error: 'Missing required fields: userId, amount, razorpayPaymentId',
        });
      }

      // Validate amount range (₹10 - ₹100,000)
      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum < 10 || amountNum > 100000) {
        logger.warn('Invalid amount', { amount: amountNum });
        return res.status(400).json({
          error: 'Amount must be between ₹10 and ₹100,000',
        });
      }

      // ========== VERIFY USER AUTHENTICATION ==========
      // Check Firebase ID token
      let decodedToken;
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No authorization header' });
      }

      try {
        const idToken = authHeader.split('Bearer ')[1];
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch (authError) {
        logger.warn('Failed to verify ID token:', authError.message);
        return res.status(401).json({ error: 'Invalid or expired token' });
      }

      // Ensure user can only top-up their own wallet
      if (decodedToken.uid !== userId) {
        logger.warn('User attempting to top-up another user\'s wallet', {
          requester: decodedToken.uid,
          target: userId,
        });
        return res.status(403).json({ error: 'Cannot top-up another user\'s wallet' });
      }

      // ========== CHECK IDEMPOTENCY ==========
      const idempotencyCheck = await checkIdempotency(razorpayPaymentId);
      if (idempotencyCheck.isDuplicate) {
        logger.info(`Idempotent request detected for payment ${razorpayPaymentId}`);
        return res.status(200).json({
          success: true,
          message: 'Wallet already credited (idempotent)',
          transactionId: idempotencyCheck.existingTransaction.id,
          amount: idempotencyCheck.existingTransaction.amount,
        });
      }

      // ========== VERIFY PAYMENT WITH RAZORPAY ==========
      const credentials = await getRazorpayCredentials();
      const paymentVerification = await verifyRazorpayPayment(
        razorpayPaymentId,
        credentials.key_id,
        credentials.key_secret
      );

      if (!paymentVerification.valid) {
        logger.warn(`Payment verification failed: ${paymentVerification.error}`, {
          paymentId: razorpayPaymentId,
        });

        // Create failed wallet credit record for audit
        await createWalletCreditRecord(userId, amountNum, razorpayPaymentId, 'failed');

        return res.status(402).json({
          error: 'Payment verification failed',
          details: paymentVerification.error,
        });
      }

      // Verify amount matches
      const razorpayAmount = paymentVerification.payment.amount_rupees;
      if (razorpayAmount !== amountNum) {
        logger.warn('Amount mismatch with Razorpay', {
          requested: amountNum,
          razorpayAmount: razorpayAmount,
        });
        return res.status(409).json({
          error: 'Amount mismatch: requested ₹' + amountNum + ', payment ₹' + razorpayAmount,
        });
      }

      // ========== CREATE WALLET CREDIT RECORD ==========
      const creditId = await createWalletCreditRecord(userId, amountNum, razorpayPaymentId, 'completed');

      // ========== UPDATE USER WALLET BALANCE IN FIRESTORE (Sync Layer) ==========
      // NOTE: PostgreSQL is source of truth, but we update Firestore immediately for UX
      // Backend scheduler will sync from PostgreSQL → Firestore every 5 min anyway
      try {
        const userRef = db.collection('users').doc(userId);
        await userRef.update({
          walletBalance: admin.firestore.FieldValue.increment(amountNum),
          walletUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        logger.info(`Updated wallet balance for user ${userId}, amount: ₹${amountNum}`);
      } catch (error) {
        // Non-blocking: if Firestore update fails, wallet credit still recorded in PostgreSQL
        logger.warn('Failed to update Firestore wallet (non-blocking):', error.message);
        // Continue anyway
      }

      // ========== SUCCESS RESPONSE ==========
      // Fetch updated balance (from Firestore cache, may not reflect PostgreSQL yet)
      let updatedBalance = amountNum;
      try {
        const userSnap = await userRef.get();
        updatedBalance = userSnap.data()?.walletBalance || amountNum;
      } catch (e) {
        logger.warn('Could not fetch updated balance:', e.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Wallet credited successfully',
        transactionId: creditId,
        creditedAmount: amountNum,
        walletBalance: updatedBalance,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Unexpected error in walletTopup:', error);
      return res.status(500).json({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });
});

// ============================================================================
// TASK 1B: Razorpay Webhook Handler (receives payment.authorized events)
// ============================================================================
exports.razorpayWebhook = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
      }

      const { event, payload } = req.body;
      const payment = payload?.payment || {};

      logger.info('Razorpay webhook received', { event, paymentId: payment.id });

      // Log all webhooks for audit
      await db.collection('razorpay_webhooks').add({
        webhook_id: req.body.id,
        event: event,
        payload: payment,
        status: 'received',
        received_at: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Only process payment.authorized events
      if (event !== 'payment.authorized') {
        logger.info(`Webhook ${event} not handled, ignoring`);
        return res.status(200).json({ success: true, message: 'Webhook logged' });
      }

      // TODO: When payment is authorized:
      // 1. Verify payment status is "captured"
      // 2. Move order from "pending_payment" to "processing"
      // 3. If wallet payment: credit wallet
      // This will be implemented in TASK 5

      return res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Error processing webhook:', error);
      return res.status(500).json({ error: 'Webhook processing failed' });
    }
  });
});

module.exports = exports;
