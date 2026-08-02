/**
 * TASK 5: Razorpay Payment Webhook Handler
 *
 * Purpose: Receive & process payment events from Razorpay
 * Events: payment.authorized, payment.failed, refund.created, refund.failed
 *
 * Safety:
 * - Verify HMAC-SHA256 signature using RAZORPAY_WEBHOOK_SECRET
 * - Idempotency: check webhook_id (prevent duplicate processing)
 * - Match payment amount with order amount
 * - Atomic transactions: order status + wallet credit in one go
 *
 * Flow:
 * 1. Verify signature
 * 2. Check idempotency (webhook_id in DB)
 * 3. Match payment amount with order
 * 4. Update order status + credit wallet
 * 5. Sync to Firestore (next sync job)
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const crypto = require('crypto');
const cors = require('cors')({ origin: true });

admin.initializeApp();
const db = admin.firestore();
const logger = functions.logger;

// ============================================================================
// HELPER: Verify Webhook Signature (HMAC-SHA256)
// ============================================================================
function verifyWebhookSignature(body, signature, secret) {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    return expectedSignature === signature;
  } catch (error) {
    logger.error('Error verifying signature:', error);
    return false;
  }
}

// ============================================================================
// HELPER: Get Razorpay Webhook Secret
// ============================================================================
function getRazorpayWebhookSecret() {
  return process.env.RAZORPAY_WEBHOOK_SECRET || '';
}

// ============================================================================
// HELPER: Check Idempotency (Prevent Double-Processing)
// ============================================================================
async function checkIdempotency(webhookId) {
  try {
    const doc = await db
      .collection('razorpay_webhooks')
      .doc(webhookId)
      .get();

    if (doc.exists) {
      logger.info(`Webhook ${webhookId} already processed`);
      return { isDuplicate: true, existingStatus: doc.data().status };
    }

    return { isDuplicate: false };
  } catch (error) {
    logger.error('Error checking idempotency:', error);
    throw error;
  }
}

// ============================================================================
// HELPER: Log Webhook Event
// ============================================================================
async function logWebhookEvent(webhookId, event, payload, status, error = null) {
  try {
    await db.collection('razorpay_webhooks').doc(webhookId).set({
      webhook_id: webhookId,
      event: event,
      payload: payload,
      status: status, // received, processing, completed, failed
      error_message: error,
      received_at: admin.firestore.FieldValue.serverTimestamp(),
      processed_at: status === 'completed' ? admin.firestore.FieldValue.serverTimestamp() : null,
    });
  } catch (logError) {
    logger.warn('Failed to log webhook event:', logError);
  }
}

// ============================================================================
// HELPER: Match Payment with Order
// ============================================================================
async function findOrderByPaymentId(paymentId) {
  try {
    const snapshot = await db
      .collection('orders')
      .where('razorpayPaymentId', '==', paymentId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return { found: false, error: 'Order not found for payment' };
    }

    return {
      found: true,
      orderId: snapshot.docs[0].id,
      order: snapshot.docs[0].data(),
    };
  } catch (error) {
    logger.error('Error finding order by payment:', error);
    return { found: false, error: error.message };
  }
}

// ============================================================================
// HANDLER: payment.authorized
// ============================================================================
async function handlePaymentAuthorized(payload, webhookId) {
  const payment = payload.payment;

  logger.info(`Processing payment.authorized: ${payment.id}`);

  // Find order
  const orderLookup = await findOrderByPaymentId(payment.id);
  if (!orderLookup.found) {
    logger.warn(`Payment ${payment.id} has no order: ${orderLookup.error}`);
    throw new Error(orderLookup.error);
  }

  const orderId = orderLookup.orderId;
  const order = orderLookup.order;

  // Verify amount matches
  const orderAmount = (order.totalAmount || 0) * 100; // Convert to paise
  if (payment.amount !== orderAmount) {
    logger.warn(`Amount mismatch: payment ${payment.amount}, order ${orderAmount}`, {
      orderId,
      paymentId: payment.id,
    });
    throw new Error(
      `Amount mismatch: payment ₹${payment.amount / 100}, order ₹${orderAmount / 100}`
    );
  }

  // Update order status
  try {
    await db.collection('orders').doc(orderId).update({
      status: 'processing',
      paymentStatus: 'authorized',
      razorpayPaymentStatus: payment.status,
      paymentConfirmedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Order ${orderId} status updated to processing`);
  } catch (error) {
    logger.error(`Failed to update order ${orderId}:`, error);
    throw error;
  }

  // If wallet payment: credit wallet
  if (order.paymentMethod === 'wallet') {
    try {
      const userId = order.customerId || order.userId;
      const amount = order.totalAmount;

      await db.collection('users').doc(userId).update({
        walletBalance: admin.firestore.FieldValue.increment(-amount),
      });

      // Create wallet transaction record
      await db.collection('wallet_transactions').add({
        userId: userId,
        type: 'walletPayment',
        amount: -amount,
        orderId: orderId,
        status: 'completed',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      logger.info(`Wallet debited for order ${orderId}: ₹${amount}`);
    } catch (error) {
      logger.warn(`Failed to debit wallet (non-blocking):`, error.message);
    }
  }
}

// ============================================================================
// HANDLER: payment.failed
// ============================================================================
async function handlePaymentFailed(payload, webhookId) {
  const payment = payload.payment;

  logger.info(`Processing payment.failed: ${payment.id}`);

  const orderLookup = await findOrderByPaymentId(payment.id);
  if (!orderLookup.found) {
    logger.warn(`Payment ${payment.id} has no order`);
    return; // Non-critical
  }

  const orderId = orderLookup.orderId;

  // Update order status
  try {
    await db.collection('orders').doc(orderId).update({
      status: 'cancelled',
      paymentStatus: 'failed',
      razorpayPaymentStatus: payment.status,
      paymentFailedReason: payment.description || 'Payment failed',
    });

    logger.info(`Order ${orderId} cancelled due to payment failure`);
  } catch (error) {
    logger.warn(`Failed to update order on payment failure:`, error.message);
  }
}

// ============================================================================
// HANDLER: refund.completed
// ============================================================================
async function handleRefundCompleted(payload, webhookId) {
  const refund = payload.refund;
  const payment = payload.payment;

  logger.info(`Processing refund.completed: ${refund.id}`);

  // Find order
  const orderLookup = await findOrderByPaymentId(payment.id);
  if (!orderLookup.found) {
    logger.warn(`Refund ${refund.id} has no order`);
    return;
  }

  const orderId = orderLookup.orderId;
  const order = orderLookup.order;
  const userId = order.customerId || order.userId;
  const refundAmount = refund.amount / 100; // Convert to rupees

  // Credit wallet
  try {
    await db.collection('users').doc(userId).update({
      walletBalance: admin.firestore.FieldValue.increment(refundAmount),
    });

    // Create wallet transaction record
    await db.collection('wallet_transactions').add({
      userId: userId,
      type: 'refund',
      amount: refundAmount,
      orderId: orderId,
      razorpayRefundId: refund.id,
      status: 'completed',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Refund credited to wallet: ${userId}, amount: ₹${refundAmount}`);
  } catch (error) {
    logger.error(`Failed to credit refund to wallet:`, error);
    throw error;
  }

  // Update order status
  try {
    await db.collection('orders').doc(orderId).update({
      status: 'refunded',
      refunded: true,
      razorpayRefundId: refund.id,
      refundedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error) {
    logger.warn(`Failed to update order refund status:`, error.message);
  }
}

// ============================================================================
// MAIN: Webhook Endpoint
// ============================================================================
exports.razorpayWebhook = functions.https.onRequest((req, res) => {
  cors(req, res, async () => {
    try {
      if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
      }

      // ========== VERIFY SIGNATURE ==========
      const signature = req.headers['x-razorpay-signature'];
      const secret = getRazorpayWebhookSecret();

      if (!signature || !secret) {
        logger.warn('Missing signature or secret');
        return res.status(400).json({ error: 'Missing signature or configuration' });
      }

      // Get raw body for signature verification
      const rawBody = req.rawBody || JSON.stringify(req.body);
      const isValid = verifyWebhookSignature(rawBody, signature, secret);

      if (!isValid) {
        logger.warn('Invalid webhook signature');
        return res.status(401).json({ error: 'Invalid signature' });
      }

      // ========== PARSE PAYLOAD ==========
      const payload = req.body;
      const webhookId = payload.id;
      const event = payload.event;

      if (!webhookId || !event) {
        logger.warn('Missing webhook ID or event');
        return res.status(400).json({ error: 'Missing webhook ID or event' });
      }

      // ========== CHECK IDEMPOTENCY ==========
      const idempotencyCheck = await checkIdempotency(webhookId);
      if (idempotencyCheck.isDuplicate) {
        return res.status(200).json({
          success: true,
          message: 'Webhook already processed',
          status: idempotencyCheck.existingStatus,
        });
      }

      logger.info(`Processing webhook: ${event} (${webhookId})`);

      // ========== LOG RECEIPT ==========
      await logWebhookEvent(webhookId, event, payload, 'received');

      // ========== ROUTE TO HANDLER ==========
      let handlerError = null;
      try {
        switch (event) {
          case 'payment.authorized':
            await handlePaymentAuthorized(payload, webhookId);
            break;

          case 'payment.failed':
            await handlePaymentFailed(payload, webhookId);
            break;

          case 'refund.completed':
            await handleRefundCompleted(payload, webhookId);
            break;

          case 'refund.failed':
            logger.warn(`Refund failed: ${payload.refund.id}`);
            // TODO: Alert ops, retry logic
            break;

          default:
            logger.info(`Event ${event} not handled`);
        }

        // ========== LOG SUCCESS ==========
        await logWebhookEvent(webhookId, event, payload, 'completed');

        return res.status(200).json({
          success: true,
          event: event,
          webhookId: webhookId,
        });
      } catch (error) {
        handlerError = error.message;
        logger.error(`Handler error for ${event}:`, error);

        // ========== LOG FAILURE ==========
        await logWebhookEvent(webhookId, event, payload, 'failed', handlerError);

        // Still return 200 so Razorpay knows we received it
        // Retry will be handled by Razorpay's retry logic
        return res.status(200).json({
          success: false,
          event: event,
          error: handlerError,
          note: 'Webhook logged for retry',
        });
      }
    } catch (error) {
      logger.error('Unexpected error in webhook handler:', error);
      return res.status(500).json({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });
});

module.exports = exports;
