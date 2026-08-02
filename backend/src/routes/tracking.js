const express = require('express');
const router = express.Router();
const { verifyToken: verifyAuth } = require('../auth');
const trackingService = require('../services/TrackingService');

/**
 * GET /api/v1/orders/:id/tracking
 * Fetch the unified customer order tracking timeline
 */
router.get('/:id/tracking', verifyAuth, async (req, res) => {
  try {
    const orderId = req.params.id;
    const customerId = req.user.uid;

    const trackingData = await trackingService.getOrderTracking(orderId, customerId);
    
    return res.json({
      success: true,
      data: trackingData
    });
  } catch (err) {
    console.error(`[TrackingRoute] Failed to get tracking for order ${req.params.id}:`, err.message);
    
    if (err.message === 'Order not found or unauthorized') {
      return res.status(404).json({ success: false, error: err.message });
    }
    
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

module.exports = router;

