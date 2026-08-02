const express = require('express');
const router = express.Router();
const { verifyToken: verifyAuth, requireRole } = require('../auth');
const DeliveryService = require('../services/DeliveryService');

// All rider routes are protected and strictly for the 'rider' role
router.use(verifyAuth, requireRole('rider'));

/**
 * GET /api/v1/rider/tasks
 * Returns active and historical tasks for the rider
 */
router.get('/tasks', async (req, res) => {
  try {
    const tasks = await DeliveryService.getRiderTasks(req.user.id);
    return res.json({ success: true, data: tasks });
  } catch (err) {
    console.error('[RiderRoute] Error fetching tasks:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * GET /api/v1/rider/tasks/:id
 * Returns task details
 */
router.get('/tasks/:id', async (req, res) => {
  try {
    const task = await DeliveryService.getRiderTaskDetails(req.params.id, req.user.id);
    return res.json({ success: true, data: task });
  } catch (err) {
    if (err.message.includes('not found')) {
      return res.status(404).json({ success: false, error: err.message });
    }
    console.error('[RiderRoute] Error fetching task details:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/accept
 * Rider accepts a task
 */
router.post('/tasks/:id/accept', async (req, res) => {
  try {
    const result = await DeliveryService.acceptTask(req.params.id, req.user.id);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/ready
 * Rider is ready to pick up
 */
router.post('/tasks/:id/ready', async (req, res) => {
  try {
    const result = await DeliveryService.readyToPickup(req.params.id, req.user.id);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/pickup
 * Rider picks up the package
 */
router.post('/tasks/:id/pickup', async (req, res) => {
  try {
    const result = await DeliveryService.pickupOrder(req.params.id, req.user.id);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/start
 * Rider starts journey (in_transit)
 */
router.post('/tasks/:id/start', async (req, res) => {
  try {
    const result = await DeliveryService.startDelivery(req.params.id, req.user.id);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/arrive
 * Rider arrives at location
 */
router.post('/tasks/:id/arrive', async (req, res) => {
  try {
    const { lat, lng } = req.body;
    const result = await DeliveryService.arriveAtLocation(req.params.id, req.user.id, lat, lng);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/complete
 * Rider verifies OTP and completes delivery
 */
router.post('/tasks/:id/complete', async (req, res) => {
  try {
    const { otp, photoUrl, notes, recipientName } = req.body;
    const result = await DeliveryService.completeDelivery(req.params.id, req.user.id, otp, photoUrl, notes, recipientName);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/v1/rider/tasks/:id/exception
 * Rider marks delivery as failed
 */
router.post('/tasks/:id/exception', async (req, res) => {
  try {
    const { reason } = req.body;
    const result = await DeliveryService.logException(req.params.id, req.user.id, reason);
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/v1/rider/metrics
 * Daily metrics and earnings MVP
 */
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await DeliveryService.getRiderMetrics(req.user.id);
    return res.json({ success: true, data: metrics });
  } catch (err) {
    console.error('[RiderRoute] Error fetching metrics:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * POST /api/v1/rider/location
 * Rider posts location update
 */
router.post('/location', async (req, res) => {
  try {
    const { lat, lng } = req.body;
    const result = await DeliveryService.updateRiderLocation(req.user.id, lat, lng);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('[RiderRoute] Error updating location:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

module.exports = router;

