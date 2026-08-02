const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../auth'); 
const WarehouseService = require('../services/WarehouseService');
const ROLES = require('../constants/roles');

// All warehouse routes require authentication (and ideally an ADMIN or WAREHOUSE_STAFF role check)

// GET /api/v1/warehouse/orders/pending
router.get('/orders/pending', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const orders = await WarehouseService.getPendingOrders();
    res.json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/v1/warehouse/orders/:orderId/pick/start
router.post('/orders/:orderId/pick/start', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const result = await WarehouseService.startPicking(req.params.orderId, req.user.id);
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/v1/warehouse/pick/:pickListId/item/:productId/scan
router.post('/pick/:pickListId/item/:productId/scan', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const result = await WarehouseService.scanItem(req.params.pickListId, req.params.productId);
    res.json(result);
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/v1/warehouse/pick/:pickListId/complete
router.post('/pick/:pickListId/complete', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const result = await WarehouseService.completePicking(req.params.pickListId);
    res.json(result);
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/v1/warehouse/pack/:orderId/start
router.post('/pack/:orderId/start', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const result = await WarehouseService.startPacking(req.params.orderId, req.user.id);
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// POST /api/v1/warehouse/pack/:orderId/complete
router.post('/pack/:orderId/complete', verifyToken, requireRole(ROLES.WAREHOUSE, ROLES.ADMIN), async (req, res) => {
  try {
    const result = await WarehouseService.completePacking(req.params.orderId);
    res.json(result);
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

module.exports = router;
