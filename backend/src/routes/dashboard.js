const express = require('express');
const router = express.Router();
const { verifyAuth, requireRole } = require('../middleware/auth');

// Import Widgets
const ExecutiveWidget = require('../services/dashboard/ExecutiveWidget');
const OrdersWidget = require('../services/dashboard/OrdersWidget');
const WarehouseWidget = require('../services/dashboard/WarehouseWidget');
const DispatchWidget = require('../services/dashboard/DispatchWidget');
const RiderWidget = require('../services/dashboard/RiderWidget');
const ExceptionWidget = require('../services/dashboard/ExceptionWidget');
const HealthWidget = require('../services/dashboard/HealthWidget');
const MetricsWidget = require('../services/dashboard/MetricsWidget');

// Basic Memory Cache for MVP (Avoids Redis dependency issues in local dev)
const cache = new Map();
const CACHE_TTL_MS = 60000; // 60 seconds

const withCache = (key, fetchFn) => async (req, res, next) => {
  try {
    const cached = cache.get(key);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return res.json({ success: true, data: cached.data, cached: true });
    }
    const data = await fetchFn();
    cache.set(key, { data, timestamp: Date.now() });
    return res.json({ success: true, data, cached: false });
  } catch (error) {
    next(error);
  }
};

// Base authentication for all dashboard routes
router.use(verifyAuth);

// RBAC Middleware Helpers
const requireAnyRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, error: 'Forbidden: Insufficient role' });
  }
  next();
};

const ALL_OPS = ['admin', 'warehouse_manager', 'dispatcher'];
const WAREHOUSE_OPS = ['admin', 'warehouse_manager'];
const DISPATCH_OPS = ['admin', 'dispatcher'];

// 1. Executive Overview (Admin only, Cached)
router.get('/executive', requireRole('admin'), withCache('executive', ExecutiveWidget.getData));

// 2. Metrics (Admin only, Cached)
router.get('/metrics', requireRole('admin'), withCache('metrics', MetricsWidget.getData));

// 3. System Health (Admin only)
router.get('/health', requireRole('admin'), async (req, res, next) => {
  try {
    const data = await HealthWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// 4. Orders (All ops)
router.get('/orders', requireAnyRole(ALL_OPS), async (req, res, next) => {
  try {
    const data = await OrdersWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// 5. Exceptions (All ops)
router.get('/exceptions', requireAnyRole(ALL_OPS), async (req, res, next) => {
  try {
    const data = await ExceptionWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// 6. Warehouse (Warehouse + Admin)
router.get('/warehouse', requireAnyRole(WAREHOUSE_OPS), async (req, res, next) => {
  try {
    const data = await WarehouseWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// 7. Dispatch (Dispatch + Admin)
router.get('/dispatch', requireAnyRole(DISPATCH_OPS), async (req, res, next) => {
  try {
    const data = await DispatchWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// 8. Rider Fleet (Dispatch + Admin)
router.get('/riders', requireAnyRole(DISPATCH_OPS), async (req, res, next) => {
  try {
    const data = await RiderWidget.getData();
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

// Error boundary
router.use((err, req, res, next) => {
  console.error('[Dashboard Route Error]:', err.message);
  res.status(500).json({ success: false, error: 'Internal Server Error' });
});

module.exports = router;
