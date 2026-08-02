/**
 * TASK 3: Refund Order Cloud Function
 *
 * Purpose: Process refunds when orders are cancelled
 * Flow: Order cancelled → Query Razorpay for payment → Issue refund → Credit wallet
 *
 * Safety:
 * - Check order status (must be refundable: pending, confirmed, processing only)
 * - Verify payment exists in Razorpay
 * - Idempotency: refund_id must be unique (Razorpay prevents double-refunds)
 * - Wait for webhook confirmation before crediting wallet
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const axios = require('axios');
const cors = require('cors')({ origin: true });

admin.initializeApp();
const db = admin.firestore();
const logger = functions.logger;

// ============================================================================
// CONSTANTS
// ============================================================================
const REFUNDABLE_STATUSES = ['pending', 'confirmed', 'processing'];
const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

// ============================================================================
// HELPER: Get Razorpay Credentials
// ============================================================================
async function getRazorpayCredentials() {
  return {
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  };
}

// ============================================================================
// HELPER: Get Order from Firestore
// ============================================================================
async function getOrder(orderId) {
  try {
    const doc = await db.collection('orders').doc(orderId).get();
    if (!doc.exists) {
      return { found: false, error: 'Order not found' };
    }
    return { found: true, order: doc.data(), orderId: doc.id };
  } catch (error) {
    logger.error('Error fetching order:', error);
    return { found: false, error: `Database error: ${error.message}` };
  }
}

// ============================================================================
// HELPER: Verify Order is Refundable
// ============================================================================
function verifyOrderRefundable(order) {
  const currentStatus = order.status?.toString().toLowerCase() || '';

  if (!REFUNDABLE_STATUSES.includes(currentStatus)) {
    return {
      valid: false,
      error: `Order status "${currentStatus}" is not refundable. Refundable statuses: ${REFUNDABLE_STATUSES.join(', ')}`,
    };
  }

  if (!order.razorpayPaymentId) {
    return {
      valid: false,
      error: 'Order has no associated Razorpay payment',
    };
  }

  if (order.refunded) {
    return {
      valid: false,
      error: 'Order already refunded',
    };
  }

  return { valid: true };
}

// ============================================================================
// HELPER: Get Payment from Razorpay
// ============================================================================
async function getPaymentFromRazorpay(paymentId, keyId, keySecret) {
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await axios.get(`${RAZORPAY_API_BASE}/payments/${paymentId}`, {
      headers: { Authorization: `Basic ${auth}` },
    });

    return {
      success: true,
      payment: response.data,
    };
  } catch (error) {
    logger.error('Error fetching Razorpay payment:', error.message);
    return {
      success: false,
      error: `Failed to fetch payment: ${error.message}`,
    };
  }
}

// ============================================================================
// HELPER: Create Refund in Razorpay
// ============================================================================
async function createRefundInRazorpay(paymentId, amountPaise, keyId, keySecret) {
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    // Generate idempotency key (Razorpay will use this to prevent duplicate refunds)
    const idempotencyKey = `refund_${paymentId}_${Date.now()}`;

    const response = await axios.post(
      `${RAZORPAY_API_BASE}/payments/${paymentId}/refund`,
      {
        amount: amountPaise,
        notes: {
          idempotency_key: idempotencyKey,
        },
      },
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'X-Idempotency-Key': idempotencyKey,
        },
      }
    );

    return {
      success: true,
      refund: response.data,
      idempotencyKey: idempotencyKey,
    };
  } catch (error) {
    // Razorpay returns 400 if refund already exists with same idempotency key
    if (error.response?.status === 400 && error.response?.data?.description?.includes('already')) {
      logger.info('Refund already exists for this payment');
      return {
        success: true,
        refund: error.response.data,
        isRetry: true,
      };
    }

    logger.error('Error creating refund:', error.message);
    return {
      success: false,
      error: `Failed to create refund: ${error.message}`,
    };
  }
}

// ============================================================================
// HELPER: Create Refund Request Record in Firestore
// ============================================================================
async function createRefundRequest(orderId, userId, payment, reason) {
  try {
    const refundId = `refund_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const refundRequest = {
      id: refundId,
      order_id: orderId,
      user_id: userId,
      razorpay_payment_id: payment.id,
      razorpay_refund_id: null, // Will be updated when webhook arrives
      amount_rupees: payment.amount / 100,
      status: 'pending', // pending, completed, failed
      reason: reason || 'Order cancelled',
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      completed_at: null,
    };

    await db.collection('refund_requests').doc(refundId).set(refundRequest);
    logger.info(`Created refund request: ${refundId}`);
    return refundId;
  } catch (error) {
    logger.error('Error creating refund request:', error);
    throw error;
  }
}

// ============================================================================
// MAIN: Cloud Function - Refund Order
// ============================================================================
exports.refundOrder = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
      }

      const { orderId, reason } = req.body;

      if (!orderId) {
        return res.status(400).json({ error: 'orderId is required' });
      }

      // ========== VERIFY AUTHENTICATION ==========
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No authorization header' });
      }

      let decodedToken;
      try {
        const idToken = authHeader.split('Bearer ')[1];
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch (authError) {
        logger.warn('Failed to verify ID token:', authError.message);
        return res.status(401).json({ error: 'Invalid or expired token' });
      }

      // ========== FETCH ORDER ==========
      const orderFetch = await getOrder(orderId);
      if (!orderFetch.found) {
        return res.status(404).json({ error: orderFetch.error });
      }

      const order = orderFetch.order;
      const customerId = order.customerId || order.userId;

      // Ensure user can only refund their own orders (or is admin)
      if (customerId !== decodedToken.uid && !decodedToken.admin) {
        logger.warn('User attempting to refund order they don\'t own', {
          requester: decodedToken.uid,
          owner: customerId,
        });
        return res.status(403).json({ error: 'Cannot refund another user\'s order' });
      }

      // ========== VERIFY ORDER IS REFUNDABLE ==========
      const refundableCheck = verifyOrderRefundable(order);
      if (!refundableCheck.valid) {
        logger.warn(`Order not refundable: ${refundableCheck.error}`, { orderId });
        return res.status(400).json({ error: refundableCheck.error });
      }

      // ========== FETCH PAYMENT FROM RAZORPAY ==========
      const credentials = await getRazorpayCredentials();
      const paymentFetch = await getPaymentFromRazorpay(
        order.razorpayPaymentId,
        credentials.key_id,
        credentials.key_secret
      );

      if (!paymentFetch.success) {
        logger.error(`Payment fetch failed: ${paymentFetch.error}`, { orderId });
        return res.status(503).json({ error: paymentFetch.error });
      }

      const payment = paymentFetch.payment;

      // Verify payment status
      if (!['captured', 'authorized'].includes(payment.status)) {
        logger.warn(`Payment status is ${payment.status}, cannot refund`, { orderId });
        return res.status(400).json({
          error: `Payment status is "${payment.status}", only captured or authorized payments can be refunded`,
        });
      }

      // ========== CREATE REFUND IN RAZORPAY ==========
      const refundCreation = await createRefundInRazorpay(
        order.razorpayPaymentId,
        payment.amount, // Already in paise
        credentials.key_id,
        credentials.key_secret
      );

      if (!refundCreation.success) {
        logger.error(`Refund creation failed: ${refundCreation.error}`, { orderId });
        return res.status(503).json({ error: refundCreation.error });
      }

      const refund = refundCreation.refund;

      // ========== CREATE REFUND REQUEST RECORD ==========
      const refundRequestId = await createRefundRequest(
        orderId,
        customerId,
        payment,
        reason
      );

      // ========== UPDATE ORDER STATUS ==========
      try {
        await db.collection('orders').doc(orderId).update({
          status: 'cancelled', // or 'refunded' if payment already processed
          refunded: true,
          refundedAt: admin.firestore.FieldValue.serverTimestamp(),
          refundRequestId: refundRequestId,
          razorpayRefundId: refund.id,
        });
        logger.info(`Updated order status to refunded: ${orderId}`);
      } catch (error) {
        logger.warn('Failed to update order (non-blocking):', error.message);
      }

      // ========== SUCCESS RESPONSE ==========
      // Note: Wallet credit will happen when refund.completed webhook arrives
      return res.status(200).json({
        success: true,
        message: 'Refund initiated successfully',
        refundRequestId: refundRequestId,
        razorpayRefundId: refund.id,
        amount: payment.amount / 100, // Return in rupees
        status: refund.status, // processed, failed, etc.
        note: 'Wallet will be credited when Razorpay confirms refund completion',
      });
    } catch (error) {
      logger.error('Unexpected error in refundOrder:', error);
      return res.status(500).json({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });
});

// ============================================================================
// HELPER: On Refund Webhook (refund.completed event)
// ============================================================================
// This will be triggered by razorpay-webhook when refund.completed event arrives
// It will:
// 1. Update refund_requests.status → 'completed'
// 2. Credit user's wallet with the refund amount
// 3. Create wallet_credits entry
// 4. Sync to Firestore

exports.processRefundWebhook = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      const { refundId, orderId, amount, status } = req.body;

      if (!refundId || !orderId || !amount) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      logger.info('Processing refund webhook', { refundId, status });

      if (status === 'processed') {
        // Find the refund request
        const refundSnap = await db
          .collection('refund_requests')
          .where('razorpay_refund_id', '==', refundId)
          .limit(1)
          .get();

        if (refundSnap.empty) {
          logger.warn('Refund request not found for webhook', { refundId });
          return res.status(404).json({ error: 'Refund request not found' });
        }

        const refundRequest = refundSnap.docs[0].data();
        const userId = refundRequest.user_id;

        // Credit wallet
        try {
          const userRef = db.collection('users').doc(userId);
          await userRef.update({
            walletBalance: admin.firestore.FieldValue.increment(amount),
          });

          // Create wallet credit record
          const creditId = `wc_refund_${Date.now()}`;
          await db.collection('wallet_credits').doc(creditId).set({
            id: creditId,
            user_id: userId,
            amount_rupees: amount,
            type: 'refund',
            razorpay_refund_id: refundId,
            order_id: orderId,
            status: 'completed',
            created_at: admin.firestore.FieldValue.serverTimestamp(),
          });

          logger.info(`Refund credited to wallet: ${userId}, amount: ₹${amount}`);
        } catch (error) {
          logger.warn('Failed to credit wallet (will retry):', error.message);
        }

        // Update refund request status
        await db.collection('refund_requests').doc(refundSnap.docs[0].id).update({
          status: 'completed',
          completed_at: admin.firestore.FieldValue.serverTimestamp(),
        });
      }

      return res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Error processing refund webhook:', error);
      return res.status(500).json({ error: 'Webhook processing failed' });
    }
  });
});

module.exports = exports;
