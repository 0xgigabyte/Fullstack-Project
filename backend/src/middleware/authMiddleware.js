const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const PASSWORD_CHANGE_ALLOWLIST = new Set([
  'GET /api/auth/me',
  'PUT /api/auth/change-password',
  'POST /api/auth/logout',
]);

/**
 * Verifies Bearer JWT, confirms user exists and is active, enforces mandatory
 * first-login password change, and attaches req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
  }

  const user = await User.findById(decoded.sub).select('-passwordHash');
  if (!user || !user.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account is inactive or no longer exists');
  }

  if (user.mustChangePassword) {
    const cleanPath = `${req.baseUrl || ''}${req.path || ''}`.replace(/\/+$/, '');
    const routeSignature = `${req.method.toUpperCase()} ${cleanPath}`;
    if (!PASSWORD_CHANGE_ALLOWLIST.has(routeSignature)) {
      throw new AppError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'You must change your temporary password before accessing MarketPulse resources'
      );
    }
  }

  req.user = user;
  next();
});

module.exports = authenticate;
