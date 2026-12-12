const AppError = require('../utils/AppError');

/**
 * Validates req[property] against a Joi schema and replaces it with sanitized values.
 */
const validateRequest = (schema, property = 'body') => (req, _res, next) => {
  const { error, value } = schema.validate(req[property], {
    abortEarly: false,
    stripUnknown: false,
  });

  if (error) {
    const details = error.details.map((item) => ({
      field: item.path.join('.') || property,
      message: item.message.replace(/["]/g, ''),
    }));
    return next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
  }

  req[property] = value;
  return next();
};

module.exports = validateRequest;
