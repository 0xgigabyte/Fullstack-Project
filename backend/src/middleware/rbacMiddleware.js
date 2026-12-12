const AppError = require('../utils/AppError');

/**
 * Enforces backend role-based access control against req.user.role.
 */
const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
    );
  }
  return next();
};

module.exports = { authorizeRoles };
