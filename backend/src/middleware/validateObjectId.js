const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

/**
 * Validates that a route parameter is a syntactically valid MongoDB ObjectId.
 */
const validateObjectId = (paramName = 'id') => (req, _res, next) => {
  const id = req.params[paramName];
  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError(400, 'INVALID_ID', `Invalid identifier for parameter '${paramName}'`));
  }
  return next();
};

module.exports = validateObjectId;
