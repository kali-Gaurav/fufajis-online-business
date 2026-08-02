const express = require('express');
const router = express.Router();
const { verifyToken: authMiddleware } = require('../auth');
const CheckoutService = require('../services/CheckoutService');
const RazorpayService = require('../services/RazorpayService');

// POST /api/v1/checkout/process - Initiates Checkout
router.post('/process', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const checkoutData = req.body;
    
    // Ensure all required fields exist
    if (!checkoutData.items || checkoutData.items.length === 0) {
      return res.status(400).json({ success: false, error: 'Cart is empty' });
    }
    if (!checkoutData.addressId) {
      return res.status(400).json({ success: false, error: 'Address is required' });
    }
    if (!checkoutData.paymentMethod || !['RAZORPAY', 'COD'].includes(checkoutData.paymentMethod)) {
      return res.status(400).json({ success: false, error: 'Invalid payment method' });
    }

    const result = await CheckoutService.processCheckout(userId, checkoutData);
    
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ success: false, error: error.message || 'Checkout failed' });
  }
});

// POST /api/v1/checkout/webhook - Razorpay Webhook
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const body = req.body.toString();

    if (!RazorpayService.verifyWebhookSignature(body, signature)) {
      return res.status(400).send('Invalid signature');
    }

    const payload = JSON.parse(body);

    if (payload.event === 'payment.captured' || payload.event === 'order.paid') {
      const paymentEntity = payload.payload.payment.entity;
      const orderId = paymentEntity.order_id;
      const paymentId = paymentEntity.id;

      await CheckoutService.handlePaymentSuccess(orderId, paymentId, signature);
    }

    res.json({ status: 'ok' });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Webhook handler failed');
  }
});

module.exports = router;

