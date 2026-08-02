const { getPool } = require('../db/pool');
const InventoryReservationService = require('./InventoryReservationService');
const RazorpayService = require('./RazorpayService');
const EventDispatcher = require('../events/EventDispatcher');
const EVENT_TYPES = require('../events/eventTypes');

class CheckoutService {
  /**
   * Orchestrates the checkout process: Validate -> Reserve -> Calculate -> Create Session -> Payment
   */
  async processCheckout(userId, checkoutData) {
    const { items, addressId, paymentMethod, deliverySlot, couponCode, idempotencyKey } = checkoutData;

    // Validate COD limits
    const isCod = paymentMethod === 'COD';
    
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // 0. Active sessions limit (Fraud Guardrail)
      const activeSessionsRes = await client.query(
        `SELECT COUNT(*) FROM checkout_sessions WHERE customer_id = $1 AND status IN ('STARTED', 'RESERVING', 'PAYMENT_PENDING')`,
        [userId]
      );
      if (parseInt(activeSessionsRes.rows[0].count) >= 3) {
        throw new Error('Too many active checkouts. Please wait a few minutes before trying again.');
      }

      // 0. Idempotency Check
      if (idempotencyKey) {
        const existingSession = await client.query(
          `SELECT id, total_amount, payment_method FROM checkout_sessions WHERE idempotency_key = $1`,
          [idempotencyKey]
        );
        if (existingSession.rows.length > 0) {
           // Return the existing session if it matches. For a real implementation, you'd fetch the payment info too.
           // This prevents duplicate reservations.
           const session = existingSession.rows[0];
           await client.query('ROLLBACK');
           return {
             session_id: session.id,
             total_amount: session.total_amount,
             payment: {
                provider: session.payment_method,
                // In a full implementation, you'd fetch the actual razorpay order id here
             },
             recovered: true
           };
        }
      }

      // 1. Calculate items subtotal and lock product rows
      let itemsSubtotal = 0;
      const orderItems = [];

      for (const item of items) {
        const prodRes = await client.query(`SELECT price FROM products WHERE id = $1`, [item.product_id]);
        if (prodRes.rows.length === 0) throw new Error(`Product ${item.product_id} not found`);
        
        const unitPrice = parseFloat(prodRes.rows[0].price);
        const subtotal = unitPrice * item.quantity;
        itemsSubtotal += subtotal;

        orderItems.push({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: unitPrice,
          subtotal: subtotal
        });
      }

      // 2. Validate COD Limit (Max ₹2000)
      if (isCod && itemsSubtotal > 2000) {
        throw new Error('Cash on Delivery is not available for orders above ₹2,000. Please pay online.');
      }

      // 3. Create Checkout Session (Status: RESERVING)
      const sessionRes = await client.query(
        `INSERT INTO checkout_sessions 
         (customer_id, cart_snapshot, address_id, payment_method, delivery_slot, status, total_amount, delivery_charge, tax_amount, discount_amount, expires_at, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, 'RESERVING', $6, $7, $8, $9, NOW() + INTERVAL '10 minutes', $10)
         RETURNING id`,
        [userId, JSON.stringify(orderItems), addressId, paymentMethod, deliverySlot, itemsSubtotal, 0, 0, 0, idempotencyKey] 
      );
      
      const sessionId = sessionRes.rows[0].id;

      // 4. Reserve Inventory (Throws if out of stock, rolling back transaction)
      await InventoryReservationService.reserveInventory(client, sessionId, orderItems, 10);

      // 5. Calculate Final Totals
      const deliveryCharge = itemsSubtotal < 500 ? 50 : 0;
      const finalTotal = itemsSubtotal + deliveryCharge;

      // Update session with final numbers and move to PAYMENT_PENDING or COMPLETED(for COD)
      const sessionStatus = isCod ? 'COMPLETED' : 'PAYMENT_PENDING';

      await client.query(
        `UPDATE checkout_sessions 
         SET total_amount = $1, delivery_charge = $2, status = $3, updated_at = NOW() 
         WHERE id = $4`,
        [finalTotal, deliveryCharge, sessionStatus, sessionId]
      );

      let paymentResponse = null;

      if (!isCod) {
        // 6. Issue Razorpay Order
        const rzpOrder = await RazorpayService.createOrder(finalTotal, sessionId);
        
        // Insert into payments table
        await client.query(
          `INSERT INTO payments (checkout_session_id, provider, provider_order_id, amount, status)
           VALUES ($1, 'RAZORPAY', $2, $3, 'PENDING')`,
          [sessionId, rzpOrder.id, finalTotal]
        );

        paymentResponse = {
          provider: 'RAZORPAY',
          order_id: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
          key_id: RazorpayService.key_id
        };
      } else {
        // COD logic: immediately create the order since payment is on delivery
        const orderRes = await client.query(
          `INSERT INTO orders (order_number, customer_id, address_id, checkout_session_id, status, payment_method, total_amount, tax_amount, delivery_charge, discount_amount)
           VALUES ('ORD-' || extract(epoch from now())::bigint, $1, $2, $3, 'CONFIRMED', 'COD', $4, 0, $5, 0)
           RETURNING id, order_number`,
          [userId, addressId, sessionId, finalTotal, deliveryCharge]
        );
        
        const orderId = orderRes.rows[0].id;

        for (const item of orderItems) {
          await client.query(
            `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal)
             VALUES ($1, $2, $3, $4, $5)`,
            [orderId, item.product_id, item.quantity, item.unit_price, item.subtotal]
          );
        }

        // Consume inventory
        await InventoryReservationService.consumeReservations(client, sessionId);
        
        // Fetch user email for order confirmation
        const userRes = await client.query(`SELECT email FROM users WHERE id = $1`, [userId]);
        const userEmail = userRes.rows.length > 0 ? userRes.rows[0].email : null;

        // Dispatch Domain Event
        EventDispatcher.dispatch(EVENT_TYPES.ORDER_CONFIRMED, {
          orderId: orderId,
          orderNumber: orderRes.rows[0].order_number,
          userId: userId,
          userEmail: userEmail,
          totalAmount: finalTotal,
          paymentMethod: 'COD',
          status: 'CONFIRMED'
        });

        paymentResponse = {
          provider: 'COD',
          order_id: orderRes.rows[0].order_number,
          amount: finalTotal
        };
      }

      await client.query('COMMIT');

      return {
        session_id: sessionId,
        total_amount: finalTotal,
        payment: paymentResponse
      };

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Handle Razorpay Webhook for payment success
   */
  async handlePaymentSuccess(providerOrderId, providerPaymentId, signature) {
    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Find the payment record, locking it to prevent concurrent webhook processing
      const payRes = await client.query(
        `SELECT id, checkout_session_id, status FROM payments WHERE provider_order_id = $1 FOR UPDATE`,
        [providerOrderId]
      );

      if (payRes.rows.length === 0) throw new Error('Payment record not found');
      
      const payment = payRes.rows[0];
      const paymentId = payment.id;
      const sessionId = payment.checkout_session_id;

      // Webhook Idempotency: If already success, just return
      if (payment.status === 'SUCCESS') {
        console.log(`[Webhook] Payment ${providerOrderId} already processed.`);
        await client.query('ROLLBACK');
        return;
      }

      // Lock the checkout session to prevent cleanup cron from racing
      const sessionRes = await client.query(
        `SELECT * FROM checkout_sessions WHERE id = $1 FOR UPDATE`, 
        [sessionId]
      );
      
      if (sessionRes.rows.length === 0) throw new Error('Checkout session not found');
      const session = sessionRes.rows[0];

      // If the session was already abandoned (e.g. by cleanup), we have a delayed webhook.
      // We must either refund it or manually intervene. For now, log it and fail to create order.
      if (session.status === 'ABANDONED') {
        console.error(`[Webhook] ALERT: Received success webhook for ABANDONED session ${sessionId}. Needs manual refund.`);
        // Mark payment as success but don't create order, we need to refund
        await client.query(
          `UPDATE payments SET status = 'SUCCESS', provider_payment_id = $1, updated_at = NOW() WHERE id = $2`,
          [providerPaymentId, paymentId]
        );
        await client.query('COMMIT');
        return;
      }

      // Update payment
      await client.query(
        `UPDATE payments SET status = 'SUCCESS', provider_payment_id = $1, updated_at = NOW() WHERE id = $2`,
        [providerPaymentId, paymentId]
      );

      // Audit log
      await client.query(
        `INSERT INTO payment_attempts (payment_id, event, metadata) VALUES ($1, 'SUCCESS', $2)`,
        [paymentId, JSON.stringify({ signature })]
      );

      // Consume reservations
      await InventoryReservationService.consumeReservations(client, sessionId);

      // Create Order
      const orderRes = await client.query(
        `INSERT INTO orders (order_number, customer_id, address_id, checkout_session_id, status, payment_method, total_amount, tax_amount, delivery_charge, discount_amount)
         VALUES ('ORD-' || extract(epoch from now())::bigint, $1, $2, $3, 'CONFIRMED', $4, $5, $6, $7, $8)
         RETURNING id, order_number`,
        [session.customer_id, session.address_id, sessionId, session.payment_method, session.total_amount, session.tax_amount, session.delivery_charge, session.discount_amount]
      );

      const orderId = orderRes.rows[0].id;

      // Insert Order Items from cart snapshot
      const cartItems = session.cart_snapshot;
      for (const item of cartItems) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal)
           VALUES ($1, $2, $3, $4, $5)`,
          [orderId, item.product_id, item.quantity, item.unit_price, item.subtotal]
        );
      }

      // Update order in payment record
      await client.query(`UPDATE payments SET order_id = $1 WHERE id = $2`, [orderId, paymentId]);

      // Update session status
      await client.query(`UPDATE checkout_sessions SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1`, [sessionId]);

      // Log Order status change
      await client.query(
        `INSERT INTO order_status_history (order_id, new_status, source, reason)
         VALUES ($1, 'CONFIRMED', 'SYSTEM', 'Payment successful')`,
        [orderId]
      );

      // Fetch user email for event payload
      const userRes = await client.query(`SELECT email FROM users WHERE id = $1`, [session.customer_id]);
      const userEmail = userRes.rows.length > 0 ? userRes.rows[0].email : null;

      // Dispatch Domain Event (Outside of the transaction ideally, but inside is fine if we just emit asynchronously)
      EventDispatcher.dispatch(EVENT_TYPES.ORDER_CONFIRMED, {
        orderId: orderId,
        orderNumber: orderRes.rows[0].order_number,
        userId: session.customer_id,
        userEmail: userEmail,
        totalAmount: session.total_amount,
        paymentMethod: session.payment_method,
        status: 'CONFIRMED'
      });

      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
}

module.exports = new CheckoutService();
