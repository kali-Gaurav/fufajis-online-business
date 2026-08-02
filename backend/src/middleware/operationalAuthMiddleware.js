// Middleware: Verify operational user JWT + check blacklist
// Protects routes that require authenticated operational users

const OperationalAuthService = require('../services/OperationalAuthService');

/**
 * Middleware: Verify JWT token for operational users
 * Checks: Token signature, expiration, blacklist status
 */
async function verifyOperationalToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'unauthenticated',
        message: 'Authorization token required',
      });
    }

    const token = authHeader.split('Bearer ')[1];

    // Verify token signature + expiration
    const decoded = await OperationalAuthService.verifyToken(token);

    // CHECK BLACKLIST (Critical: prevents revoked tokens from being accepted)
    const isBlacklisted = await OperationalAuthService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      return res.status(401).json({
        success: false,
        error: 'token_revoked',
        message: 'Token has been revoked. Please login again.',
      });
    }

    // Attach user context to request
    req.user = {
      id: decoded.sub,
      role: decoded.role,
      token: token,
    };

    next();
  } catch (error) {
    console.error('[operationalAuthMiddleware] Token verification failed:', error.message);
    return res.status(401).json({
      success: false,
      error: 'invalid_token',
      message: 'Failed to verify authentication token',
    });
  }
}

/**
 * Middleware: Require specific roles
 * Usage: requireOperationalRole('owner', 'admin')
 */
function requireOperationalRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'permission_denied',
        message: `Required role: ${allowedRoles.join(', ')}`,
      });
    }
    next();
  };
}

module.exports = {
  verifyOperationalToken,
  requireOperationalRole,
};
