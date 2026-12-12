const { getDatabaseStatus } = require('../config/db');
const AppError = require('../utils/AppError');

/**
 * Fails fast with 503 when MongoDB Atlas is disconnected instead of buffering queries until timeout.
 */
const requireDatabase = (_req, _res, next) => {
  if (process.env.NODE_ENV === 'test') {
    return next();
  }
  if (getDatabaseStatus() !== 'connected') {
    return next(
      new AppError(
        503,
        'DATABASE_UNAVAILABLE',
        'Database unavailable. Verify Atlas Network Access for this server and confirm database credentials.'
      )
    );
  }
  return next();
};

module.exports = requireDatabase;
