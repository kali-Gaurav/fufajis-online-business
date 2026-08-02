const express = require('express');
const router = express.Router();
const { verifyToken: verifyAuth, requireRole } = require('../auth');
const dispatcherService = require('../services/DispatcherService');

// All dispatcher routes require authentication and appropriate roles
router.use(verifyAuth, requireRole('admin', 'employee', 'dispatcher')); // Assuming dispatcher role exists or falls under employee/admin

/**
 * GET /api/v1/dispatcher/queue
 * Returns the live delivery queue grouped by status
 */
router.get('/queue', async (req, res) => {
  try {
    const queue = await dispatcherService.getLiveQueue();
    return res.json({ success: true, data: queue });
  } catch (err) {
    console.error('[DispatcherRoute] Error fetching live queue:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * GET /api/v1/dispatcher/fleet
 * Returns all riders and their dynamic availability
 */
router.get('/fleet', async (req, res) => {
  try {
    const fleet = await dispatcherService.getRiderFleet();
    return res.json({ success: true, data: fleet });
  } catch (err) {
    console.error('[DispatcherRoute] Error fetching rider fleet:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * GET /api/v1/dispatcher/exceptions
 * Returns the exception queue
 */
router.get('/exceptions', async (req, res) => {
  try {
    const exceptions = await dispatcherService.getExceptions();
    return res.json({ success: true, data: exceptions });
  } catch (err) {
    console.error('[DispatcherRoute] Error fetching exceptions:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * GET /api/v1/dispatcher/metrics
 * Returns operational metrics (Delivery, Rider, Warehouse)
 */
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await dispatcherService.getMetrics();
    return res.json({ success: true, data: metrics });
  } catch (err) {
    console.error('[DispatcherRoute] Error fetching metrics:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

/**
 * POST /api/v1/dispatcher/assignments
 * Assigns a rider to a delivery task manually
 */
router.post('/assignments', async (req, res) => {
  try {
    const { taskId, riderId } = req.body;
    
    if (!taskId || !riderId) {
      return res.status(400).json({ success: false, error: 'taskId and riderId are required' });
    }

    const result = await dispatcherService.assignRider(taskId, riderId);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('[DispatcherRoute] Error assigning rider:', err.message);
    
    if (err.message.includes('Invalid transition') || err.message.includes('workload')) {
       return res.status(400).json({ success: false, error: err.message });
    }
    
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

module.exports = router;

