/**
 * Sends standardized MarketPulse API success envelope.
 */
const sendSuccess = (res, { statusCode = 200, message, data = null, meta } = {}) => {
  const payload = { success: true };
  if (message) {
    payload.message = message;
  }
  payload.data = data;
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

module.exports = { sendSuccess };
